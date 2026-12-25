// Zeszyt klienta (zgłoszenia 17 + 4): kartka Zeszytu ↔ sesja klienta w sejfie i trening z sesji jako plan.
// Czyste funkcje, bez DOM i bez sejfu; nie zmieniają argumentów.
//
// Kartka mówi formatem zapisu Zeszytu (jak treningi aplikacji, notebookModel.toExercisesJson):
//   zwykłe ćwiczenie { id, type: 'strength', name, sets: [{ weight, reps, type, fromLast? }] },
//   superseria { id, type: 'superset', name: '', exercises: [{ id, type: 'strength', name, sets: [{ weight, reps, type, round? }] }] },
//   cardio (UBB-46) { id, type: 'cardio', name, sets: [], cardioSeconds, duration_minutes }: czas zamiast serii.
// Sesja klienta to zwykły rekord trainerSession.js (kind 'session'): seria { kg, reps, type, done }, superseria jako łańcuch
// supersetWithNext. Pola dodatkowe (opcjonalne, stare sesje ich nie mają): ćwiczenie `id` i `supersetId` (id bloku kartki),
// seria `fromLast` (kafelek „Ostatnio”), ćwiczenie cardio `cardioSec` (całe sekundy, 0 = jeszcze bez czasu; `sets` puste).
// Luka rundy w superserii = seria nieodhaczona bez wartości na swoim miejscu.

import { jestCardioSesji, sekundyCardio, minutyCardio } from '../cardio/cardio.js';
import { muscleGroupFor, newPlan, newWorkout, newExercise, setWeekValues, MAX_SETS } from './trainerPlan.js';

const MAX_KG = 500;
const MAX_WORKOUTS = 7;
const GAP = () => ({ kg: null, reps: null, type: 'normal', done: false });

// Bloki sesji: kolejne ćwiczenia połączone supersetWithNext to jedna superseria; [{ start, items: [ex…] }].
function blocks(exercises) {
    const out = [];
    for (let i = 0; i < exercises.length; i++) {
        const start = i;
        while (i < exercises.length - 1 && exercises[i].supersetWithNext) i++;
        out.push({ start, items: exercises.slice(start, i + 1) });
    }
    return out;
}

const doneSets = (ex) => (ex.sets || []).map((s, round) => ({ s, round })).filter(({ s }) => s && s.done === true);

// Sesja → kartka. Tylko serie odhaczone (sesja z planu ma też serie niewykonane); ćwiczenie bez serii pomijamy.
// Ćwiczenia bez id (sesje z planu) dostają stałe id „<id sesji>:<numer>”.
export function sessionToExercises(session) {
    const exs = session.exercises || [];
    const exId = (ex, i) => ex.id ?? `${session.id}:${i}`;
    const out = [];
    for (const { start, items } of blocks(exs)) {
        // Superseria z jednym wpisanym ćwiczeniem (B jeszcze puste) zostaje superserią: zdradza ją supersetId.
        if (items.length === 1 && items[0].supersetId == null) {
            const ex = items[0];
            if (jestCardioSesji(ex)) {
                out.push({ id: exId(ex, start), type: 'cardio', name: ex.name, sets: [], cardioSeconds: ex.cardioSec, duration_minutes: minutyCardio(ex.cardioSec) });
                continue;
            }
            const sets = doneSets(ex).map(({ s }) => ({
                weight: s.kg ?? 0, reps: s.reps, type: s.type || 'normal', ...(Number.isInteger(s.fromLast) ? { fromLast: s.fromLast } : {}),
            }));
            if (sets.length) out.push({ id: exId(ex, start), type: 'strength', name: ex.name, sets });
            continue;
        }
        const members = items.map((ex, k) => {
            const kept = doneSets(ex);
            const gap = kept.some(({ round }, i) => round !== i);
            const sets = kept.map(({ s, round }) => ({ weight: s.kg ?? 0, reps: s.reps, type: s.type || 'normal', ...(gap ? { round } : {}) }));
            return { id: exId(ex, start + k), type: 'strength', name: ex.name, sets };
        }).filter((m) => m.sets.length || String(m.name || '').trim());
        if (members.some((m) => m.sets.length)) {
            out.push({ id: items[0].supersetId ?? `${session.id}:ss${start}`, type: 'superset', name: '', exercises: members });
        }
    }
    return out;
}

const toSessionSet = (s) => ({
    kg: s.weight ?? null, reps: s.reps, type: s.type || 'normal', done: true, ...(Number.isInteger(s.fromLast) ? { fromLast: s.fromLast } : {}),
});

// Ćwiczenie sesji z kartki. To samo ćwiczenie (to samo id, ta sama nazwa) zachowuje dane spoza kartki: plan ćwiczenia,
// „Ostatnio” i grupę mięśni (poprawka wcześniejszej sesji z planu nie gubi planu).
const sessionExercise = (e, extra, old) => {
    const same = !!old && old.name === e.name;
    return {
        id: e.id, name: e.name, muscleGroup: same && old.muscleGroup !== undefined ? old.muscleGroup : muscleGroupFor(e.name),
        supersetWithNext: false, planned: same ? old.planned ?? null : null, last: same ? old.last ?? null : null, ...extra,
    };
};

