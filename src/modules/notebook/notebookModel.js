// Zeszyt: czysta logika kartki (bez DOM). Wszystkie funkcje zwracają nowe obiekty.
// Page = { exercises: [{ id, name, sets: [{ reps: number|null, weight: number|null }] }] }
// reps === null oznacza szkic serii (nie jest zapisywany).
// Superseria (jak w Treningu): pozycja { id, type: 'superset', exercises: [{ id, name, sets }] }. Runda i to serie
// o tym samym numerze u wszystkich ćwiczeń bloku (sets[i] każdego ćwiczenia); ćwiczenia mają tyle samo serii (szkice null).
// Seria może mieć `type` (np. 'warmup') — tylko gdy inny niż domyślny 'normal'.
// Cardio (UBB-46): pozycja { id, type: 'cardio', name, sec: number|null, biegnie?: true, raw? } ma jeden czas zamiast
// serii (brak `sets`) i nie wchodzi do superserii. `biegnie`: działa stoper (nie jest zapisywane). `raw`: zapis,
// z którego pozycja powstała; nietknięta pozycja wraca do zapisu dokładnie taka sama.
// Page.extra (opcjonalnie) = ćwiczenia spoza Zeszytu (np. zajęcia) z zapisanego treningu: nie są pokazywane,
// ale wracają bez zmian (na końcu listy) przy każdym zapisie, więc kartka ich nie kasuje.
import { jestCardio, sekundyCardio, minutyCardio } from '../cardio/cardio.js';

export function emptyPage() {
  return { exercises: [] };
}

export function sameName(a, b) {
  return String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
}

// `fromLast` (opcjonalnie): numer serii z ostatniego treningu, którą ta seria wpisała (kafelek „Ostatnio” jest wtedy włączony).
const cloneSet = (s) => {
  const c = { reps: s.reps, weight: s.weight };
  if (s.type) c.type = s.type;
  if (Number.isInteger(s.fromLast)) c.fromLast = s.fromLast;
  if (s.brak) c.brak = true;
  return c;
};
const cloneMember = (e) => ({ id: e.id, name: e.name, sets: e.sets.map(cloneSet) });
export const isSuperset = (e) => !!e && e.type === 'superset';
export const isCardio = (e) => !!e && e.type === 'cardio';
const cloneExercise = (e) => {
  if (isSuperset(e)) return { id: e.id, type: 'superset', exercises: e.exercises.map(cloneMember) };
  return isCardio(e) ? { ...e } : cloneMember(e);
};
// Ćwiczenie o danym id: zwykłe (poziom kartki) albo z bloku superserii; parent = blok albo null.
export function locate(page, id) {
  if (!page) return null;
  for (const e of page.exercises) {
    if (isSuperset(e)) {
      const m = e.exercises.find((x) => x.id === id);
      if (m) return { ex: m, parent: e };
    } else if (e.id === id) return { ex: e, parent: null };
  }
  return null;
}
export const roundCount = (ss) => ss.exercises.reduce((n, m) => Math.max(n, m.sets.length), 0);
// Wyrównuje liczbę serii ćwiczeń bloku do liczby rund (brakujące to szkice).
const padRounds = (ss) => {
  const n = roundCount(ss);
  for (const m of ss.exercises) while (m.sets.length < n) m.sets.push({ reps: null, weight: null });
  return ss;
};
// Superseria z planu ze spadkami (dropset): spadek stoi w osobnym wierszu pod swoją serią, a ćwiczenie bez spadku ma tam puste
// miejsce { brak: true }, którego nie widać i którego nie ma w zapisie. Dzięki temu kolejne rundy się nie przesuwają.
const alignDrops = (ss) => {
  const grupy = ss.exercises.map((m) => {
    const out = [[]]; // out[0]: spadki przed pierwszą serią (zwykle pusto), dalej [seria, ...spadki]
    for (const s of m.sets) {
      if (s.brak) continue;
      if (s.type === 'dropset') out[out.length - 1].push(s);
      else out.push([s]);
    }
    return out;
  });
  const ile = Math.max(...grupy.map((g) => g.length));
  ss.exercises.forEach((m, k) => {
    m.sets = [];
    for (let n = 0; n < ile; n++) {
      const own = grupy[k][n] || [{ reps: null, weight: null }];
      const wierszy = Math.max(...grupy.map((g) => (g[n] || []).length));
      m.sets.push(...own);
      for (let i = own.length; i < wierszy; i++) m.sets.push({ reps: null, weight: null, type: 'dropset', brak: true });
    }
  });
  return ss;
};
// Wiersz samych spadków: żadne ćwiczenie bloku nie ma w nim zwykłej serii.
export const isDropRow = (ss, r) => ss.exercises.every((m) => m.sets[r]?.type === 'dropset');
const withExtra = (next, page) => (page.extra && page.extra.length ? { ...next, extra: page.extra } : next);
const clonePage = (page) => withExtra({ exercises: page.exercises.map(cloneExercise) }, page);

