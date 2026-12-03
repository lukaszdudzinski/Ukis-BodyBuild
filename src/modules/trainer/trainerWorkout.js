// Kreator treningu w Strefie trenera (etap 1): czysta logika bez DOM i bez zapisu danych.
// Trzy osobne rodzaje treningu: Cross (EMOM, AMRAP, na czas, przerwa), Tabata (osobny trening)
// i Kettlebell (obwód, EMOM, AMRAP, tylko ćwiczenia z kettlem). Lista ćwiczeń jest wbudowana w kod
// (nie korzysta z ExerciseCatalog.js ani z internetu). Losowanie przyjmuje `rng` (domyślnie Math.random).

// Model: trening = { kind, blocks: [blok] }, blok = { type, focus, eq: [id sprzętu], p: parametry, ex: [{ id?, name, d }] }.

export const FOCUS = { dol: 'Dół', gora: 'Góra', core: 'Core', mix: 'Mix' };
export const EQUIPMENT = { brak: 'Bez sprzętu', kettle: 'Kettlebell', ergo: 'Ergometry', pilka: 'Piłka i skrzynia', drazek: 'Drążek' };
export const TYPE_LABELS = { emom: 'EMOM', amrap: 'AMRAP', czas: 'Na czas', obwod: 'Obwód', tabata: 'Tabata', przerwa: 'Przerwa' };

export const KINDS = {
    cross: { label: 'Cross', types: ['emom', 'amrap', 'czas', 'przerwa'] },
    tabata: { label: 'Tabata', types: ['tabata', 'przerwa'] },
    kettle: { label: 'Kettlebell', types: ['obwod', 'emom', 'amrap', 'przerwa'] },
};

// [id, nazwa, nacisk[], sprzęt, domyślne powtórzenia lub czas]
const RAW = [
    ['wall-ball', 'Wall ball', ['dol', 'gora'], 'pilka', '12'],
    ['przysiad', 'Przysiad', ['dol'], 'brak', '15'],
    ['goblet', 'Przysiad z kettlem (goblet)', ['dol'], 'kettle', '12'],
    ['swing', 'Swing z kettlem', ['dol'], 'kettle', '15'],
    ['martwy-ciag-kettle', 'Martwy ciąg z kettlem', ['dol'], 'kettle', '12'],
    ['clean-kettle', 'Clean z kettlem', ['dol', 'gora'], 'kettle', '8 / str.'],
    ['sumo-kettle', 'Przysiad sumo z kettlem', ['dol'], 'kettle', '12'],
    ['wykrok-kettle', 'Przysiad zakroczny z kettlem', ['dol'], 'kettle', '10 / str.'],
    ['wykroki', 'Wykroki', ['dol'], 'brak', '16'],
    ['skoki-skrzynia', 'Skoki na skrzynię', ['dol'], 'pilka', '10'],
    ['przysiad-wyskok', 'Przysiad z wyskokiem', ['dol'], 'brak', '12'],
    ['pompki', 'Pompki', ['gora'], 'brak', '10'],
    ['podciaganie', 'Podciąganie', ['gora'], 'drazek', '6'],
    ['wiszenie-kolana', 'Unoszenie kolan w zwisie', ['core'], 'drazek', '10'],
    ['push-press-kettle', 'Push press z kettlem', ['gora'], 'kettle', '8'],
    ['wioslowanie-kettle', 'Wiosłowanie z kettlem', ['gora'], 'kettle', '10'],
    ['wznoszenie-kettle', 'Wznoszenie kettla nad głowę', ['gora', 'core'], 'kettle', '8 / str.'],
    ['halo-kettle', 'Halo z kettlem', ['core', 'gora'], 'kettle', '8 / str.'],
    ['skierg', 'SkiErg', ['gora'], 'ergo', '12 kcal'],
    ['wioslarz', 'Wioślarz (ergometr)', ['dol', 'gora'], 'ergo', '250 m'],
    ['brzuszki', 'Brzuszki', ['core'], 'brak', '20'],
    ['scyzoryki', 'Scyzoryki', ['core'], 'brak', '12'],
    ['deska', 'Deska', ['core'], 'brak', '30 s'],
    ['mountain-climbers', 'Mountain climbers', ['core'], 'brak', '20'],
    ['russian-twist-kettle', 'Russian twist z kettlem', ['core'], 'kettle', '20'],
    ['farmer-kettle', "Farmer's walk z kettlami", ['core', 'gora'], 'kettle', '30 m'],
    ['suitcase-kettle', 'Marsz z kettlem w jednej ręce', ['core'], 'kettle', '20 m / str.'],
    ['tgu', 'Turkish get-up', ['core', 'gora'], 'kettle', '3 / str.'],
    ['burpees', 'Burpees', ['dol', 'gora', 'core'], 'brak', '8'],
    ['skakanka', 'Skakanka', ['dol', 'core'], 'brak', '40 s'],
    ['bieg', 'Bieg', ['dol'], 'brak', '200 m'],
];

