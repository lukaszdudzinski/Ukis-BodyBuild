// Podpowiedzi nazw ćwiczeń dla Zeszytu. Czysta logika, bez DOM.
// Dawna nazwa z katalogu (alias) liczy się razem z nazwą główną i podpowiada nazwę główną;
// wyszukiwanie obejmuje też nazwę angielską i aliasy, ale pokazujemy zawsze tylko nazwę.
import { canonicalExerciseName, exerciseSearchTexts } from '../../data/ExerciseCatalog.js';

export function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();
}

function collectStrengthNames(exercises, out) {
  if (!Array.isArray(exercises)) return;
  for (const ex of exercises) {
    if (!ex) continue;
    if (ex.type === 'strength' && typeof ex.name === 'string' && ex.name.trim()) {
      out.push(ex.name.trim());
    } else if (ex.type === 'superset') {
      collectStrengthNames(ex.exercises, out);
    }
  }
}

export function buildSuggestionSource(trainings, catalog) {
  const names = [];
  for (const t of trainings || []) collectStrengthNames(t && t.exercises, names);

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