// Ostatnia nie-null wartość pola z serii ćwiczenia (szkice null pomijamy).
function lastValue(sets, field) {
  for (let i = sets.length - 1; i >= 0; i--) {
    if (sets[i][field] !== null && sets[i][field] !== undefined) return sets[i][field];
  }
  return null;
}

const DEFAULT_COPY = { copyReps: true, copyWeight: false };

// options: { copyReps = true, copyWeight = false } — co skopiować z poprzednich serii do nowej.
export function addSet(page, exerciseId, options = DEFAULT_COPY) {
  const { copyReps, copyWeight } = { ...DEFAULT_COPY, ...options };
  const next = clonePage(page);
  const loc = locate(next, exerciseId);
  if (!loc || isCardio(loc.ex)) return { page: next, exerciseId, setIndex: -1 };
  const ex = loc.ex;
  ex.sets.push({
    reps: copyReps ? lastValue(ex.sets, 'reps') : null,
    weight: copyWeight ? lastValue(ex.sets, 'weight') : null,
  });
  return { page: next, exerciseId, setIndex: ex.sets.length - 1 };
}

// Kafelki „Ostatnio” (last = { sets: [{ reps, weight }] }): każda seria z historii to włącznik. Wpisana seria
// pamięta swoje źródło w `fromLast`, więc stan kafelków przetrwa przeładowanie. Wpisanych wartości nie nadpisujemy.
// Ćwiczenie w superserii i cardio zostają bez zmian.
export function canFillFromLast(ex, last) {
  if (!ex || isSuperset(ex) || isCardio(ex) || !last || !Array.isArray(last.sets)) return false;
  return last.sets.some((_, i) => !isLastOn(ex, i));
}

// Czy seria z ostatniego treningu o numerze i (od 0) jest już wpisana (któraś seria ćwiczenia ma fromLast === i).
export const isLastOn = (ex, i) => !!ex && Array.isArray(ex.sets) && ex.sets.some((s) => s.fromLast === i);

// Wpisuje serię i z ostatniego treningu: do pierwszej pustej serii (bez powtórzeń, nie wpisanej z kafelka)
// albo, gdy pustej nie ma, jako nową serię na końcu. Zwraca true, gdy coś zmieniono. Mutuje ex.
function turnOn(ex, last, i) {
  const src = last.sets[i];
  if (!src || isLastOn(ex, i)) return false;
  const slot = ex.sets.find((s) => (s.reps === null || s.reps === undefined) && !Number.isInteger(s.fromLast) && s.type !== 'dropset');
  if (slot) {
    slot.reps = src.reps;
    if (slot.weight === null || slot.weight === undefined) slot.weight = src.weight;
    slot.fromLast = i;
  } else {
    ex.sets.push({ reps: src.reps, weight: src.weight, fromLast: i });
  }
  return true;
}

