// Sesja z klientem (spec 9.6, decyzje 7–11): wybór treningu (trasa session-start), ekran sesji (trasa session),
// przycisk startu w karcie klienta i startSession dla karty, wyboru i przeglądu planu.
// Sesja żyje wyłącznie w sejfie: nie woła DatabaseManager ani TrainingUI i nie pisze do localStorage.
// Dane do DOM tylko przez h() jako węzły tekstowe.
import { h, icon } from './dom.js';
import { plural } from '../trainerModel.js';
import { pickExercise } from './exercisePicker.js';
import { syncClient } from '../trainerPaymentsStore.js';
import { formatNumber } from '../trainerMeasurements.js';
import { DAYS, activePlan, workoutForDate, weekIndexFor, planSettings, formatWeekLine, parseDate, toIso } from '../trainerPlan.js';
import {
    newSession, addExercise, addSet, setValue, toggleSet, toggleSuperset, addActiveTime, plannedSet,
    setSessionNote, setSessionRpe, sessionStats, finishSession, inProgressSession, fillLikeLast, loadPlanWorkout,
} from '../trainerSession.js';
import { lastMapFromSessions, lastKey, formatLast } from '../trainerLastResults.js';
import { formatCzas, jestCardioSesji } from '../../cardio/cardio.js';
import { odbierzCzasyKlienta, porzucCzasySesji, sessionWithCardioTime } from '../trainerStoper.js';
import { parseWarmup } from '../trainerMobility.js';
import { sessionRoute, isZeszytSession, zeszytButton, saveOrKeep } from './zeszytScreen.js';

const SAVE_FAILED = 'Nie udało się zapisać. Spróbuj jeszcze raz.';
// Decyzja 8: zapis po zmianie z opóźnieniem, najwyżej jeden naraz.
const SAVE_DELAY_MS = 800;
// Przerwa między tyknięciami stopera dłuższa niż to oznacza uśpioną kartę: tego czasu nie liczymy (decyzja 9).
const MAX_TICK_GAP_MS = 5000;
const RPE_CHIPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

const fullName = (c) => `${c.firstName || ''} ${c.lastName || ''}`.trim();
const daysText = (days) => DAYS.filter((d) => (days || []).includes(d.id)).map((d) => d.label).join(', ');

// „25 listopada”.
export function sessionDateLabel(iso) {
    const d = parseDate(iso);
    return d ? d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' }) : '';
}

// „Rozpocznij trening A” (rozstrzygnięcie C12: bez imienia w dopełniaczu; imię jest w wierszu nad przyciskiem).
export function startLabel(workoutName) {
    const name = String(workoutName || '').trim();
    return /^Trening\s/.test(name) ? `Rozpocznij t${name.slice(1)}` : `Rozpocznij: ${name}`;
}