export const EXERCISES = RAW.map(([id, name, focus, eq, d]) => ({ id, name, focus, eq, d }));

// Domyślne parametry z materiału „6.0 Metody treningowe”.
export const DEFAULTS = {
    emom: { min: 12, every: 1 },
    amrap: { min: 8 },
    czas: { scheme: '21-15-9', cap: 10 },
    obwod: { work: 40, rest: 20, laps: 2, lapRest: 2 },
    tabata: { work: 20, rest: 10, rounds: 8, count: 4, lastRest: false },
    przerwa: { min: 2 },
};

export const SCHEMES = ['21-15-9', '15-12-9', '10-8-6'];

// Zalecane zakresy (poza nimi tylko ostrzeżenie, nie błąd).
export const LIMITS = {
    amrapMin: [5, 20],
    obwodExercises: [6, 12],
    obwodRest: [30, 90],
    obwodLapRest: [2, 3],
    tabataCount: [2, 4],
};

// Ile ćwiczeń proponuje generator w bloku danego rodzaju.
const COUNT = { emom: 3, amrap: 3, czas: 2, obwod: 6, przerwa: 0 };

const clone = (x) => JSON.parse(JSON.stringify(x));
const ALL_EQ = () => Object.keys(EQUIPMENT);
const byName = new Map(EXERCISES.map((e) => [e.name, e]));
const isInt = (n) => Number.isInteger(n);
const isPos = (n) => isInt(n) && n > 0;

export function formatDuration(secs) {
    const t = Math.round(secs);
    const m = Math.floor(t / 60);
    const s = t % 60;
    return s ? `${m}:${String(s).padStart(2, '0')} min` : `${m} min`;
}

function shuffle(list, rng) {
    const a = list.slice();
    for (let k = a.length - 1; k > 0; k--) {
        const j = Math.floor(rng() * (k + 1));
        [a[k], a[j]] = [a[j], a[k]];
    }
    return a;
}

// Ćwiczenia wolne, techniczne tylko w treningu Kettlebell: nie w Tabacie (szybka praca 20 s) i nie w Crossie
// (decyzje właściciela 2026-12-03).
const KETTLEBELL_ONLY = new Set(['tgu']);

// Ćwiczenia dostępne dla nacisku i sprzętu. W rodzaju „kettle” zawsze tylko ćwiczenia z kettlem.
export function exercisePool(kind, focus, eq) {
    const allowed = kind === 'kettle' ? ['kettle'] : (Array.isArray(eq) && eq.length ? eq : ALL_EQ());
    return EXERCISES.filter((e) => (focus === 'mix' || e.focus.includes(focus)) && allowed.includes(e.eq)
        && !(kind !== 'kettle' && KETTLEBELL_ONLY.has(e.id)));
}

// Domyślny zapis dawki: dla obwodu czas pracy, dla Tabaty „max”, w pozostałych powtórzenia ćwiczenia.
function dose(e, type, p) {
    if (type === 'obwod') return `${p.work} s`;
    if (type === 'tabata') return 'max';
    return e.d;
}

const toEx = (e, type, p) => ({ id: e.id, name: e.name, d: dose(e, type, p) });

// Wybiera ćwiczenia bez powtórzeń; `avoid` (zbiór nazw) wybierane są dopiero na końcu, gdy brakuje innych.
function pick(pool, n, rng, avoid) {
    const fresh = shuffle(pool.filter((e) => !(avoid && avoid.has(e.name))), rng);
    const used = shuffle(pool.filter((e) => avoid && avoid.has(e.name)), rng);
    return fresh.concat(used).slice(0, n);
}