// Stuknięcie kafelka: wyłączony — wpisuje serię, włączony — usuwa serię, którą wpisał (ćwiczenie zostaje,
// nawet gdy była to jego jedyna seria: wtedy wraca pusty szkic). Z `puste` (trening z planu) wiersz serii zostaje, pusty.
export function toggleFromLast(page, exerciseId, last, i, { puste = false } = {}) {
  const loc = locate(page, exerciseId);
  if (!loc || loc.parent || isCardio(loc.ex) || !last || !Array.isArray(last.sets) || !last.sets[i]) return { page, changed: false };
  const next = clonePage(page);
  const ex = locate(next, exerciseId).ex;
  const at = ex.sets.findIndex((s) => s.fromLast === i);
  if (at >= 0 && puste) {
    const { fromLast, ...set } = ex.sets[at];
    ex.sets[at] = { ...set, reps: null, weight: null };
  } else if (at >= 0) {
    ex.sets.splice(at, 1);
    if (!ex.sets.length) ex.sets.push({ reps: null, weight: null });
  } else turnOn(ex, last, i);
  return { page: next, changed: true };
}

// „Wpisz wszystkie”: włącza wszystkie wyłączone kafelki po kolei (najpierw puste serie, potem nowe).
export function fillFromLast(page, exerciseId, last) {
  const loc = locate(page, exerciseId);
  if (!loc || loc.parent || !canFillFromLast(loc.ex, last)) return { page, changed: false };
  const next = clonePage(page);
  const ex = locate(next, exerciseId).ex;
  last.sets.forEach((_, i) => turnOn(ex, last, i));
  return { page: next, changed: true };
}

const newStrength = (id, name) => ({ id, name, sets: [{ reps: null, weight: null }] });
const newCardio = (id, name) => ({ id, type: 'cardio', name, sec: null });

// Cardio nie ma serii: setIndex -1, także gdy to samo cardio już jest na kartce.
export function addExercise(page, name, newId, options) {
  const existing = page.exercises.find((e) => !isSuperset(e) && sameName(e.name, name));
  if (existing) return addSet(page, existing.id, options);
  const next = clonePage(page);
  const trimmed = String(name).trim();
  const cardio = jestCardio(trimmed);
  next.exercises.push(cardio ? newCardio(newId, trimmed) : newStrength(newId, trimmed));
  return { page: next, exerciseId: newId, setIndex: cardio ? -1 : 0 };
}

// Czas i stoper ćwiczenia cardio; pominięte pole zostaje bez zmian, zero to brak czasu.
export function setCardio(page, exerciseId, { sec, biegnie }) {
  const next = clonePage(page);
  const ex = (locate(next, exerciseId) || {}).ex;
  if (!isCardio(ex)) return next;
  if (sec !== undefined) ex.sec = sec || null;
  if (biegnie) ex.biegnie = true;
  else if (biegnie !== undefined) delete ex.biegnie;
  return next;
}

export function updateSet(page, exerciseId, setIndex, patch) {
  const next = clonePage(page);
  const ex = (locate(next, exerciseId) || {}).ex;
  if (!ex || isCardio(ex) || !ex.sets[setIndex]) return next;
  const set = ex.sets[setIndex];
  if (patch && 'reps' in patch) set.reps = patch.reps;
  if (patch && 'weight' in patch) set.weight = patch.weight;
  return next;
}

export function removeSet(page, exerciseId, setIndex) {
  const next = clonePage(page);
  const loc = locate(next, exerciseId);
  if (!loc || isCardio(loc.ex)) return next;
  const ex = loc.ex;
  ex.sets.splice(setIndex, 1);
  if (loc.parent) return next; // w superserii serie usuwa się rundami (removeRound)
  if (ex.sets.length === 0) next.exercises = next.exercises.filter((e) => e.id !== exerciseId);
  return next;
}

const isBlank = (v) => v === null || v === undefined;

