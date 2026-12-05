// Klucz sejfu zapamiętany na tym urządzeniu przy autoblokadzie „Nigdy” (zgłoszenie właściciela 2026-12-04):
// Strefa otwiera się bez hasła także po zamknięciu aplikacji. Klucz (surowe bajty jako tekst base64) leży tylko w IndexedDB tej aplikacji,
// nie w bazie ani w kopii zapasowej. Wybór innej autoblokady, nowy sejf i wymazanie Strefy go usuwają.
const DB_NAME = 'ukis-bodybuild-strefa';
const STORE = 'klucz';
const ID = 'urzadzenie';

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run(mode, fn) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export const deviceKeyStore = {
  load: () => run('readonly', (s) => s.get(ID)).then((v) => v || null),
  save: (key) => run('readwrite', (s) => s.put(key, ID)).then(() => undefined),
  clear: () => run('readwrite', (s) => s.delete(ID)).then(() => undefined),
};