// mm:ss; ponad godzinę minuty rosną dalej („75:03”).
function clockText(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

const starting = new Map();
// Odhaczona rozgrzewka: tylko w pamięci, na czas treningu (id sesji → numery wierszy). Nie trafia do rekordu sesji.
const warmupDone = new Map();

// Sesja w toku klienta otwiera się zamiast drugiej. Inaczej nowa sesja z treningu planu (tydzień przycięty
// do mezocyklu, rozstrzygnięcie C4) albo pusta, zapisana od razu, żeby przetrwała zamknięcie aplikacji.
export function startSession(ctx, { clientId, planId = null, workoutId = null, week = null } = {}) {
    if (starting.has(clientId)) return starting.get(clientId);
    const run = (async () => {
        const open = inProgressSession(ctx.vault.list('session', clientId), clientId);
        if (open) {
            await ctx.show(...sessionRoute(open));
            return;
        }
        const plan = planId ? ctx.vault.get(planId) : null;
        const usable = plan && plan.kind === 'plan' && plan.clientId === clientId ? plan : null;
        const workout = usable && workoutId ? (usable.workouts || []).find((w) => w.id === workoutId) || null : null;
        const now = new Date();
        const picked = Number(week);
        const startWeek = !workout ? null
            : Number.isInteger(picked) && picked >= 1 && picked <= usable.weeks ? picked : weekIndexFor(usable, toIso(now)) + 1;
        const lastByName = lastMapFromSessions(ctx.vault.list('session', clientId));
        let saved;
        try {
            saved = await ctx.vault.put(newSession({ clientId, plan: workout ? usable : null, workout, week: startWeek, now, lastByName }));
        } catch (e) {
            console.error('[Strefa trenera] start sesji:', e && e.message);
            ctx.toast(SAVE_FAILED);
            return;
        }
        await ctx.show('session', { clientId, sessionId: saved.id });
    })().finally(() => starting.delete(clientId));
    starting.set(clientId, run);
    return run;
}

// Przyciski w karcie klienta: dokończenie sesji w toku (Zeszyt albo ekran sesji), trening na dziś z aktywnego planu
// albo wybór, a obok zawsze „Zeszyt” (szybki trening z klientem; przy sesji w toku otwiera ją); bez planu i bez sesji
// „Zeszyt” jest głównym przyciskiem. Główny przycisk i „Zeszyt” mają ten sam rozmiar (klasa tz-card-btn).
export function sessionCard(ctx, client) {
    const iso = toIso(new Date());
    const open = inProgressSession(ctx.vault.list('session', client.id), client.id);
    if (open) {
        return h('section', { class: 'card tz-stack' },
            h('button', { type: 'button', class: 'btn tz-card-btn', onclick: () => ctx.show(...sessionRoute(open)) },
                icon('play'), `Dokończ sesję (${sessionDateLabel(open.date)})`),
            zeszytButton(ctx, client.id, false, open));
    }
    const plan = activePlan(ctx.vault.list('plan', client.id), iso);
    const today = plan ? workoutForDate(plan, iso) : null;
    if (today) {
        return h('section', { class: 'card tz-stack' },
            h('p', { class: 'sub' }, `${client.firstName || fullName(client)}: dziś ${today.workout.name} · tydz. ${today.week}/${plan.weeks}`),
            h('button', { type: 'button', class: 'btn tz-card-btn', onclick: () => startSession(ctx, { clientId: client.id, planId: plan.id, workoutId: today.workout.id }) },
                icon('play'), startLabel(today.workout.name)),
            zeszytButton(ctx, client.id),
            h('div', { class: 'tz-links' },
                h('button', { type: 'button', class: 'tz-link', onclick: () => ctx.show('session-start', { clientId: client.id }) }, 'Inny trening')));
    }
    if (plan) {
        return h('section', { class: 'card tz-stack' },
            h('button', { type: 'button', class: 'btn tz-card-btn', onclick: () => ctx.show('session-start', { clientId: client.id }) },
                icon('play'), 'Rozpocznij sesję z klientem'),
            zeszytButton(ctx, client.id));
    }
    return h('section', { class: 'card tz-stack' }, zeszytButton(ctx, client.id, true));
}

// Przycisk „Rozpocznij trening A” przy treningu w przeglądzie planu; week = tydzień wybrany żetonami przeglądu.
export function planStartButton(ctx, plan, workout, week = null) {
    if (!plan || !workout || plan.status === 'archiwum') return null;
    return h('button', { type: 'button', class: 'btn', onclick: () => startSession(ctx, { clientId: plan.clientId, planId: plan.id, workoutId: workout.id, week }) },
        icon('play'), startLabel(workout.name));
}

// Żetony tygodni „Tydz. N” (grupa przycisków); selected = numer 1…weeks, onPick(numer).
export function weekChips(weeks, selected, onPick, label = 'Tydzień') {
    return h('div', { class: 'tz-row', role: 'group', 'aria-label': label },
        Array.from({ length: weeks }, (_, k) => h('button', {
            type: 'button', class: `chip tz-week${k + 1 === selected ? ' chipon' : ''}`, 'aria-pressed': String(k + 1 === selected),
            onclick: () => onPick(k + 1),
        }, `Tydz. ${k + 1}`)));
}

// ---------- Wybór treningu (trasa session-start { clientId }) ----------

function renderStart(root, params, ctx) {
    const client = params.clientId ? ctx.vault.get(params.clientId) : null;
    if (!client) { ctx.show('clients', {}, { reset: true }); return; }
    const open = inProgressSession(ctx.vault.list('session', client.id), client.id);
    if (open) {
        root.append(h('section', { class: 'card tz-stack' },
            h('h2', { class: 'hd' }, 'Sesja w toku'),
            h('p', { class: 'sub' }, 'Najpierw dokończ albo odrzuć sesję, która jest w toku.'),
            h('div', { class: 'tz-row' },
                h('button', { type: 'button', class: 'btn', onclick: () => ctx.show(...sessionRoute(open)) },
                    icon('play'), `Dokończ sesję (${sessionDateLabel(open.date)})`))));
        return;
    }
    const iso = toIso(new Date());
    const plan = activePlan(ctx.vault.list('plan', client.id), iso);
    const today = plan ? workoutForDate(plan, iso) : null;
    const start = (opts) => startSession(ctx, { clientId: client.id, ...opts });
    const workouts = plan ? plan.workouts || [] : [];
    let week = plan ? weekIndexFor(plan, iso) + 1 : 1;
    const planBox = h('section', { class: 'card tz-stack' });

    const paintPlan = () => {
        const focused = root.contains(document.activeElement) ? document.activeElement.textContent : null;
        planBox.replaceChildren(
            h('div', {},
                h('h3', { class: 'hd tz-set-hd' }, plan.name),
                h('p', { class: 'mut' }, `Tydzień ${week} z ${plan.weeks}`)),
            weekChips(plan.weeks, week, (k) => { week = k; paintPlan(); }),
            // Każdy trening to wyraźny przycisk startu (zgłoszenie 2026-12-03: kafelek „Trening A · Pn” nie wyglądał na start).
            workouts.length
                ? h('div', { class: 'tz-stack' }, workouts.map((w) => h('div', { class: 'tz-stack tz-tight' },
                    h('button', { type: 'button', class: 'btn', onclick: () => start({ planId: plan.id, workoutId: w.id, week }) },
                        icon('play'), startLabel(w.name)),
                    h('p', { class: 'mut' }, [
                        daysText(w.days) || 'bez stałych dni',
                        plural((w.exercises || []).length, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń'),
                        today && today.workout.id === w.id ? 'na dziś' : null,
                    ].filter(Boolean).join(' · ')))))
                : h('p', { class: 'mut' }, 'Plan nie ma jeszcze treningów.'));
        if (focused) [...planBox.querySelectorAll('.chip')].find((b) => b.textContent === focused)?.focus();
    };
    if (plan) paintPlan();
    const planCard = plan ? planBox
        : h('section', { class: 'card' }, h('p', { class: 'sub' }, 'Klient nie ma aktywnego planu.'));

    root.append(h('div', { class: 'tz-stack' },
        h('section', { class: 'card tz-stack' },
            h('h2', { class: 'hd' }, 'Sesja z klientem'),
            h('p', { class: 'sub' }, fullName(client))),
        planCard,
        // Trening bez planu: Zeszyt klienta (dawna „Pusta sesja”).
        h('section', { class: 'card tz-stack' }, zeszytButton(ctx, client.id, !plan))));
}

// ---------- Ekran sesji (trasa session { clientId, sessionId }) ----------

function renderSession(root, params, ctx) {
    const client = params.clientId ? ctx.vault.get(params.clientId) : null;
    if (!client) { ctx.show('clients', {}, { reset: true }); return; }
    let session = params.sessionId ? ctx.vault.get(params.sessionId) : null;
    if (!session || session.kind !== 'session' || session.clientId !== client.id || session.status !== 'w_toku') {
        ctx.show('client', { id: client.id });
        return;
    }
    // Sesja z Zeszytu klienta otwiera się w Zeszycie (ta sama kartka, nie drugi ekran treningu).
    if (isZeszytSession(session)) {
        ctx.show('client', { id: client.id });
        ctx.show(...sessionRoute(session));
        return;
    }
    // Plan sesji może pojawić się po wczytaniu treningu z planu, więc czytamy go przy każdym rysowaniu.
    const sessionPlan = () => (session.planId ? ctx.vault.get(session.planId) : null);
    const { sessionMinutes } = planSettings(ctx.vault.list('trainer_settings')[0] || null);

    // --- Czas (decyzja 9): liczy się tylko, gdy ekran sesji jest widoczny. ---
    let pendingMs = 0;
    let lastTick = Date.now();
    const visible = () => root.isConnected && document.visibilityState !== 'hidden' && root.getClientRects().length > 0;
    const tick = () => {
        const now = Date.now();
        const gap = now - lastTick;
        lastTick = now;
        if (gap > 0 && gap <= MAX_TICK_GAP_MS && visible()) pendingMs += gap;
    };
    const accrue = () => {
        tick();
        const secs = Math.floor(pendingMs / 1000);
        if (secs > 0) {
            session = addActiveTime(session, secs);
            pendingMs -= secs * 1000;
        }
    };
    const activeNow = () => (session.activeSec || 0) + Math.floor(pendingMs / 1000);

    // --- Zapis (decyzja 8): po zmianie z opóźnieniem, od razu przy wyjściu, przed blokadą i w tle. ---
    let dirty = false;
    let timer = null;
    let chain = Promise.resolve();
    let closed = false;
    let closing = null; // trwające „Zakończ” albo „Odrzuć” (closeWith)
    let leaving = false;
    let handedOver = false; // sesję przejął sejf (leaveSession): spóźnione zapisy tego ekranu nie mogą nadpisać nowszych
    let savedActive = session.activeSec || 0;
    const write = async () => {
        if (closed || handedOver || !ctx.vault.isUnlocked()) return;
        accrue();
        if (!dirty && session.activeSec === savedActive) return;
        const rec = session;
        dirty = false;
        try {
            await ctx.vault.put(rec);
            savedActive = rec.activeSec;
        } catch (e) {
            // Ponowienie przy następnej zmianie (albo przy wyjściu z ekranu).
            console.error('[Strefa trenera] zapis sesji:', e && e.message);
            dirty = true;
            if (!leaving) ctx.toast(SAVE_FAILED); // przy wyjściu mówi o tym stały komunikat Strefy
        }
    };
    const saveNow = () => {
        clearTimeout(timer);
        timer = null;
        chain = chain.then(write);
        return chain;
    };
    const schedule = () => {
        dirty = true;
        clearTimeout(timer);
        timer = setTimeout(saveNow, SAVE_DELAY_MS);
    };
    const saveBeforeLeave = async () => {
        leaving = true;
        await saveNow();
        if (dirty || session.activeSec !== savedActive) throw new Error('SESJA_NIEZAPISANA');
    };
    const leave = ctx.onLeave(root, () => saveOrKeep(ctx, () => closing || saveBeforeLeave(), async () => {
        handedOver = true;
        accrue();
        await ctx.vault.keep(session);
        return true;
    }));
    // Czas cardio ze stopera: najpierw do sejfu, w kolejce zapisów tego ekranu, potem do sesji trzymanej tutaj.
    ctx.onCardioTimes(root, () => {
        chain = chain.then(async () => {
            if (closed || handedOver) return;
            await odbierzCzasyKlienta(ctx.vault);
            const stored = ctx.vault.isUnlocked() ? ctx.vault.get(session.id) : null;
            const times = stored ? stored.exercises.filter(jestCardioSesji) : [];
            if (!times.length) return;
            session = times.reduce((s, ex) => sessionWithCardioTime(s, ex.id, ex.cardioSec) || s, session);
            paint();
        });
    });

    // iOS potrafi zamknąć aplikację w tle bez żadnego zdarzenia: zapis przy przejściu w tło.
    const onVisibility = () => {
        if (document.visibilityState === 'hidden') { if (root.isConnected) saveNow(); }
        else lastTick = Date.now();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const clock = h('span', { class: 'tz-clock' }, clockText(activeNow()));
    const interval = setInterval(() => {
        if (!root.isConnected) { stop(); return; }
        tick();
        clock.textContent = clockText(activeNow());
    }, 1000);
    function stop() {
        clearInterval(interval);
        document.removeEventListener('visibilitychange', onVisibility);
    }

    const subText = () => {
        const plan = sessionPlan();
        const weekText = session.week ? (plan && plan.weeks ? ` · tydz. ${session.week}/${plan.weeks}` : ` · tydz. ${session.week}`) : '';
        return `${session.workoutName || 'Sesja bez planu'}${weekText}`;
    };
    const subtitle = h('p', { class: 'sub' }, subText());
    const head = h('section', { class: 'card tz-stack tz-sess-head' },
        h('div', { class: 'tz-between' },
            h('div', {},
                h('h2', { class: 'hd' }, fullName(client)),
                subtitle),
            h('div', { class: 'tz-clockbox' },
                h('span', { class: 'tz-sr' }, 'Czas sesji'),
                clock,
                h('span', { class: 'mut' }, `z ${sessionMinutes} min`))));

    // --- Ćwiczenia i serie ---
    const list = h('div', { class: 'tz-stack' });
    const change = (next) => {
        if (next === session || closed) return;
        session = next;
        schedule();
        paint();
    };

    // Błędny wpis (niezapisany) po data-key pola: wraca po przerysowaniu, póki wartość serii się nie zmieni
    // (poprawny wpis albo odhaczenie, które bierze wartość z planu).
    const rawInputs = new Map();

    const setRow = (exIdx, setIdx) => {
        const ex = session.exercises[exIdx];
        const set = ex.sets[setIdx];
        const n = setIdx + 1;
        // Podpowiedź z planu dla tej serii (przy „Na serię” każda seria i każdy spadek ma swoją).
        const p = plannedSet(ex, setIdx);
        const drop = set.type === 'dropset';
        const kg = h('input', {
            class: 'in', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': `Ciężar, seria ${n}`,
            placeholder: p && typeof p.kg === 'number' ? formatNumber(p.kg) : 'kg',
            value: set.kg === null || set.kg === undefined ? '' : formatNumber(set.kg),
            dataset: { key: `kg-${exIdx}-${setIdx}` },
        });
        const reps = h('input', {
            class: 'in', type: 'text', inputmode: 'numeric', autocomplete: 'off', 'aria-label': `Powtórzenia, seria ${n}`,
            placeholder: p && p.reps ? String(p.reps) : 'powt.',
            value: set.reps === null || set.reps === undefined ? '' : String(set.reps),
            dataset: { key: `reps-${exIdx}-${setIdx}` },
        });
        const markInvalid = (input, bad) => {
            input.classList.toggle('tz-invalid', bad);
            if (bad) input.setAttribute('aria-invalid', 'true');
            else input.removeAttribute('aria-invalid');
        };
        // Wpisywanie nie przerysowuje ekranu (fokus zostaje w polu); błędna wartość zostaje oznaczona i niezapisana.
        const bind = (input, fieldName) => {
            const key = input.dataset.key;
            const raw = rawInputs.get(key);
            if (raw && raw.stored === set[fieldName]) {
                input.value = raw.text;
                markInvalid(input, true);
            } else rawInputs.delete(key);
            input.addEventListener('input', () => {
                if (closed) return;
                const next = setValue(session, exIdx, setIdx, fieldName, input.value);
                const bad = next === session;
                markInvalid(input, bad);
                if (bad) rawInputs.set(key, { text: input.value, stored: session.exercises[exIdx].sets[setIdx][fieldName] });
                else {
                    rawInputs.delete(key);
                    session = next;
                    schedule();
                }
            });
        };
        bind(kg, 'kg');
        bind(reps, 'reps');
        const done = h('button', {
            type: 'button', class: 'tz-tick', 'aria-pressed': String(!!set.done), 'aria-label': `Seria ${n} wykonana`,
            dataset: { key: `tick-${exIdx}-${setIdx}` }, onclick: () => change(toggleSet(session, exIdx, setIdx)),
        }, icon('check'));
        return h('div', { class: `tz-set${set.done ? ' tz-done' : ''}${drop ? ' tz-drop' : ''}` },
            h('span', { class: 'tz-setnum' }, drop ? 'drop' : String(n)),
            reps, kg, done);
    };

    const exerciseView = (exIdx) => {
        const ex = session.exercises[exIdx];
        // Cardio (dopisane w Zeszycie klienta): sam czas. Serie albo superseria z nim zginęłyby przy zapisie kartki.
        if (jestCardioSesji(ex)) {
            return h('div', { class: 'tz-sess-ex tz-stack tz-tight' },
                h('h3', { class: 'tz-ex-name' }, ex.name),
                h('p', { class: 'sub' }, `Czas: ${formatCzas(ex.cardioSec)}`));
        }
        const last = exIdx === session.exercises.length - 1;
        const canLink = !last && !jestCardioSesji(session.exercises[exIdx + 1]);
        const p = ex.planned;
        const line = p ? formatWeekLine(p, p) : '';
        const linked = !last && !!ex.supersetWithNext;
        return h('div', { class: 'tz-sess-ex tz-stack tz-tight' },
            h('h3', { class: 'tz-ex-name' }, ex.name),
            line ? h('p', { class: 'sub tz-planned' }, `Plan: ${line}`) : null,
            ex.last ? h('p', { class: 'mut tz-last' }, `Ostatnio: ${formatLast(ex.last)}`) : null,
            p && p.note ? h('p', { class: 'mut tz-note' }, p.note) : null,
            h('div', { class: 'tz-sets' },
                h('div', { class: 'tz-sets-hd mut', 'aria-hidden': 'true' },
                    h('span', {}, 'Seria'), h('span', {}, 'Powt.'), h('span', {}, 'kg'), h('span', {})),
                ex.sets.map((_, setIdx) => setRow(exIdx, setIdx))),
            h('div', { class: 'tz-row' },
                ex.last ? h('button', {
                    type: 'button', class: 'ghost tz-small', 'aria-label': `Jak ostatnio: ${ex.name}`, dataset: { key: `like-${exIdx}` },
                    onclick: () => change(fillLikeLast(session, exIdx)),
                }, 'Jak ostatnio') : null,
                h('button', { type: 'button', class: 'ghost tz-small', dataset: { key: `add-${exIdx}` }, onclick: () => change(addSet(session, exIdx, 'normal')) },
                    icon('plus'), 'Seria'),
                h('button', { type: 'button', class: 'ghost tz-small', dataset: { key: `drop-${exIdx}` }, onclick: () => change(addSet(session, exIdx, 'dropset')) },
                    icon('plus'), 'Dropset'),
                !canLink ? null : h('button', {
                    type: 'button', class: `chip${linked ? ' chipon' : ''}`, 'aria-pressed': String(linked),
                    title: 'Łączy z następnym ćwiczeniem', dataset: { key: `ss-${exIdx}` },
                    onclick: () => change(toggleSuperset(session, exIdx)),
                }, icon('link'), 'Superseria')));
    };

    let warmFor; // trening, którego rozgrzewka jest narysowana (pojawia się też po wczytaniu treningu z planu)
    // Ćwiczenia w superserii są w jednej ramce; supersetWithNext ostatniego ćwiczenia nic nie łączy.
    const paint = () => {
        const focused = root.contains(document.activeElement) ? document.activeElement.dataset.key : undefined;
        const exs = session.exercises;
        const blocks = [];
        for (let i = 0; i < exs.length; i++) {
            const from = i;
            while (i < exs.length - 1 && exs[i].supersetWithNext) i++;
            const views = [];
            for (let k = from; k <= i; k++) views.push(exerciseView(k));
            blocks.push(views.length > 1
                ? h('section', { class: 'card tz-stack tz-ss-group' },
                    h('p', { class: 'mut tz-iconline' }, icon('link'), h('span', {}, 'Superseria')), views)
                : h('section', { class: 'card tz-stack' }, views));
        }
        list.replaceChildren(...(blocks.length ? blocks
            : [h('section', { class: 'card' }, h('p', { class: 'sub tz-empty' }, 'Brak ćwiczeń. Dodaj pierwsze.'))]));
        if (focused) list.querySelector(`[data-key="${focused}"]`)?.focus();
        subtitle.textContent = subText();
        paintLoad();
        if (session.workoutId !== warmFor) { warmFor = session.workoutId; paintWarmup(); }
    };

    // Sesja bez planu (np. pusta): karta wczytania treningu z aktywnego planu klienta; znika po wczytaniu.
    const loadPlan = session.planId ? null : activePlan(ctx.vault.list('plan', client.id), toIso(new Date()));
    let loadWeek = loadPlan ? weekIndexFor(loadPlan, toIso(new Date())) + 1 : 1;
    const loadBox = h('section', { class: 'card tz-stack' });
    const paintLoad = () => {
        if (!loadPlan || session.planId) { loadBox.replaceChildren(); loadBox.hidden = true; return; }
        loadBox.hidden = false;
        const focused = root.contains(document.activeElement) ? document.activeElement.textContent : null;
        const workouts = loadPlan.workouts || [];
        loadBox.replaceChildren(
            h('div', {},
                h('h3', { class: 'hd tz-set-hd' }, 'Wczytaj trening z planu'),
                h('p', { class: 'mut' }, `${loadPlan.name} · tydzień ${loadWeek} z ${loadPlan.weeks}`)),
            weekChips(loadPlan.weeks, loadWeek, (k) => { loadWeek = k; paintLoad(); }),
            workouts.length
                ? h('div', { class: 'tz-row' }, workouts.map((w) => h('button', {
                    type: 'button', class: 'ghost',
                    onclick: () => change(loadPlanWorkout(session, {
                        plan: loadPlan, workout: w, week: loadWeek,
                        lastByName: lastMapFromSessions(ctx.vault.list('session', client.id)),
                    })),
                }, w.name)))
                : h('p', { class: 'mut' }, 'Plan nie ma jeszcze treningów.'));
        if (focused) [...loadBox.querySelectorAll('button')].find((b) => b.textContent === focused)?.focus();
    };

    // Rozgrzewka z treningu planu do odhaczania (UBB-100). Wiersz z katalogu mobility rozwija opis wykonania.
    const warmBox = h('section', { class: 'card tz-stack tz-sess-warm' });
    const paintWarmup = () => {
        const plan = sessionPlan();
        const workout = plan ? (plan.workouts || []).find((w) => w.id === session.workoutId) : null;
        const lines = parseWarmup(workout && workout.warmup);
        warmBox.hidden = !lines.length;
        if (!lines.length) { warmBox.replaceChildren(); return; }
        if (!warmupDone.has(session.id)) warmupDone.set(session.id, new Set());
        const done = warmupDone.get(session.id);
        const count = h('span', { class: 'mut' });
        const showCount = () => { count.textContent = `${done.size} z ${lines.length}`; };
        showCount();
        const box = h('details', { open: done.size < lines.length },
            h('summary', {}, h('span', { class: 'hd tz-set-hd' }, 'Rozgrzewka'), count),
            lines.map((l, i) => h('div', { class: 'tz-mob' },
                h('input', { type: 'checkbox', checked: done.has(i), 'aria-label': l.text, onchange: (e) => {
                    if (e.target.checked) done.add(i); else done.delete(i);
                    showCount();
                } }),
                l.how ? h('details', {}, h('summary', {}, l.text), h('p', { class: 'sub' }, l.how)) : h('span', { class: 'tz-mob-txt' }, l.text))));
        warmBox.replaceChildren(box);
    };

    const addEx = h('button', { type: 'button', class: 'ghost' }, icon('plus'), 'Ćwiczenie');
    addEx.addEventListener('click', async () => {
        const picked = await pickExercise(ctx, { title: 'Dodaj ćwiczenie' });
        if (!picked || !root.isConnected || closed) return;
        const last = lastMapFromSessions(ctx.vault.list('session', client.id)).get(lastKey(picked.name)) || null;
        change(addExercise(session, { ...picked, last }));
        addEx.focus();
    });

    // --- Notatka i RPE sesji ---
    const note = h('textarea', { class: 'in', rows: 3, maxlength: 2000, value: session.note || '' });
    note.addEventListener('input', () => {
        if (closed) return;
        session = setSessionNote(session, note.value);
        schedule();
    });
    const rpeChips = RPE_CHIPS.map((v) => h('button', {
        type: 'button', class: 'chip tz-rpe',
        onclick: () => {
            if (closed) return;
            session = setSessionRpe(session, session.sessionRpe === v ? null : v);
            schedule();
            paintRpe();
        },
    }, String(v)));
    const paintRpe = () => rpeChips.forEach((chip, i) => {
        const on = session.sessionRpe === RPE_CHIPS[i];
        chip.classList.toggle('chipon', on);
        chip.setAttribute('aria-pressed', String(on));
    });
    paintRpe();

    // --- Zakończ i Odrzuć ---
    const finishBtn = h('button', { type: 'button', class: 'btn' }, icon('check'), 'Zakończ');
    const discardBtn = h('button', { type: 'button', class: 'ghost tz-danger' }, icon('trash'), 'Odrzuć sesję');
    const setBusy = (on) => { finishBtn.disabled = on; discardBtn.disabled = on; };

    // Ostatni zapis albo usunięcie (fn) po zapisach w toku; nowe są zatrzymane (nie wskrzeszą usuniętej sesji). Hak wyjścia
    // zostaje do skutku: gdy baza nie odpowiada, a ekran znika, sesję przejmuje sejf i fn już się nie wykona.
    const closeWith = (fn) => {
        setBusy(true);
        closed = true;
        clearTimeout(timer);
        timer = null;
        closing = chain.then(() => {
            if (handedOver) throw new Error('SESJA_ODLOZONA');
            return fn();
        });
        return closing;
    };
    // Nieudana operacja przywraca zapisy.
    const reopenSaving = () => {
        closing = null;
        closed = false;
        dirty = true;
        setBusy(false);
    };

    finishBtn.addEventListener('click', async () => {
        if (closed) return;
        accrue();
        const ok = await ctx.confirm({
            title: 'Zakończyć sesję?',
            text: `Wykonane serie: ${sessionStats(session).doneSets}. Czas: ${Math.round(activeNow() / 60)} min.`,
            okLabel: 'Zakończ',
        });
        if (!ok || !root.isConnected || closed) return;
        try {
            await closeWith(() => {
                accrue();
                return ctx.vault.put(finishSession(session));
            });
        } catch (e) {
            console.error('[Strefa trenera] zakończenie sesji:', e && e.message);
            reopenSaving();
            if (!handedOver) ctx.toast(SAVE_FAILED);
            return;
        }
        leave();
        try {
            await syncClient(ctx, client.id);
        } catch (e) {
            console.error('[Strefa trenera] płatności po sesji:', e && e.message);
        }
        stop();
        if (!root.isConnected) return;
        ctx.toast('Sesja zapisana.');
        ctx.show('clients', {}, { reset: true });
        ctx.show('client', { id: client.id });
    });

    discardBtn.addEventListener('click', async () => {
        if (closed) return;
        const ok = await ctx.confirm({
            title: 'Odrzucić sesję?',
            text: 'Wpisane serie znikną. Tego nie da się cofnąć.',
            okLabel: 'Odrzuć', danger: true,
        });
        if (!ok || !root.isConnected || closed) return;
        try {
            await closeWith(() => ctx.vault.remove(session.id));
        } catch (e) {
            console.error('[Strefa trenera] odrzucenie sesji:', e && e.message);
            reopenSaving();
            if (!handedOver) ctx.toast('Nie udało się usunąć. Spróbuj jeszcze raz.');
            return;
        }
        leave();
        porzucCzasySesji([session]);
        stop();
        if (!root.isConnected) return;
        ctx.toast('Sesja odrzucona.');
        ctx.show('client', { id: client.id });
    });

    paint();
    root.append(h('div', { class: 'tz-stack' },
        head,
        loadBox,
        warmBox,
        list,
        h('div', { class: 'tz-row' }, addEx),
        h('section', { class: 'card tz-stack' },
            h('label', { class: 'tz-field' }, h('span', { class: 'sub' }, 'Notatka (samopoczucie, ból)'), note),
            h('div', { class: 'tz-field' },
                h('span', { class: 'sub', id: 'tz-sess-rpe' }, 'RPE sesji (opcjonalnie)'),
                h('div', { class: 'tz-row', role: 'group', 'aria-labelledby': 'tz-sess-rpe' }, rpeChips),
                h('p', { class: 'sub mut' }, '1 – bardzo lekko … 10 – maksymalny wysiłek'))),
        h('div', { class: 'tz-row' }, finishBtn, discardBtn)));
}

export function registerSessionScreens(register) {
    register('session-start', renderStart);
    register('session', renderSession);
}