// Zmiana nazwy zmienia też rodzaj, dopóki nic nie wpisano: siłowe bez wartości ↔ cardio bez czasu.
// Cardio z zapisu (`raw`) zostaje cardio: jako puste ćwiczenie siłowe zniknęłoby z zapisanego treningu.
export function renameExercise(page, exerciseId, name) {
  const next = clonePage(page);
  const loc = locate(next, exerciseId);
  if (!loc) return next;
  const ex = loc.ex;
  if (loc.parent) { ex.name = String(name).trim(); return next; } // w superserii nazwy się nie scala
  const trimmed = String(name).trim();
  const replaceWith = (e) => { next.exercises[next.exercises.indexOf(ex)] = e; return next; };
  if (isCardio(ex)) {
    // Ta sama nazwa (np. zapisana ze spacją na brzegu) nie zmienia zapisu.
    if (ex.name.trim() === trimmed) return next;
    if (!ex.raw && !ex.sec && !ex.biegnie && !jestCardio(trimmed)) return replaceWith(newStrength(ex.id, trimmed));
    ex.name = trimmed;
    return next;
  }
  if (ex.name.trim() === trimmed) return next; // dotknięcie nazwy bez zmiany: nic nie scalamy ani nie zamieniamy
  if (jestCardio(trimmed) && ex.sets.every((s) => isBlank(s.reps) && isBlank(s.weight))) return replaceWith(newCardio(ex.id, trimmed));
  const target = next.exercises.find((e) => !isSuperset(e) && !isCardio(e) && e.id !== exerciseId && sameName(e.name, name));
  if (!target) {
    ex.name = trimmed;
    return next;
  }
  // Scalanie: serie przemianowanego idą na koniec pierwszego ćwiczenia o tej nazwie.
  target.sets.push(...ex.sets);
  next.exercises = next.exercises.filter((e) => e !== ex);
  return next;
}

export function removeExercise(page, exerciseId) {
  const loc = locate(page, exerciseId);
  if (loc && loc.parent) return removeMember(page, exerciseId);
  return withExtra({ exercises: page.exercises.filter((e) => e.id !== exerciseId).map(cloneExercise) }, page);
}

// ---------- superserie ----------

// „+ SS”. memberIds: id ćwiczeń A i B nowego bloku. pickId: id miejsca do wybrania ćwiczenia (najpierw puste).
// Ostatnie na kartce jest zwykłym ćwiczeniem: staje się A nowego bloku z pustym B (jak „Połącz z następnym”:
// serie A bez zmian są rundami, B dostaje szkice; bez serii — jedna pusta runda). memberIds[0] nieużyte.
// Pusta kartka albo superseria lub cardio na końcu: nowy blok na końcu z dwoma pustymi miejscami (A, B) i pierwszą rundą.
export function addSuperset(page, ssId, memberIds, opcje) {
  const last = page.exercises[page.exercises.length - 1];
  if (last && !isSuperset(last) && !isCardio(last)) {
    const withB = { ...page, exercises: [...page.exercises, { id: memberIds[1], name: '', sets: [] }] };
    const next = joinWithNext(withB, last.id, ssId, opcje).page;
    const ss = next.exercises[next.exercises.length - 1];
    if (!roundCount(ss)) for (const m of ss.exercises) m.sets.push({ reps: null, weight: null });
    return { page: next, supersetId: ssId, pickId: memberIds[1] };
  }
  const next = clonePage(page);
  const exercises = memberIds.map((id) => ({ id, name: '', sets: [{ reps: null, weight: null }] }));
  next.exercises.push({ id: ssId, type: 'superset', exercises });
  return { page: next, supersetId: ssId, pickId: memberIds[0] };
}

// Kolejna runda: nowa seria u każdego ćwiczenia bloku (powtórzenia/ciężar z poprzedniej rundy wg ustawień).
export function addRound(page, ssId, options = DEFAULT_COPY) {
  const { copyReps, copyWeight } = { ...DEFAULT_COPY, ...options };
  const next = clonePage(page);
  const ss = next.exercises.find((e) => e.id === ssId && isSuperset(e));
  if (!ss) return { page: next, roundIndex: -1 };
  for (const m of ss.exercises) {
    m.sets.push({
      reps: copyReps ? lastValue(m.sets, 'reps') : null,
      weight: copyWeight ? lastValue(m.sets, 'weight') : null,
    });
  }
  padRounds(ss);
  return { page: next, roundIndex: roundCount(ss) - 1 };
}