// Kartka → sesja: nowe ćwiczenia sesji, reszta rekordu (status, czas, płatność) bez zmian.
// Serie nieodhaczone (niewykonane serie sesji z planu) na kartce nie istnieją, więc po poprawce ich nie ma.
export function withExercises(session, exercises) {
    const oldById = new Map((session.exercises || []).map((ex, i) => [ex.id ?? `${session.id}:${i}`, ex]));
    const out = [];
    for (const e of exercises || []) {
        if (!e) continue;
        if (e.type === 'strength') {
            out.push(sessionExercise(e, { sets: (e.sets || []).map(toSessionSet) }, oldById.get(e.id)));
        } else if (e.type === 'cardio') {
            out.push(sessionExercise(e, { sets: [], cardioSec: sekundyCardio(e) }, oldById.get(e.id)));
        } else if (e.type === 'superset' && Array.isArray(e.exercises)) {
            e.exercises.forEach((m, k) => {
                const sets = [];
                for (const s of m.sets || []) {
                    if (Number.isInteger(s.round)) while (sets.length < s.round) sets.push(GAP());
                    sets.push(toSessionSet(s));
                }
                out.push(sessionExercise(m, { supersetId: e.id, supersetWithNext: k < e.exercises.length - 1, sets }, oldById.get(m.id)));
            });
        }
    }
    return { ...structuredClone(session), exercises: out };
}

// Historia klienta w formacie treningów (podpowiedzi nazw, „Ostatnio”, para do superserii).
export function sessionsToTrainings(sessions) {
    return (sessions || []).filter(Boolean).map((s) => ({ id: s.id, date: s.date, exercises: sessionToExercises(s) }));
}

// Ekran końca treningu: czas w minutach, ćwiczenia z co najmniej jedną serią albo z czasem cardio, serie odhaczone
// i suma czasu cardio w sekundach.
export function sessionSummary(session) {
    let exercises = 0;
    let sets = 0;
    let cardioSec = 0;
    for (const ex of session.exercises || []) {
        const n = doneSets(ex).length;
        const sec = jestCardioSesji(ex) ? ex.cardioSec : 0;
        if (n || sec) exercises++;
        sets += n;
        cardioSec += sec;
    }
    return { minutes: Math.round((session.activeSec || 0) / 60), exercises, sets, cardioSec };
}

// ---------- trening z sesji jako plan (zgłoszenie 4) ----------

// Pusty ciężar zapisuje się w Zeszycie jako 0 (masa ciała): w planie to seria bez ciężaru, nie „0 kg”.
const planKg = (kg) => (typeof kg === 'number' && kg > 0 && kg <= MAX_KG ? kg : null);

// Serie, które wejdą do planu; ćwiczenie bez takich serii (także cardio) do planu nie wchodzi.
const planableSets = (ex) => doneSets(ex).filter(({ s }) => Number.isInteger(s.reps) && s.reps > 0).slice(0, MAX_SETS);

// Ile ćwiczeń sesji wejdzie do planu (0: nie ma z czego zrobić planu, np. samo cardio).
export function planableExercises(session) {
    return (session.exercises || []).filter((ex) => planableSets(ex).length).length;
}

// Trening planu z sesji: ćwiczenia z seriami, tydzień 1 „Na serię” (powtórzenia i ciężar każdej serii), dalsze tygodnie null
// („jak poprzedni”). Superseria zostaje, także gdy puste ćwiczenie ze środka bloku wypada.
export function workoutFromSession(plan, session) {
    const workout = newWorkout(plan);
    const kept = [];
    blocks(session.exercises || []).forEach((block, b) => {
        for (const ex of block.items) {
            const sets = planableSets(ex);
            if (!sets.length) continue;
            const setList = sets.map(({ s }) => ({ reps: String(s.reps), kg: planKg(s.kg) }));
            let pe = newExercise(plan, { name: ex.name, muscleGroup: ex.muscleGroup ?? muscleGroupFor(ex.name) });
            pe = setWeekValues(pe, 0, { setList, effort: null });
            kept.push({ pe, block: b });
        }
    });
    workout.exercises = kept.map(({ pe, block }, i) => ({ ...pe, supersetWithNext: !!kept[i + 1] && kept[i + 1].block === block }));
    return workout;
}

// „Zapisz jako nowy plan”: plan klienta „Plan z D.M” z jednym treningiem i wybraną liczbą tygodni.
export function planFromSession(session, { client, settings = null, today = new Date(), weeks = 4 } = {}) {
    const plan = newPlan({ client, settings, today });
    const [, m, d] = String(session.date).split('-').map(Number);
    plan.name = `Plan z ${d}.${m}`;
    plan.weeks = weeks;
    plan.workouts = [];
    plan.workouts = [workoutFromSession(plan, session)];
    return plan;
}

export const canAddWorkout = (plan) => !!plan && (plan.workouts || []).length < MAX_WORKOUTS;

// „Dodaj do planu”: nowy trening (następna litera) na końcu planu.
export function addWorkoutToPlan(plan, session) {
    if (!canAddWorkout(plan)) throw new Error('ZA_DUZO_TRENINGOW');
    const next = structuredClone(plan);
    next.workouts = [...(next.workouts || []), workoutFromSession(next, session)];
    return next;
}
