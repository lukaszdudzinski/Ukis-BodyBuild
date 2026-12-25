// Sejf Strefy trenera: zaszyfrowane rekordy w tabelach trainer_meta i trainer_records (spec rozdz. 7–8).
// Klucz danych (AES-GCM 256) leży w bazie tylko jako dwie opakowane kopie: hasłem i kodem awaryjnym.
// Po odblokowaniu klucz i odszyfrowane rekordy są wyłącznie w pamięci tej instancji.
// `exec(sql, bind) -> Promise<rows[]>` to jedno polecenie SQL (wiersze jako obiekty).

import {
  PBKDF2_ITERATIONS,
  checkPasswordRules,
  generateRecoveryCode,
  normalizeRecoveryCode,
  randomBytes,
  toB64,
  fromB64,
  deriveWrappingKey,
  generateDataKey,
  wrapDataKey,
  unwrapDataKey,
  encryptJson,
  decryptJson,
} from './trainerCrypto.js';

export const TRAINER_TABLES_SQL = [
  `CREATE TABLE IF NOT EXISTS trainer_meta (key TEXT PRIMARY KEY, value TEXT)`,
  `CREATE TABLE IF NOT EXISTS trainer_records (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    client_id TEXT,
    iv TEXT NOT NULL,
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_trainer_records_client ON trainer_records (client_id)`,
];

const FORMAT_VERSION = '1';
const RECORD_VERSION = 1;
const SALT_BYTES = 16;
// Górna granica liczby iteracji PBKDF2 z bazy albo z kopii: obca kopia nie zawiesi telefonu na odblokowaniu.
const MAX_ITERATIONS = 2000000;
// Licznik błędnych prób i czas blokady należą do tego telefonu: nie jadą w kopii i nie wracają z niej.
const LOCAL_META_KEYS = ['failed_count', 'locked_until'];
// Duże treści (nagrania głosowe, zdjęcia sylwetki) leżą w rekordach „blob” { clientId, data }.
// Odblokowanie ich nie odszyfrowuje i nie trzyma w pamięci: getBlob(id) czyta jeden na żądanie.
// Lekki rekord z opisem (interview_audio, measurement_photo) wskazuje go polem blobId.
// Kopia zapasowa i usuwanie klienta (po client_id) obejmują je jak każdy rekord.
export const BLOB_KIND = 'blob';
export const LAZY_KINDS = [BLOB_KIND];
const REQUIRED_META_KEYS = ['pw_salt', 'pw_iter', 'pw_wrapped', 'rc_salt', 'rc_iter', 'rc_wrapped'];

function validIterations(value) {
  const s = value == null ? '' : String(value);
  if (!/^\d{1,7}$/.test(s)) return null;
  const n = Number(s);
  return n >= 1 && n <= MAX_ITERATIONS ? n : null;
}

// Opóźnienie po n-tej nieudanej próbie z rzędu (sekundy).
function lockSeconds(count) {
  if (count >= 7) return 300;
  if (count === 6) return 60;
  if (count === 5) return 30;
  return 0;
}

export async function vaultExists(exec) {
  const rows = await exec(`SELECT 1 AS x FROM trainer_meta WHERE key = 'pw_wrapped'`);
  return rows.length > 0;
}