// Kolejne ćwiczenie w bloku (tri-set, obwód): puste, z tyloma szkicami serii, ile jest rund.
export function addMember(page, ssId, memberId, { puste = false } = {}) {
  const next = clonePage(page);
  const ss = next.exercises.find((e) => e.id === ssId && isSuperset(e));
  if (!ss) return { page: next, memberId: null };
  ss.exercises.push({ id: memberId, name: '', sets: [] });
  (puste ? alignDrops : padRounds)(ss);
  return { page: next, memberId };
}

export function removeRound(page, ssId, roundIndex) {
  const next = clonePage(page);
  const ss = next.exercises.find((e) => e.id === ssId && isSuperset(e));
  if (!ss) return next;
  // Ostatnia runda: blok zostaje, a runda jest czyszczona (cały blok usuwa się z menu ćwiczenia albo koszem przy ćwiczeniu).
  // Runda znika razem ze swoimi spadkami; kosz przy spadku usuwa tylko ten spadek.
  let ile = 1;
  if (!isDropRow(ss, roundIndex)) while (roundIndex + ile < roundCount(ss) && isDropRow(ss, roundIndex + ile)) ile++;
  if (roundCount(ss) <= ile) {
    for (const m of ss.exercises) m.sets = [{ reps: null, weight: null }];
    return next;
  }
  for (const m of ss.exercises) m.sets.splice(roundIndex, ile);
  return next;
}

// Usunięcie ćwiczenia z bloku. Zostaje jedno: blok rozpada się na zwykłe ćwiczenie (serie bez zmian); zero: znika.
export function removeMember(page, memberId) {
  const next = clonePage(page);
  const loc = locate(next, memberId);
  if (!loc || !loc.parent) return next;
  const ss = loc.parent;
  ss.exercises = ss.exercises.filter((m) => m.id !== memberId);
  if (ss.exercises.some((m) => m.sets.some((s) => s.brak))) alignDrops(ss); // puste miejsca po usuniętym ćwiczeniu znikają
  const i = next.exercises.indexOf(ss);
  if (ss.exercises.length === 1) next.exercises.splice(i, 1, ss.exercises[0]);
  else if (ss.exercises.length === 0) next.exercises.splice(i, 1);
  return next;
}

// „Połącz z następnym w superserię”: zwykłe ćwiczenie i zwykłe ćwiczenie tuż po nim stają się blokiem (A, B).
// Serie wchodzą do rund po kolei; krótsze ćwiczenie dostaje szkice.
// Bez następnego zwykłego ćwiczenia albo gdy któreś to cardio: bez zmian.
export function joinWithNext(page, exerciseId, ssId, { puste = false } = {}) {
  const i = page.exercises.findIndex((e) => e.id === exerciseId && !isSuperset(e) && !isCardio(e));
  const nextEx = i >= 0 ? page.exercises[i + 1] : null;
  if (!nextEx || isSuperset(nextEx) || isCardio(nextEx)) return { page, supersetId: null };
  const next = clonePage(page);
  const ss = { id: ssId, type: 'superset', exercises: [next.exercises[i], next.exercises[i + 1]] };
  (puste ? alignDrops : padRounds)(ss);
  next.exercises.splice(i, 2, ss);
  return { page: next, supersetId: ssId };
}

export function parseReps(text) {
  const t = String(text ?? '').trim();
  if (!/^\d+$/.test(t)) return null;
  const n = parseInt(t, 10);
  return n >= 1 && n <= 999 ? n : null;
}

