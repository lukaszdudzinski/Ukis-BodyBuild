// Wybór treningu na dziś (UBB-103, etap 2): przycisk z nazwą treningu u góry Zeszytu klienta i listy szczegółowej
// oraz arkusz „Co dziś robicie?” z treningami planu i pustą kartką.
import { h, icon } from './dom.js';
import { openSheet } from './sheet.js';
import { plural } from '../trainerModel.js';
import { startSession } from './sessionScreen.js';

// „Trening A tydz. 1 z 8 ▾”; bez nazwy treningu „Pusta kartka”.
export function workoutPickButton({ name, week, weeks }, onclick) {
    return h('button', { type: 'button', class: 'tz-wybor', 'aria-haspopup': 'dialog', onclick },
        h('span', { class: 'tz-wybor-nazwa' }, name || 'Pusta kartka'),
        name && week ? h('small', {}, ` tydz. ${week}${weeks ? ` z ${weeks}` : ''}`) : null,
        icon('chevron-down'));
}

function workoutSub(w) {
    const exercises = w.exercises || [];
    if (!exercises.length) return 'Bez ćwiczeń';
    return `${plural(exercises.length, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')}, zaczyna ${exercises[0].name}`;
}

// Wynik: { workoutId } (null: pusta kartka) albo null, gdy arkusz zamknięto lub wybrano bieżący trening.
export async function pickWorkout(ctx, { plan, workoutId = null }) {
    const picked = await openSheet(ctx, {
        label: 'Co dziś robicie?', title: 'Co dziś robicie?',
        build: (body, close) => {
            const option = (id, title, sub) => {
                const on = id === workoutId;
                return h('button', { type: 'button', class: `tz-wybor-poz${on ? ' tz-on' : ''}`, 'aria-pressed': String(on), onclick: () => close({ workoutId: id }) },
                    h('span', {}, h('b', {}, title), h('small', {}, sub)), on ? icon('check') : null);
            };
            body.append(
                h('div', { class: 'tz-wybor-lista' },
                    (plan.workouts || []).map((w) => option(w.id, w.name, workoutSub(w))),
                    option(null, 'Pusta kartka', 'Bez planu, ćwiczenia wpisujesz sam')),
                h('p', { class: 'sub' }, 'Jeśli na kartce są już wpisane serie, aplikacja najpierw zapyta.'));
        },
    });
    return picked && picked.workoutId !== workoutId ? picked : null;
}

// Pytanie przed zmianą treningu, w którym coś już jest. Przy odmowie nic się nie zmienia.
export function confirmReplace(ctx, { sets = 0, cardio = false } = {}) {
    const what = [sets ? plural(sets, 'seria', 'serie', 'serii') : null, cardio ? 'czas cardio' : null].filter(Boolean).join(' i ');
    return ctx.confirm({
        title: 'Zmienić trening?',
        text: `${what ? `Wpisane w tym treningu: ${what}.` : 'W tym treningu są już zmiany.'} Po zmianie znikną. Tego nie da się cofnąć.`,
        okLabel: 'Zmień trening', danger: true,
    });
}

// Otwiera wybrany trening zamiast bieżącego; „Wstecz” prowadzi potem na kartę klienta.
export async function openPicked(ctx, { clientId, plan, week, workoutId }) {
    await ctx.show('client', { id: clientId });
    await startSession(ctx, workoutId ? { clientId, planId: plan.id, workoutId, week } : { clientId, pusta: true });
}