// Nowy blok z parametrami domyślnymi i wygenerowanymi ćwiczeniami.
// opts: { eq, count (Tabata), p (nadpisanie parametrów), rng, avoid }.
export function newBlock(kind, type, focus, opts = {}) {
    const rng = opts.rng || Math.random;
    const p = { ...DEFAULTS[type], ...(opts.p || {}) };
    if (type === 'tabata' && opts.count) p.count = opts.count;
    const eq = kind === 'kettle' ? ['kettle'] : (opts.eq && opts.eq.length ? opts.eq.slice() : ALL_EQ());
    const block = { type, focus: type === 'przerwa' ? 'mix' : focus, eq, p, ex: [] };
    if (type !== 'przerwa') block.ex = generateExercises(kind, block, { rng, avoid: opts.avoid });
    return block;
}

// Generator ćwiczeń dla bloku: nacisk, sprzęt, liczba ćwiczeń, bez powtórzeń. Gdy puli brakuje, zwraca mniej.
export function generateExercises(kind, block, opts = {}) {
    if (block.type === 'przerwa') return [];
    const rng = opts.rng || Math.random;
    const n = block.type === 'tabata' ? block.p.count : (opts.count || COUNT[block.type]);
    return pick(exercisePool(kind, block.focus, block.eq), n, rng, opts.avoid).map((e) => toEx(e, block.type, block.p));
}

// Podmiana jednego ćwiczenia („Dolosuj”): nowy blok, inne ćwiczenie z tego samego filtra, bez duplikatu.
// Gdy nie ma zamiennika, zwraca ten sam blok.
export function replaceExercise(block, index, opts = {}) {
    const kind = opts.kind || (block.eq && block.eq.length === 1 && block.eq[0] === 'kettle' ? 'kettle' : 'cross');
    const rng = opts.rng || Math.random;
    if (!block.ex || index < 0 || index >= block.ex.length) return block;
    const taken = new Set(block.ex.map((e) => e.name));
    const candidates = exercisePool(kind, block.focus, block.eq).filter((e) => !taken.has(e.name));
    if (!candidates.length) return block;
    const next = candidates[Math.floor(rng() * candidates.length)];
    const nb = clone(block);
    nb.ex[index] = toEx(next, block.type, block.p);
    return nb;
}

// Dodanie jednego ćwiczenia („Dodaj ćwiczenie”): kolejne z tego samego filtra, bez duplikatu.
// Gdy nie ma kandydata, zwraca ten sam blok.
export function addExercise(block, opts = {}) {
    const kind = opts.kind || (block.eq && block.eq.length === 1 && block.eq[0] === 'kettle' ? 'kettle' : 'cross');
    const rng = opts.rng || Math.random;
    if (block.type === 'przerwa') return block;
    const taken = new Set((block.ex || []).map((e) => e.name));
    const candidates = exercisePool(kind, block.focus, block.eq).filter((e) => !taken.has(e.name));
    if (!candidates.length) return block;
    const nb = clone(block);
    nb.ex = nb.ex || [];
    nb.ex.push(toEx(candidates[Math.floor(rng() * candidates.length)], block.type, block.p));
    return nb;
}

// Czas samego bloku w sekundach.
export function blockSeconds(block) {
    const p = block.p;
    const n = (block.ex || []).length;
    switch (block.type) {
        case 'emom': return Math.floor(p.min / p.every) * p.every * 60;
        case 'amrap': return p.min * 60;
        case 'czas': return p.cap * 60;
        case 'tabata': return p.rounds * p.work + (p.rounds - 1) * p.rest + (p.lastRest ? p.rest : 0);
        // Przerwa między ćwiczeniami tylko w środku obwodu; po ostatnim jest przerwa między obwodami.
        case 'obwod': return p.laps * (n * p.work + Math.max(0, n - 1) * p.rest) + Math.max(0, p.laps - 1) * p.lapRest * 60;
        default: return p.min * 60;
    }
}

