// Ostatni wynik ćwiczenia: z zakończonych sesji trenera i z historii treningów klienta.
// Moduł czysty: bez DOM, nie zmienia argumentów.
import { formatNumber } from './trainerMeasurements.js';

const MAX_SETS = 20;

// Klucz nazwy ćwiczenia: NFC, bez skrajnych spacji, spacje zwinięte, małe litery.
export function lastKey(name) {
    return String(name ?? '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

function num(v) {
    return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function sessionTime(s) {
    return s.endedAt || s.startedAt || '';
}

// Serie normalne i odhaczone z ćwiczenia sesji; puste, gdy żadnej nie ma.
function doneSets(exercise) {
    return (exercise.sets || [])
        .filter((s) => s && s.done === true && s.type === 'normal')
        .slice(0, MAX_SETS)
        .map((s) => ({ kg: num(s.kg), reps: num(s.reps) }));
}

function finishedNewestFirst(sessions) {
    return (sessions || [])
        .filter((s) => s && s.status === 'zakonczona')
        .slice()
        .sort((a, b) => (sessionTime(a) < sessionTime(b) ? 1 : sessionTime(a) > sessionTime(b) ? -1 : 0));
}

export function lastFromSessions(sessions, name) {
    const key = lastKey(name);
    for (const s of finishedNewestFirst(sessions)) {
        for (const ex of s.exercises || []) {
            if (lastKey(ex.name) !== key) continue;
            const sets = doneSets(ex);
            if (sets.length) return { date: s.date, sets };
        }
    }
    return null;
}

export function lastMapFromSessions(sessions) {
    const map = new Map();
    for (const s of finishedNewestFirst(sessions)) {
        for (const ex of s.exercises || []) {
            const key = lastKey(ex.name);
            if (map.has(key)) continue;
            const sets = doneSets(ex);
            if (sets.length) map.set(key, { date: s.date, sets });
        }
    }
    return map;
}

// Serie z rekordu klienta: bez typu albo „normal”, powtórzenia > 0.
// Liczą się tylko odhaczone (isCompleted === true); wszystkie serie tylko wtedy, gdy żadna nie ma pola isCompleted
// (stare rekordy). Serie wstępnie wypełnione z planu i nieodhaczone nie są wykonanym wynikiem.
function clientSets(exercise) {
    const sets = (exercise.sets || []).filter((s) => s && (s.type == null || s.type === 'normal') && s.reps > 0);
    const all = exercise.sets || [];
    const legacy = !all.some((s) => s && Object.prototype.hasOwnProperty.call(s, 'isCompleted'));
    const chosen = legacy ? sets : sets.filter((s) => s.isCompleted === true);
    return chosen.slice(0, MAX_SETS).map((s) => ({ kg: num(s.weight), reps: num(s.reps) }));
}

function* flatExercises(list) {
    for (const ex of list || []) {
        if (!ex) continue;
        if (ex.type === 'superset' && Array.isArray(ex.exercises)) yield* flatExercises(ex.exercises);
        else yield ex;
    }
}

export function lastFromTrainings(trainings, name) {
    const key = lastKey(name);
    const sorted = (trainings || [])
        .filter(Boolean)
        .slice()
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    for (const t of sorted) {
        for (const ex of flatExercises(t.exercises)) {
            if (lastKey(ex.name) !== key) continue;
            const sets = clientSets(ex);
            if (sets.length) return { date: t.date, sets };
        }
    }
    return null;
}

// Nowsza z dwóch; przy równej dacie wygrywa a.
export function newerLast(a, b) {
    if (!a) return b || null;
    if (!b) return a;
    return b.date > a.date ? b : a;
}

// Podpowiedź kg dla `count` serii: i-ta seria poprzednio, dalej ostatnia kg.
export function prefillKg(last, count) {
    const out = [];
    const sets = last && last.sets ? last.sets : [];
    for (let i = 0; i < count; i++) {
        if (!sets.length) out.push(null);
        else out.push(i < sets.length ? sets[i].kg : sets[sets.length - 1].kg);
    }
    return out;
}

export function formatLast(last) {
    const parts = last.sets.map((s) => {
        const kg = s.kg == null ? '–' : formatNumber(s.kg);
        const reps = s.reps == null ? '–' : String(s.reps);
        return `${kg}×${reps}`;
    });
    const [, m, d] = String(last.date).split('-');
    return `${parts.join(', ')} (${d}.${m})`;
}
