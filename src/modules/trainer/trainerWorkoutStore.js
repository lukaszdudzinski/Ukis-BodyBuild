// Zapisane treningi kreatora: nowy rodzaj rekordu sejfu `workout` (szyfrowany jak reszta, bez klienta).
// Dane tylko dopisujące: stara wersja aplikacji ładuje rekord do pamięci sejfu, ale żaden jej ekran go nie czyta
// (listy filtrują po `kind`), więc rekord jest dla niej niewidoczny i nieszkodliwy.
import { KINDS, validateWorkout, workoutSeconds } from './trainerWorkout.js';

export const WORKOUT_KIND = 'workout';

const clone = (x) => JSON.parse(JSON.stringify(x));

export function defaultName(workout, now = new Date()) {
    const label = KINDS[workout.kind] ? KINDS[workout.kind].label : 'Trening';
    return `${label} ${now.toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' })}`;
}

// Rekord do vault.put(): tylko poprawny trening, bez odwołań do stanu ekranu (głęboka kopia).
export function workoutRecord(workout, name, id) {
    const check = validateWorkout(workout);
    if (!check.ok) throw new Error(`NIEPOPRAWNY_TRENING: ${check.errors[0]}`);
    const clean = String(name || '').trim().slice(0, 80) || defaultName(workout);
    const rec = { kind: WORKOUT_KIND, name: clean, workout: clone({ kind: workout.kind, blocks: workout.blocks }), seconds: workoutSeconds(workout) };
    if (id) rec.id = id;
    return rec;
}

// Zapisane treningi, od najnowszych. Rekordy o zepsutym kształcie są pomijane (nie psują listy).
export function listWorkouts(vault) {
    return vault.list(WORKOUT_KIND)
        .filter((r) => r && r.workout && validateWorkout(r.workout).ok)
        .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
}