export function workoutSeconds(workout) {
    return workout.blocks.reduce((sum, b) => sum + blockSeconds(b), 0);
}

// Oś czasu dla stopera: odcinki { phase: 'praca' | 'przerwa', secs, name, info, block }.
export function timeline(workout) {
    const out = [];
    const total = workout.blocks.length;
    workout.blocks.forEach((b, bi) => {
        const p = b.p;
        const tag = `Blok ${bi + 1} z ${total} · ${TYPE_LABELS[b.type]}`;
        const exs = b.ex && b.ex.length ? b.ex : [{ name: 'Ćwiczenie', d: '' }];
        const add = (phase, secs, name, info) => out.push({ phase, secs, name, info, block: bi });
        if (b.type === 'emom') {
            const n = Math.floor(p.min / p.every);
            for (let m = 0; m < n; m++) {
                const e = exs[m % exs.length];
                add('praca', p.every * 60, `${e.name} ×${e.d}`.trim(), `${tag} · minuta ${m + 1} z ${n}`);
            }
        } else if (b.type === 'amrap') {
            add('praca', p.min * 60, exs.map((e) => `${e.d} ${e.name}`.trim()).join(' · '), `${tag} · liczysz rundy`);
        } else if (b.type === 'czas') {
            add('praca', p.cap * 60, `${p.scheme}: ${exs.map((e) => e.name).join(' i ')}`, `${tag} · limit ${p.cap} min`);
        } else if (b.type === 'tabata') {
            for (let r = 0; r < p.rounds; r++) {
                const info = `${tag} · runda ${r + 1} z ${p.rounds}`;
                add('praca', p.work, exs[r % exs.length].name, info);
                if (r < p.rounds - 1 || p.lastRest) add('przerwa', p.rest, 'Przerwa', info);
            }
        } else if (b.type === 'obwod') {
            const list = b.ex || [];
            for (let l = 0; l < p.laps; l++) {
                const info = `${tag} · obwód ${l + 1} z ${p.laps}`;
                list.forEach((e, k) => {
                    add('praca', p.work, e.name, info);
                    if (k < list.length - 1) add('przerwa', p.rest, 'Przerwa', info);
                });
                if (l < p.laps - 1) add('przerwa', p.lapRest * 60, 'Przerwa między obwodami', tag);
            }
        } else {
            add('przerwa', p.min * 60, 'Przerwa', tag);
        }
    });
    return out;
}

// Generator całego treningu dla rodzaju, nacisku i czasu (minuty). Jak „Wygeneruj trening” w makiecie.
// opts: { eq, rng }.
export function generateWorkout(kind, focus, minutes, opts = {}) {
    const rng = opts.rng || Math.random;
    const T = Number.isFinite(minutes) && minutes > 0 ? minutes : 20;
    const mk = (type, f, p, extra) => newBlock(kind, type, f, { eq: opts.eq, rng, p, ...(extra || {}) });
    const blocks = [];
    if (kind === 'tabata') {
        const n = Math.max(1, Math.round(T / 5));
        const rot = focus === 'mix' ? ['dol', 'gora', 'core'] : [focus];
        const used = new Set();
        for (let x = 0; x < n; x++) {
            const b = mk('tabata', rot[x % rot.length], {}, { count: 4, avoid: used });
            b.ex.forEach((e) => used.add(e.name));
            blocks.push(b);
            if (x < n - 1) blocks.push(mk('przerwa', 'mix', { min: 1 }));
        }
    } else if (kind === 'kettle') {
        blocks.push(
            mk('obwod', focus, { laps: T >= 25 ? 3 : 2 }),
            mk('przerwa', 'mix', { min: 2 }),
            mk('amrap', focus, { min: Math.max(4, Math.round(T * 0.3)) }),
        );
    } else {
        const m = Math.max(4, Math.round(T * 0.4));
        blocks.push(mk('emom', focus, { min: m }), mk('przerwa', 'mix', { min: 2 }), mk('amrap', focus, { min: m }));
    }
    return { kind, blocks };
}