export function parseWeight(text) {
  const t = String(text ?? '').trim().replace(',', '.');
  if (t === '') return 0;
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(t)) return null;
  const n = Math.round(parseFloat(t) * 10) / 10;
  return n >= 0 && n <= 999.9 ? n : null;
}

// Czas z zapisu jako `sec` pozycji (null: brak czasu).
const secOf = (raw) => sekundyCardio(raw) || null;

// Zapis cardio albo null (nie ma czego zapisać). Czas wyczyszczony na kartce: pozycja znika z zapisu, jak ćwiczenie bez serii;
// zapis, który nigdy nie miał czasu, zostaje.
function cardioJson({ id, name, sec, biegnie, raw }) {
  if (!sec && !biegnie && !(raw && !secOf(raw))) return null;
  if (raw && name === raw.name && sec === secOf(raw)) return id === raw.id ? raw : { ...raw, id };
  const time = { cardioSeconds: sec || 0, duration_minutes: minutyCardio(sec || 0) };
  return raw ? { ...raw, id, name, ...time } : { id, type: 'cardio', name, sets: [], ...time };
}

// `puste: true` (Zeszyt klienta z treningiem z planu): zapis ma też puste serie, ćwiczenia bez wpisów i cardio bez czasu, na swoich miejscach.
export function toExercisesJson(page, { puste = false } = {}) {
  const out = [];
  const keepAll = (s) => ({ weight: isBlank(s.reps) ? s.weight ?? null : s.weight ?? 0, reps: s.reps ?? null, type: s.type || 'normal', ...(Number.isInteger(s.fromLast) ? { fromLast: s.fromLast } : {}) });
  for (const e of page.exercises) {
    if (isCardio(e)) {
      const json = cardioJson(e);
      if (json) out.push(json);
      else if (puste) out.push({ id: e.id, type: 'cardio', name: e.name, sets: [], cardioSeconds: 0, duration_minutes: 0 });
      continue;
    }
    if (puste) {
      const member = (m) => ({ id: m.id, type: 'strength', name: m.name, sets: m.sets.filter((s) => !s.brak).map(keepAll) });
      // Miejsce superserii bez nazwy i bez wpisów nie trafia do zapisu.
      const members = isSuperset(e) ? e.exercises.filter((m) => m.name.trim() || m.sets.some((s) => !isBlank(s.reps))) : [e];
      if (members.length > 1) out.push({ id: e.id, type: 'superset', name: '', exercises: members.map(member) });
      else if (members.length) out.push(member(members[0]));
      continue;
    }
    if (isSuperset(e)) {
      // Zapisujemy jak Trening: ćwiczenia z seriami (puste miejsce bez nazwy i serii pomijamy); bez żadnej serii blok nie powstaje.
      // Puste pole w środku bloku: serie ćwiczenia dostają `round` (numer rundy od 0), żeby po odczycie
      // nie przesunęły się do wcześniejszych rund. Bez luk zapis jest taki sam jak w Treningu.
      const roundSets = (m) => {
        const kept = m.sets
          .map((s, round) => ({ s, round }))
          .filter(({ s }) => s.reps !== null && s.reps !== undefined);
        const gap = kept.some(({ round }, i) => round !== i);
        return kept.map(({ s, round }) => ({ weight: s.weight ?? 0, reps: s.reps, type: s.type || 'normal', ...(gap ? { round } : {}) }));
      };
      const members = e.exercises
        .map((m) => ({ id: m.id, type: 'strength', name: m.name, sets: roundSets(m) }))
        .filter((m) => m.sets.length || m.name.trim());
      if (members.some((m) => m.sets.length)) out.push({ id: e.id, type: 'superset', name: '', exercises: members });
      continue;
    }
    const sets = e.sets
      .filter((s) => s.reps !== null && s.reps !== undefined)
      .map((s) => ({ weight: s.weight ?? 0, reps: s.reps, type: s.type || 'normal', ...(Number.isInteger(s.fromLast) ? { fromLast: s.fromLast } : {}) }));
    if (sets.length) out.push({ id: e.id, type: 'strength', name: e.name, sets });
  }
  if (page.extra) out.push(...page.extra);
  return out;
}