async function readMeta(exec) {
  const rows = await exec('SELECT key, value FROM trainer_meta');
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

// Jedno polecenie INSERT z wieloma wierszami, więc zapis jest atomowy.
async function writeMeta(exec, entries) {
  const keys = Object.keys(entries);
  const sql = `INSERT OR REPLACE INTO trainer_meta (key, value) VALUES ${keys.map(() => '(?, ?)').join(', ')}`;
  await exec(sql, keys.flatMap((k) => [k, entries[k] == null ? null : String(entries[k])]));
}

// prefix: 'pw' (hasło) albo 'rc' (kod awaryjny, już znormalizowany).
async function wrapWith(prefix, secret, dataKey, iterations) {
  const salt = randomBytes(SALT_BYTES);
  const wrappingKey = await deriveWrappingKey(secret, salt, iterations);
  return {
    [`${prefix}_salt`]: toB64(salt),
    [`${prefix}_iter`]: iterations,
    [`${prefix}_wrapped`]: await wrapDataKey(dataKey, wrappingKey),
  };
}

async function unwrapWith(prefix, meta, secret) {
  const iterations = validIterations(meta[`${prefix}_iter`]);
  const salt = meta[`${prefix}_salt`];
  const wrapped = meta[`${prefix}_wrapped`];
  if (iterations === null || !salt || !wrapped) throw new Error('USZKODZONY_SEJF');
  const wrappingKey = await deriveWrappingKey(secret, fromB64(salt), iterations);
  return unwrapDataKey(wrapped, wrappingKey);
}

// Sprawdzian klucza zapamiętanego na urządzeniu: zaszyfrowany tym kluczem tekst w trainer_meta.key_check.
const KEY_CHECK_TEXT = 'ukis-strefa-trenera';

const PUT_SQL = 'INSERT OR REPLACE INTO trainer_records (id, kind, client_id, iv, data, updated_at) VALUES (?, ?, ?, ?, ?, ?)';
const rowBind = (row) => [row.id, row.kind, row.client_id, row.iv, row.data, row.updated_at];

// deviceStore ({ load, save, clear }, np. trainerDeviceKey.js): klucz na tym urządzeniu dla autoblokady „Nigdy”.
// onUnsaved(): zmieniło się to, czy jakieś rekordy czekają na zapis (hasUnsaved).
export function createVault({ exec, iterations = PBKDF2_ITERATIONS, now = () => new Date(), deviceStore = null, onUnsaved = () => {} }) {
  let session = null; // { key, records: Map<id, rekord> } tylko po odblokowaniu

  // Rekordy, których baza nie przyjęła (keep): id → { row, replacing }. `row` to gotowy, zaszyfrowany wiersz tabeli, więc
  // zostaje w pamięci także po blokadzie, a zapis da się ponowić bez klucza. Po zamknięciu aplikacji przepada.
  // replacing: ile nowszych zapisów albo usunięć tego rekordu właśnie trwa; ponowienie nie może ich wtedy nadpisać.
  const unsaved = new Map();
  let retry = null;

  function dropUnsaved(id, entry) {
    if (!entry || unsaved.get(id) !== entry) return;
    unsaved.delete(id);
    onUnsaved();
  }

  function clearUnsaved() {
    if (!unsaved.size) return;
    unsaved.clear();
    onUnsaved();
  }

  async function replacing(entries, fn) {
    entries.forEach((e) => { e.replacing += 1; });
    try {
      return await fn();
    } finally {
      entries.forEach((e) => { e.replacing -= 1; });
    }
  }

  // Operacje z hasłem idą po kolei: równoległe próby nie ominą licznika błędów.
  let chain = Promise.resolve();
  const serial = (fn) => {
    const p = chain.then(fn, fn);
    chain = p.catch(() => {});
    return p;
  };

  const requireSession = () => {
    if (!session) throw new Error('ZABLOKOWANY');
    return session;
  };

  async function decryptRows(key, rows, records) {
    for (const row of rows) {
      try {
        const rec = await decryptJson(key, row);
        if (rec && rec.id === row.id) records.set(row.id, rec);
        else console.warn('Sejf: rekord niezgodny z identyfikatorem, pominięty', row.id);
      } catch (e) {
        console.warn('Sejf: nie udało się odszyfrować rekordu, pominięty', row.id);
      }
    }
    return records;
  }

  // Rekordy z bazy, a na nich te, które wciąż czekają na zapis (nowsze). Czekające bierzemy sprzed odczytu bazy: zapisane
  // w jego trakcie mogły się w nim nie znaleźć. Wiersz, którego ten klucz nie otwiera, jest z innego sejfu i znika.
  async function loadRecords(key) {
    const waiting = [...unsaved];
    const rows = await exec(
      `SELECT id, iv, data FROM trainer_records WHERE kind NOT IN (${LAZY_KINDS.map(() => '?').join(', ')})`,
      LAZY_KINDS,
    );
    const records = await decryptRows(key, rows, new Map());
    for (const [id, entry] of waiting) {
      const own = await decryptRows(key, [entry.row], new Map());
      if (own.has(id)) records.set(id, own.get(id));
      else dropUnsaved(id, entry);
    }
    return records;
  }

  function assertNotLockedOut(meta) {
    const until = meta.locked_until;
    if (until && Date.parse(until) > now().getTime()) throw new Error('ZA_DUZO_PROB', { cause: { until } });
  }

  async function registerFailure() {
    const rows = await exec(
      `INSERT INTO trainer_meta (key, value) VALUES ('failed_count', '1')
       ON CONFLICT(key) DO UPDATE SET value = CAST(COALESCE(value, '0') AS INTEGER) + 1
       RETURNING value`,
    );
    const count = Number(rows[0]?.value) || 1;
    const secs = lockSeconds(count);
    const until = secs ? new Date(now().getTime() + secs * 1000).toISOString() : null;
    await writeMeta(exec, { locked_until: until });
    return until;
  }

  // Sprawdza hasło na kopii klucza opakowanej hasłem. Zła próba podbija licznik w bazie.
  async function unwrapByPassword(meta, password) {
    if (!meta.pw_wrapped) throw new Error('BRAK_SEJFU');
    assertNotLockedOut(meta);
    try {
      return await unwrapWith('pw', meta, password);
    } catch (e) {
      if (e && e.message === 'ZLE_HASLO') {
        const until = await registerFailure();
        throw new Error('ZLE_HASLO', until ? { cause: { until } } : undefined);
      }
      throw e;
    }
  }

  async function sealRecord(s, record) {
    if (!record || typeof record.kind !== 'string' || !record.kind) throw new Error('BRAK_RODZAJU');
    const rec = structuredClone(record);
    rec.id = rec.id ? String(rec.id) : crypto.randomUUID();
    rec.version = rec.version ?? RECORD_VERSION;
    rec.updatedAt = now().toISOString();
    const { iv, data } = await encryptJson(s.key, rec);
    return { rec, row: { id: rec.id, kind: rec.kind, client_id: rec.clientId ?? null, iv, data, updated_at: rec.updatedAt } };
  }

  // Zapis rekordu kluczem sesji s. Rekord trafia do pamięci dopiero po udanym zapisie i tylko,
  // gdy sejfu w międzyczasie nie zablokowano; bloby nigdy nie zostają w pamięci.
  async function putIn(s, record) {
    const before = record && unsaved.get(String(record.id));
    const { rec, row } = await replacing(before ? [before] : [], async () => {
      const sealed = await sealRecord(s, record);
      await exec(PUT_SQL, rowBind(sealed.row));
      return sealed;
    });
    // W trakcie zapisu odłożono nowszą wersję (keep): ona obowiązuje, a ten zapis się nie liczy.
    const kept = unsaved.get(rec.id);
    if (kept && kept !== before) throw new Error('ODLOZONA_NOWSZA_WERSJA');
    dropUnsaved(rec.id, before);
    if (session === s && !LAZY_KINDS.includes(rec.kind)) s.records.set(rec.id, rec);
    if (LAZY_KINDS.includes(rec.kind)) {
      const { data: _omit, ...light } = rec;
      return structuredClone(light);
    }
    return structuredClone(rec);
  }

  const RESET_FAILURES ={ failed_count: 0, locked_until: null };

  return {
    isSetUp: () => vaultExists(exec),

    setup: (password) =>
      serial(async () => {
        if (!checkPasswordRules(password).ok) throw new Error('SLABE_HASLO');
        if (await vaultExists(exec)) throw new Error('SEJF_ISTNIEJE');
        const key = await generateDataKey();
        const recoveryCode = generateRecoveryCode();
        const entries = {
          version: FORMAT_VERSION,
          ...(await wrapWith('pw', password, key, iterations)),
          ...(await wrapWith('rc', normalizeRecoveryCode(recoveryCode), key, iterations)),
          ...RESET_FAILURES,
        };
        // Rekordy bez sejfu (np. po przerwanym wymazaniu) są nie do odczytania żadnym kluczem.
        if (deviceStore) await deviceStore.clear().catch(() => {});
        clearUnsaved();
        await exec('DELETE FROM trainer_records');
        await writeMeta(exec, entries);
        session = { key, records: new Map() };
        return { recoveryCode };
      }),

    unlock: (password) =>
      serial(async () => {
        const meta = await readMeta(exec);
        const key = await unwrapByPassword(meta, password);
        const records = await loadRecords(key);
        if (Number(meta.failed_count) || meta.locked_until) await writeMeta(exec, RESET_FAILURES);
        session = { key, records };
      }),

    // Kod awaryjny (120 bitów) nie podlega opóźnieniu: ma działać także w czasie blokady za złe hasła.
    unlockWithRecovery: (code, newPassword) =>
      serial(async () => {
        if (!checkPasswordRules(newPassword).ok) throw new Error('SLABE_HASLO');
        const normalized = normalizeRecoveryCode(code);
        if (!normalized) throw new Error('ZLY_KOD');
        const meta = await readMeta(exec);
        if (!meta.pw_wrapped) throw new Error('BRAK_SEJFU');
        let key;
        try {
          key = await unwrapWith('rc', meta, normalized);
        } catch (e) {
          if (e && e.message === 'ZLE_HASLO') throw new Error('ZLY_KOD');
          throw e;
        }
        const records = await loadRecords(key);
        await writeMeta(exec, { ...(await wrapWith('pw', newPassword, key, iterations)), ...RESET_FAILURES });
        session = { key, records };
      }),

    // Przepakowuje tylko klucz danych; rekordy zostają bez zmian.
    changePassword: (oldPassword, newPassword) =>
      serial(async () => {
        if (!checkPasswordRules(newPassword).ok) throw new Error('SLABE_HASLO');
        const meta = await readMeta(exec);
        const key = await unwrapByPassword(meta, oldPassword);
        await writeMeta(exec, { ...(await wrapWith('pw', newPassword, key, iterations)), ...RESET_FAILURES });
      }),

    // Nowy kod awaryjny w dwóch krokach: prepare tylko losuje (nic nie zapisuje, stary kod działa dalej),
    // commit zapisuje kopię klucza opakowaną nowym kodem (od tej chwili stary kod nie działa).
    prepareRecoveryCode: () => {
      requireSession();
      return generateRecoveryCode();
    },

    commitRecoveryCode: (code) => {
      const { key } = requireSession();
      return serial(async () => {
        const normalized = normalizeRecoveryCode(code);
        if (!normalized) throw new Error('ZLY_KOD');
        await writeMeta(exec, await wrapWith('rc', normalized, key, iterations));
      });
    },

    // Oba kroki naraz (bez okna na zapisanie kodu przez trenera).
    regenerateRecoveryCode() {
      const recoveryCode = this.prepareRecoveryCode();
      return this.commitRecoveryCode(recoveryCode).then(() => recoveryCode);
    },

    isUnlocked: () => session !== null,

    // Autoblokada „Nigdy”: zapamiętuje klucz na tym urządzeniu (sejf musi być odblokowany).
    rememberDevice: () => {
      const { key } = requireSession();
      if (!deviceStore) return Promise.resolve(false);
      return serial(async () => {
        const check = await encryptJson(key, { check: KEY_CHECK_TEXT });
        await writeMeta(exec, { key_check: JSON.stringify(check) });
        // Surowe bajty jako tekst: Safari na iPhonie nie zawsze zapisuje obiekt CryptoKey w IndexedDB.
        await deviceStore.save(toB64(new Uint8Array(await crypto.subtle.exportKey('raw', key))));
        return true;
      });
    },

    forgetDevice: async () => {
      if (deviceStore) await deviceStore.clear();
    },

    // Odblokowanie kluczem z urządzenia, bez hasła. false: klucza nie ma albo nie pasuje do sejfu
    // (np. po wymazaniu Strefy albo odtworzeniu kopii z innego sejfu); wtedy klucz znika.
    unlockFromDevice: () =>
      serial(async () => {
        if (session) return true;
        if (!deviceStore) return false;
        let key = null;
        try {
          const stored = await deviceStore.load();
          // Tekst (od v2026.12.4.03) albo obiekt CryptoKey zapisany przez v2026.12.4.01–02.
          key = typeof stored === 'string' && stored
            ? await crypto.subtle.importKey('raw', fromB64(stored), { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
            : stored;
        } catch (e) {
          return false;
        }
        if (!key) return false;
        const meta = await readMeta(exec);
        try {
          const found = await decryptJson(key, JSON.parse(meta.key_check));
          if (!found || found.check !== KEY_CHECK_TEXT) throw new Error('INNY_KLUCZ');
        } catch (e) {
          await deviceStore.clear().catch(() => {});
          return false;
        }
        const records = await loadRecords(key);
        session = { key, records };
        return true;
      }),

    lock: () => {
      if (session) session.records.clear();
      session = null;
    },

    list: (kind, clientId) => {
      const { records } = requireSession();
      const out = [];
      for (const rec of records.values()) {
        if (rec.kind !== kind) continue;
        if (clientId !== undefined && rec.clientId !== clientId) continue;
        out.push(structuredClone(rec));
      }
      return out;
    },

    get: (id) => {
      const rec = requireSession().records.get(id);
      return rec ? structuredClone(rec) : null;
    },

    put: (record) => putIn(requireSession(), record),

    // Rekord, którego baza nie przyjęła, a ekran z nim zaraz zniknie: od razu widać go w list i get, po blokadzie zostaje
    // tylko zaszyfrowany, a saveUnsaved ponawia zapis. Bazy nie dotyka, więc działa także, gdy ta się zawiesiła.
    keep: async (record) => {
      const s = requireSession();
      const { rec, row } = await sealRecord(s, record);
      unsaved.set(rec.id, { row, replacing: 0 });
      if (session === s) s.records.set(rec.id, rec);
      onUnsaved();
      return structuredClone(rec);
    },

    // Czy coś czeka na zapis: cokolwiek albo rekord o tym id.
    hasUnsaved: (id = null) => (id === null ? unsaved.size > 0 : unsaved.has(id)),

    // Ponawia zapis odłożonych rekordów, także przy zablokowanym sejfie. true: nic już nie czeka. Nigdy nie rzuca.
    saveUnsaved: () => {
      retry ??= (async () => {
        for (const [id, entry] of [...unsaved]) {
          if (unsaved.get(id) !== entry || entry.replacing) continue;
          try {
            await exec(PUT_SQL, rowBind(entry.row));
            dropUnsaved(id, entry);
          } catch (e) {
            console.warn('Sejf: ponowny zapis nieudany', e && e.message);
          }
        }
        return unsaved.size === 0;
      })().finally(() => { retry = null; });
      return retry;
    },

    // Jeden blob z bazy, odszyfrowany tylko dla wołającego (bez kopii w pamięci sejfu); null, gdy go nie ma.
    getBlob: async (id) => {
      const s = requireSession();
      const rows = await exec('SELECT id, iv, data FROM trainer_records WHERE id = ? AND kind = ?', [id, BLOB_KIND]);
      const found = await decryptRows(s.key, rows, new Map());
      return found.get(id) || null;
    },

    // Zapis kluczem z chwili wywołania: kończy się także, gdy w międzyczasie sejf się zablokował
    // (nagranie zapisywane przy autoblokadzie). Klucz zostaje w pamięci tylko do końca tych zapisów.
    writer: () => {
      const s = requireSession();
      return { put: (record) => putIn(s, record) };
    },

    // Liczba rekordów rodzaju i ich rozmiar w bazie (zaszyfrowany tekst), bez odszyfrowywania: ile waży kopia.
    kindStats: async (kind) => {
      requireSession();
      const rows = await exec('SELECT COUNT(*) AS n, COALESCE(SUM(LENGTH(data) + LENGTH(iv)), 0) AS bytes FROM trainer_records WHERE kind = ?', [kind]);
      return { count: Number(rows[0]?.n) || 0, bytes: Number(rows[0]?.bytes) || 0 };
    },

    remove: async (id) => {
      const s = requireSession();
      const waiting = unsaved.get(id);
      await replacing(waiting ? [waiting] : [], () => exec('DELETE FROM trainer_records WHERE id = ?', [id]));
      // Jak w putIn: rekord odłożony w trakcie usuwania zostaje.
      const kept = unsaved.get(id);
      if (kept && kept !== waiting) throw new Error('ODLOZONA_NOWSZA_WERSJA');
      dropUnsaved(id, waiting);
      if (session === s) s.records.delete(id);
    },

    // Fizycznie kasuje klienta i wszystkie jego rekordy.
    removeClient: async (clientId) => {
      const s = requireSession();
      const waiting = [...unsaved].filter(([id, { row }]) => id === clientId || row.client_id === clientId);
      await replacing(waiting.map(([, entry]) => entry), () => exec('DELETE FROM trainer_records WHERE client_id = ? OR id = ?', [clientId, clientId]));
      waiting.forEach(([id, entry]) => dropUnsaved(id, entry));
      if (session !== s) return;
      for (const [id, rec] of s.records) {
        if (id === clientId || rec.clientId === clientId) s.records.delete(id);
      }
    },

    // „Usuń Strefę trenera i zacznij od nowa”: działa bez hasła.
    wipe: async () => {
      if (deviceStore) await deviceStore.clear().catch(() => {});
      clearUnsaved();
      await exec('DELETE FROM trainer_records');
      await exec('DELETE FROM trainer_meta');
      if (session) session.records.clear();
      session = null;
    },

    failedAttempts: async () => {
      const meta = await readMeta(exec);
      const until = meta.locked_until && Date.parse(meta.locked_until) > now().getTime() ? meta.locked_until : null;
      return { count: Number(meta.failed_count) || 0, until };
    },
  };
}

// Kopia zapasowa: wiersze obu tabel bez odszyfrowywania (bez licznika błędnych prób); null, gdy sejfu nie ma.
export async function exportVaultRaw(exec) {
  if (!(await vaultExists(exec))) return null;
  const meta = (await exec('SELECT key, value FROM trainer_meta ORDER BY key')).filter((m) => !LOCAL_META_KEYS.includes(m.key));
  const records = await exec('SELECT id, kind, client_id, iv, data, updated_at FROM trainer_records ORDER BY id');
  return { meta, records };
}

const isStr = (v) => typeof v === 'string';
const isStrOrNull = (v) => v == null || typeof v === 'string';

// Zapytania zastępujące sejf danymi z kopii. Sprawdza całość, zanim cokolwiek skasuje,
// żeby DatabaseManager mógł je wykonać w jednej transakcji z resztą importu.
// Licznik błędnych prób z kopii jest pomijany; liczba iteracji spoza 1..2 000 000 odrzuca kopię.
export function vaultImportQueries(raw) {
  const shapeOk =
    raw &&
    Array.isArray(raw.meta) &&
    Array.isArray(raw.records) &&
    raw.meta.every((m) => m && isStr(m.key) && isStrOrNull(m.value)) &&
    raw.records.every((r) => r && isStr(r.id) && isStr(r.kind) && isStrOrNull(r.client_id) && isStr(r.iv) && isStr(r.data) && isStr(r.updated_at));
  if (!shapeOk) throw new Error('USZKODZONA_KOPIA_SEJFU');
  const meta = raw.meta.filter((m) => !LOCAL_META_KEYS.includes(m.key));
  const byKey = new Map(meta.map((m) => [m.key, m.value]));
  const valid =
    byKey.size === meta.length &&
    REQUIRED_META_KEYS.every((k) => isStr(byKey.get(k)) && byKey.get(k) !== '') &&
    validIterations(byKey.get('pw_iter')) !== null &&
    validIterations(byKey.get('rc_iter')) !== null;
  if (!valid) throw new Error('USZKODZONA_KOPIA_SEJFU');
  return [
    { sql: 'DELETE FROM trainer_records' },
    { sql: 'DELETE FROM trainer_meta' },
    ...meta.map((m) => ({ sql: 'INSERT INTO trainer_meta (key, value) VALUES (?, ?)', bind: [m.key, m.value ?? null] })),
    ...raw.records.map((r) => ({
      sql: 'INSERT INTO trainer_records (id, kind, client_id, iv, data, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      bind: [r.id, r.kind, r.client_id ?? null, r.iv, r.data, r.updated_at],
    })),
  ];
}

// Wersja dla pojedynczych poleceń `exec` (bez wspólnej transakcji).
export async function importVaultRaw(exec, raw) {
  for (const q of vaultImportQueries(raw)) await exec(q.sql, q.bind);
}