// Walidacja modelu: { ok, errors[], warnings[] }. Błędy blokują, ostrzeżenia (poza zalecanym zakresem) nie.
export function validateWorkout(workout) {
    const errors = [];
    const warnings = [];
    if (!workout || typeof workout !== 'object') return { ok: false, errors: ['Brak treningu.'], warnings };
    const kind = KINDS[workout.kind];
    if (!kind) return { ok: false, errors: ['Nieznany rodzaj treningu.'], warnings };
    if (!Array.isArray(workout.blocks) || !workout.blocks.length) return { ok: false, errors: ['Trening nie ma bloków.'], warnings };

    workout.blocks.forEach((b, i) => {
        const at = `Blok ${i + 1}: `;
        const err = (msg) => errors.push(at + msg);
        const warn = (msg) => warnings.push(at + msg);
        if (!b || typeof b !== 'object') return err('niepoprawny blok.');
        if (!kind.types.includes(b.type)) return err(`rodzaj „${b.type}” nie pasuje do treningu ${kind.label}.`);
        const p = b.p || {};
        const need = (...keys) => keys.every((k) => isPos(p[k]));
        const ex = Array.isArray(b.ex) ? b.ex : [];
        if (b.type !== 'przerwa') {
            if (!FOCUS[b.focus]) err('nieznany nacisk.');
            if (!ex.length) err('brak ćwiczeń.');
            if (ex.some((e) => !e || typeof e.name !== 'string' || !e.name)) err('ćwiczenie bez nazwy.');
            const names = ex.map((e) => e && e.name);
            if (new Set(names).size !== names.length) err('powtórzone ćwiczenie.');
            if (workout.kind === 'kettle') {
                const notKettle = ex.filter((e) => e && byName.has(e.name) && byName.get(e.name).eq !== 'kettle');
                if (notKettle.length) err(`w treningu kettlebell tylko ćwiczenia z kettlem (${notKettle.map((e) => e.name).join(', ')}).`);
            }
        }
        switch (b.type) {
            case 'emom':
                if (!need('min', 'every')) err('EMOM wymaga czasu i odstępu (całkowite, dodatnie).');
                else if (p.min < p.every) err('czas EMOM jest krótszy niż jedno okno.');
                break;
            case 'amrap':
                if (!need('min')) err('AMRAP wymaga czasu.');
                else if (p.min < LIMITS.amrapMin[0] || p.min > LIMITS.amrapMin[1]) warn(`AMRAP zwykle trwa ${LIMITS.amrapMin[0]}–${LIMITS.amrapMin[1]} min.`);
                break;
            case 'czas':
                if (!need('cap')) err('„Na czas” wymaga limitu czasu.');
                if (typeof p.scheme !== 'string' || !/^\d+(-\d+)+$/.test(p.scheme)) err('schemat powtórzeń ma mieć postać 21-15-9.');
                break;
            case 'obwod':
                if (!need('work', 'rest', 'laps') || !isInt(p.lapRest) || p.lapRest < 0) err('obwód wymaga czasu pracy, przerwy i liczby obwodów.');
                else {
                    if (ex.length < LIMITS.obwodExercises[0] || ex.length > LIMITS.obwodExercises[1]) warn(`obwód zwykle ma ${LIMITS.obwodExercises[0]}–${LIMITS.obwodExercises[1]} ćwiczeń.`);
                    if (p.rest < LIMITS.obwodRest[0] || p.rest > LIMITS.obwodRest[1]) warn(`przerwa między ćwiczeniami zwykle ${LIMITS.obwodRest[0]}–${LIMITS.obwodRest[1]} s.`);
                    if (p.lapRest < LIMITS.obwodLapRest[0] || p.lapRest > LIMITS.obwodLapRest[1]) warn(`przerwa między obwodami zwykle ${LIMITS.obwodLapRest[0]}–${LIMITS.obwodLapRest[1]} min.`);
                }
                break;
            case 'tabata':
                if (!need('work', 'rest', 'rounds')) err('Tabata wymaga czasu pracy, przerwy i liczby rund.');
                if (ex.length < LIMITS.tabataCount[0] || ex.length > LIMITS.tabataCount[1]) err('Tabata ma 2, 3 albo 4 ćwiczenia.');
                break;
            default:
                if (!need('min')) err('przerwa wymaga czasu.');
        }
    });
    return { ok: errors.length === 0, errors, warnings };
}
