// Podpowiedzi nazw ćwiczeń dla Zeszytu. Czysta logika, bez DOM.
// Dawna nazwa z katalogu (alias) liczy się razem z nazwą główną i podpowiada nazwę główną;
// wyszukiwanie obejmuje też nazwę angielską i aliasy, ale pokazujemy zawsze tylko nazwę.
import { canonicalExerciseName, exerciseSearchTexts } from '../../data/ExerciseCatalog.js';
import { jestCardio, sekundyCardio } from '../cardio/cardio.js';

export function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();
}

// Cardio tylko pod nazwą cardio: nazwa zwykła (np. „Bieg”) wybrana z podpowiedzi dałaby ćwiczenie z seriami.
const isSuggested = (ex) => typeof ex.name === 'string' && !!ex.name.trim()
  && (ex.type === 'strength' || (ex.type === 'cardio' && jestCardio(ex.name)));

function collectNames(exercises, out) {
  if (!Array.isArray(exercises)) return;
  for (const ex of exercises) {
    if (!ex) continue;
    if (isSuggested(ex)) out.push(ex.name.trim());
    else if (ex.type === 'superset') collectNames(ex.exercises, out);
  }
}

export function buildSuggestionSource(trainings, catalog) {
  const names = [];
  for (const t of trainings || []) collectNames(t && t.exercises, names);

  // klucz (normalize) -> { count, spellings: Map(pisownia -> ile) }
  const groups = new Map();
  for (const stored of names) {
    const name = canonicalExerciseName(stored);
    const key = normalize(name);
    let g = groups.get(key);
    if (!g) {
      g = { count: 0, spellings: new Map() };
      groups.set(key, g);
    }
    g.count += 1;
    g.spellings.set(name, (g.spellings.get(name) || 0) + 1);
  }

  const history = [];
  for (const g of groups.values()) {
    let best = null;
    let bestN = 0;
    for (const [spelling, n] of g.spellings) {
      if (n > bestN) { best = spelling; bestN = n; }
    }
    history.push({ name: best, count: g.count });
  }
  history.sort((a, b) => b.count - a.count); // sort jest stabilny: remis zachowuje kolejność pierwszego wystąpienia

  return { history, catalog: Array.isArray(catalog) ? catalog.slice() : [] };
}

export function suggest(query, source, limit = 6) {
  const q = normalize(query);
  if (!q || !source) return [];
  const seen = new Set();
  const out = [];
  const candidates = [
    ...(source.history || []).map((h) => h.name),
    ...(source.catalog || []),
  ];
  for (const name of candidates) {
    if (out.length >= limit) break;
    const key = normalize(canonicalExerciseName(name));
    if (seen.has(key) || !exerciseSearchTexts(name).some((t) => normalize(t).includes(q))) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

// Z którym ćwiczeniem ostatnio łączyłeś to w superserii (najnowszy trening z blokiem, w którym było `name`).
// Zwraca nazwę partnera albo null. Czysta logika.
export function lastPartner(name, trainings) {
    const key = normalize(canonicalExerciseName(name));
    if (!key) return null;
    const sorted = (trainings || []).filter(Boolean).slice().sort((a, b) =>
        String(b.date).localeCompare(String(a.date)) || (Number(b.id) || 0) - (Number(a.id) || 0));
    for (const t of sorted) {
        for (const ex of Array.isArray(t.exercises) ? t.exercises : []) {
            if (!ex || ex.type !== 'superset' || !Array.isArray(ex.exercises)) continue;
            const names = ex.exercises.filter((m) => m && typeof m.name === 'string' && m.name.trim()).map((m) => m.name.trim());
            if (!names.some((n) => normalize(canonicalExerciseName(n)) === key)) continue;
            const other = names.find((n) => normalize(canonicalExerciseName(n)) !== key);
            if (other) return canonicalExerciseName(other);
        }
    }
    return null;
}

// Najnowszy zapis ćwiczenia przed dniem `beforeDate` (RRRR-MM-DD; trening z tego dnia się nie liczy).
// Ćwiczenie zwykłe albo z superserii, nazwy jak w podpowiedziach (dawne nazwy z katalogu też).
// read(ex) → wartość albo null (szukamy dalej). Zwraca { date, value } albo null.
function lastEntry(name, trainings, beforeDate, type, read) {
    const key = normalize(canonicalExerciseName(name));
    if (!key || !beforeDate) return null;
    const sorted = (trainings || []).filter((t) => t && String(t.date) < beforeDate).sort((a, b) =>
        String(b.date).localeCompare(String(a.date)) || (Number(b.id) || 0) - (Number(a.id) || 0));
    const matches = (ex) => ex && ex.type === type && typeof ex.name === 'string'
        && normalize(canonicalExerciseName(ex.name)) === key;
    for (const t of sorted) {
        const list = [];
        for (const ex of Array.isArray(t.exercises) ? t.exercises : []) {
            if (ex && ex.type === 'superset' && Array.isArray(ex.exercises)) list.push(...ex.exercises);
            else list.push(ex);
        }
        for (const ex of list) {
            const value = matches(ex) ? read(ex) : null;
            if (value) return { date: String(t.date), value };
        }
    }
    return null;
}

// Wyniki z ostatniego treningu: { date, sets: [{ reps, weight }] } (tylko serie z powtórzeniami) albo null.
export function lastResult(name, trainings, beforeDate) {
    const last = lastEntry(name, trainings, beforeDate, 'strength', (ex) => {
        const sets = (Array.isArray(ex.sets) ? ex.sets : [])
            .filter((s) => s && Number(s.reps) > 0)
            .map((s) => ({ reps: Number(s.reps), weight: Number(s.weight) || 0 }));
        return sets.length ? sets : null;
    });
    return last && { date: last.date, sets: last.value };
}

// Czas z ostatniego cardio: { date, sec } albo null.
export function lastCardio(name, trainings, beforeDate) {
    const last = lastEntry(name, trainings, beforeDate, 'cardio', (ex) => sekundyCardio(ex) || null);
    return last && { date: last.date, sec: last.value };
}

// „1.12: 12×80 · 10×62,5 · 15” — ciężar 0 (masa ciała) pokazujemy jako same powtórzenia.
export function formatLast(last) {
    if (!last) return '';
    const [, m, d] = String(last.date).split('-').map(Number);
    const sets = last.sets.map((s) => (s.weight ? `${s.reps}×${String(s.weight).replace('.', ',')}` : `${s.reps}`));
    return `${d}.${m}: ${sets.join(' · ')}`;
}

const WEEKDAYS = ['niedz', 'pon', 'wt', 'śr', 'czw', 'pt', 'sob'];

// „pon 7.12” — skrót dnia tygodnia i data (bez zera z przodu), do nagłówka karty „Ostatnio”.
export function formatLastDay(date) {
    const [y, m, d] = String(date).split('-').map(Number);
    return `${WEEKDAYS[new Date(y, m - 1, d).getDay()]} ${d}.${m}`;
}

// Ciężar jak w aplikacji (przecinek); 0 (masa ciała) → '' .
export const formatWeight = (w) => (w ? String(w).replace('.', ',') : '');

// Wynik na kafelku: „15×80”, a bez ciężaru samo „12”.
export function formatChip(set) {
    const w = formatWeight(set.weight);
    return w ? `${set.reps}×${w}` : `${set.reps}`;
}