const toSet = (s) => {
  const set = { reps: s.reps ?? null, weight: s.weight ?? null };
  if (s.type && s.type !== 'normal') set.type = s.type;
  if (Number.isInteger(s.fromLast) && s.fromLast >= 0) set.fromLast = s.fromLast;
  return set;
};
const toMember = (e) => ({
  id: e.id,
  name: e.name,
  sets: (e.sets || []).filter((s) => s && typeof s === 'object').map(toSet),
});
// Członek superserii: serie z polem `round` wracają na swoje miejsca (luki = puste szkice).
const MAX_ROUND = 99;
const toRoundMember = (e) => {
  const raw = (e.sets || []).filter((s) => s && typeof s === 'object');
  const placed = raw.every((s) => Number.isInteger(s.round) && s.round >= 0 && s.round <= MAX_ROUND);
  if (!placed || !raw.length) return toMember(e);
  const sets = [];
  for (const s of raw) {
    while (sets.length < s.round) sets.push({ reps: null, weight: null });
    if (sets.length === s.round) sets.push(toSet(s));
  }
  return { id: e.id, name: e.name, sets };
};
// Blok czytelny dla Zeszytu: superseria z samymi ćwiczeniami siłowymi. Inny blok wraca bez zmian w `extra`.
const isNotebookSuperset = (e) => isSuperset(e) && Array.isArray(e.exercises) && e.exercises.length > 0
  && e.exercises.every((m) => m && m.type === 'strength' && typeof m.name === 'string');

const isNotebookCardio = (e) => isCardio(e) && typeof e.name === 'string';

// `puste: true`: kartka z treningiem z planu (jak w toExercisesJson), spadki superserii stoją pod swoją serią.
export function fromExercisesJson(exercises, { puste = false } = {}) {
  const page = { exercises: [] };
  const extra = [];
  for (const e of (exercises || []).filter((x) => x)) {
    if (e.type === 'strength') page.exercises.push(toMember(e));
    else if (isNotebookCardio(e)) page.exercises.push({ id: e.id, type: 'cardio', name: e.name, sec: secOf(e), raw: e });
    else if (isNotebookSuperset(e)) page.exercises.push((puste ? alignDrops : padRounds)({ id: e.id, type: 'superset', exercises: e.exercises.map(toRoundMember) }));
    else extra.push(e);
  }
  return extra.length ? { ...page, extra } : page;
}

// Zmiana samych nazw ćwiczeń (Asystent Mapowania): mapa stara nazwa → nowa, tylko dokładnie takie nazwy. Działa na liście
// z zapisu treningu i na kartce w pamięci (superserie, zapis cardio `raw`). Bez zmian zwraca tę samą listę.
export function zmienNazwyCwiczen(exercises, mapa) {
  const zmien = (e) => {
    if (!e || typeof e !== 'object') return e;
    const nowe = {};
    if (mapa.has(e.name)) nowe.name = mapa.get(e.name);
    if (Array.isArray(e.exercises)) {
      const lista = zmienNazwyCwiczen(e.exercises, mapa);
      if (lista !== e.exercises) nowe.exercises = lista;
    }
    if (e.raw) {
      const raw = zmien(e.raw);
      if (raw !== e.raw) nowe.raw = raw;
    }
    return Object.keys(nowe).length ? { ...e, ...nowe } : e;
  };
  const wynik = exercises.map(zmien);
  return wynik.some((e, i) => e !== exercises[i]) ? wynik : exercises;
}

const pad = (n) => String(n).padStart(2, '0');

export function localDateStr(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function shiftDate(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return localDateStr(new Date(y, m - 1, d + days));
}

export function formatDayLabel(dateStr, todayStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const label = new Date(y, m - 1, d).toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });
  return dateStr === todayStr ? `${label} · dziś` : label;
}
