// Kreator treningu (etap 2): zakładka „Kreator” w Strefie trenera. Ekrany: Start, Plan, Edycja bloku, Nowy blok
// (trzy kroki), Stoper. Logika w trainerWorkout.js, stoper w trainerWorkoutRun.js, zapis w trainerWorkoutStore.js.
// Trening nie jest przypisany do klienta. Tekst zawsze przez h() (węzły tekstowe).
import { h, icon } from './dom.js';
import {
    FOCUS, EQUIPMENT, TYPE_LABELS, KINDS, SCHEMES, generateWorkout, newBlock, generateExercises, replaceExercise,
    addExercise, blockSeconds, workoutSeconds, timeline, validateWorkout, formatDuration,
} from '../trainerWorkout.js';
import { createRunner, formatClock } from '../trainerWorkoutRun.js';
import { WORKOUT_KIND, workoutRecord, defaultName, listWorkouts } from '../trainerWorkoutStore.js';

const SAVE_FAILED = 'Nie udało się zapisać. Spróbuj jeszcze raz.';
const KIND_UI = {
    cross: { sub: 'EMOM, AMRAP, na czas', icon: 'dumbbell' },
    tabata: { sub: '8 rund, 20 s i 10 s', icon: 'timer' },
    kettle: { sub: 'same ćwiczenia z kettlem', icon: 'kettlebell' },
};
const TYPE_SUB = {
    emom: 'co minutę zadanie', amrap: 'tyle rund, ile się da', tabata: '20 s pracy, 10 s przerwy',
    czas: 'schemat z limitem czasu', obwod: 'stacje i przerwy', przerwa: 'odpoczynek między blokami',
};
const HINT = {
    emom: 'EMOM: co minutę wykonujesz zadanie, a reszta minuty to odpoczynek.',
    amrap: 'AMRAP: jak najwięcej rund w stałym czasie, zwykle 5–20 minut.',
    tabata: 'Tabata: 8 rund po 20 s maksymalnego wysiłku i 10 s przerwy. Bez przerwy po ostatniej rundzie to 3:50 min. Tylko dla przygotowanych.',
    czas: 'Na czas: wykonaj schemat (np. 21-15-9) jak najszybciej. Ustaw limit czasu, np. 10 minut.',
    obwod: 'Obwód: 6–12 ćwiczeń, przerwa 30–90 s między ćwiczeniami, 2–3 minuty między obwodami.',
    przerwa: 'Przerwa: czas na wodę i przygotowanie sprzętu.',
};
const KIND_HINT = {
    cross: 'Cross: bloki EMOM, AMRAP i na czas, jeden po drugim. Tabaty tu nie ma, to osobny trening.',
    tabata: HINT.tabata,
    kettle: 'Kettlebell: obwód albo EMOM i AMRAP, tylko z ćwiczeniami z kettlem.',
};
const FOCUS_SUB = { dol: 'nogi, pośladki', gora: 'klatka, plecy, barki', core: 'brzuch, tułów', mix: 'całe ciało' };
const LIM = { min: [1, 60], every: [1, 5], work: [5, 120], rest: [0, 120], rounds: [1, 20], cap: [3, 30], laps: [1, 4], lapRest: [1, 5] };
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

// Stan kreatora żyje, dopóki trener jest w Strefie (nie zawiera danych klientów).
const S = { workout: null, name: '', savedId: null, g: { focus: 'mix', min: 20 }, edit: 0, draft: null, step: 1 };

const btn = (cls, label, onclick, ic, attrs = {}) =>
    h('button', { type: 'button', class: cls, onclick, ...attrs }, ic ? icon(ic) : null, label);

function stepper(label, value, unit, delta, onChange) {
    const b = (d, ic, word) => h('button', { type: 'button', class: 'tz-wk-sq tz-wk-round', 'aria-label': `${label}: ${word}`, onclick: () => onChange(d) }, icon(ic));
    return h('div', { class: 'tz-wk-stepper' }, b(-delta, 'minus', 'mniej'), h('b', { 'aria-live': 'polite' }, String(value), unit ? h('small', {}, unit) : null), b(delta, 'plus', 'więcej'));
}

const field = (label, control) => h('div', { class: 'tz-wk-field' }, h('span', {}, label), control);

function chips(items, isOn, onPick) {
    return h('div', { class: 'tz-row' }, Object.keys(items).map((k) =>
        h('button', { type: 'button', class: `chip${isOn(k) ? ' chipon' : ''}`, 'aria-pressed': String(isOn(k)), onclick: () => onPick(k) }, items[k])));
}

const tile = (on, ic, title, sub, onclick) =>
    h('button', { type: 'button', class: `tz-wk-tile${on ? ' on' : ''}`, 'aria-pressed': String(on), onclick }, ic ? icon(ic) : null, title, h('small', {}, sub));

function meta(b) {
    const p = b.p;
    switch (b.type) {
        case 'emom': return `${p.min} min · co ${p.every} min`;
        case 'amrap': return `${p.min} min`;
        case 'tabata': return `${p.work}/${p.rest} s × ${p.rounds} · ${p.count} ćw.`;
        case 'czas': return `${p.scheme} · limit ${p.cap} min`;
        case 'obwod': return `${p.laps}× · ${p.work}/${p.rest} s`;
        default: return `${p.min} min`;
    }
}

// Parametry bloku (czas, przerwy, rundy) z licznikami +/−. Zmiana liczby ćwiczeń w Tabacie losuje ćwiczenia od nowa.
function paramFields(b, kind, redraw) {
    const p = b.p;
    const F = (label, key, unit, step = 1) => field(label, stepper(label, p[key], unit, step, (d) => {
        p[key] = clamp(p[key] + d, LIM[key]);
        if (b.type === 'emom' && key === 'every' && p.min < p.every) p.min = p.every;
        if (b.type === 'emom' && key === 'min' && p.min < p.every) p.min = p.every;
        redraw();
    }));
    switch (b.type) {
        case 'emom': return [F('Czas', 'min', 'min'), F('Co ile', 'every', 'min')];
        case 'amrap': return [F('Czas', 'min', 'min')];
        case 'tabata': return [
            F('Praca', 'work', 's', 5), F('Przerwa', 'rest', 's', 5), F('Rundy', 'rounds', ''),
            field('Ile ćwiczeń', h('div', { class: 'tz-row' }, [2, 3, 4].map((n) =>
                h('button', { type: 'button', class: `chip${p.count === n ? ' chipon' : ''}`, 'aria-pressed': String(p.count === n), onclick: () => { p.count = n; b.ex = generateExercises(kind, b); redraw(); } }, String(n))))),
            field('Przerwa po ostatniej rundzie', h('button', { type: 'button', class: 'tz-switch tz-wk-sw', role: 'switch', 'aria-checked': String(p.lastRest), 'aria-label': 'Przerwa po ostatniej rundzie', onclick: () => { p.lastRest = !p.lastRest; redraw(); } }, h('span', { class: 'tz-switch-knob', 'aria-hidden': 'true' }))),
            h('p', { class: 'mut' }, 'Czas jednej Tabaty: ', h('b', { class: 'tz-wk-strong' }, formatDuration(blockSeconds(b)))),
        ];
        case 'czas': return [
            field('Schemat', h('div', { class: 'tz-row' }, SCHEMES.map((s) => h('button', { type: 'button', class: `chip${p.scheme === s ? ' chipon' : ''}`, 'aria-pressed': String(p.scheme === s), onclick: () => { p.scheme = s; redraw(); } }, s)))),
            F('Limit czasu', 'cap', 'min'),
        ];
        case 'obwod': return [F('Praca', 'work', 's', 5), F('Przerwa', 'rest', 's', 5), F('Obwody', 'laps', ''), F('Przerwa między obwodami', 'lapRest', 'min')];
        default: return [F('Czas', 'min', 'min')];
    }
}

function equipmentBox(b, kind, redraw) {
    if (kind === 'kettle') return h('p', { class: 'mut' }, 'Trening kettlebell: tylko ćwiczenia z kettlem.');
    const regen = () => { b.ex = generateExercises(kind, b); redraw(); };
    return [
        h('span', { class: 'sub' }, 'Sprzęt'),
        chips(EQUIPMENT, (k) => b.eq.includes(k), (k) => {
            const next = b.eq.includes(k) ? b.eq.filter((x) => x !== k) : b.eq.concat(k);
            if (next.length) { b.eq = next; regen(); }
        }),
        btn('ghost tz-wk-sm', 'Tylko kettle', () => { b.eq = ['kettle']; regen(); }),
    ];
}

function exerciseRows(b, kind, redraw) {
    const fixed = b.type === 'tabata';
    return b.ex.map((e, k) => h('div', { class: 'tz-wk-exrow' },
        h('span', { class: 'tz-wk-n' }, String(k + 1)),
        h('span', { class: 'tz-wk-nm' }, e.name),
        h('input', { class: 'in tz-wk-qty', type: 'text', value: e.d, 'aria-label': `Dawka: ${e.name}`, maxlength: 20, oninput: (ev) => { e.d = ev.target.value; } }),
        h('button', { type: 'button', class: 'tz-wk-sq', 'aria-label': `Dolosuj ćwiczenie ${k + 1}`, onclick: () => { Object.assign(b, replaceExercise(b, k, { kind })); redraw(); } }, icon('shuffle')),
        fixed ? null : h('button', { type: 'button', class: 'tz-wk-sq', 'aria-label': `Usuń ćwiczenie ${k + 1}`, onclick: () => { b.ex.splice(k, 1); redraw(); } }, icon('trash'))));
}

function exerciseCard(b, kind, redraw, title) {
    return h('section', { class: 'card tz-stack' },
        h('div', { class: 'tz-wk-between' }, title,
            btn('btn tz-wk-sm', 'Dolosuj wszystkie', () => { b.ex = generateExercises(kind, b); redraw(); }, 'shuffle')),
        ...exerciseRows(b, kind, redraw),
        b.type === 'tabata' ? null : btn('ghost', 'Dodaj ćwiczenie', () => { Object.assign(b, addExercise(b, { kind })); redraw(); }, 'plus'),
        h('p', { class: 'mut' }, 'Zmieniasz powtórzenia, a „Dolosuj” podmienia ćwiczenie na inne z wybranego nacisku.'));
}

// Rysuje ekran z funkcji build(redraw) → tablica węzłów. Puste miejsca (null, undefined, false) pomijamy:
// replaceChildren zamieniłoby je na tekst „null” na ekranie.
function mount(root, build) {
    const draw = () => root.replaceChildren(...build(draw).flat().filter((n) => n !== null && n !== undefined && n !== false));
    draw();
}

const hasWorkout = () => S.workout && Array.isArray(S.workout.blocks);

function startNewDraft(ctx) {
    const kind = S.workout.kind;
    const type = kind === 'tabata' ? 'tabata' : KINDS[kind].types[0];
    S.draft = newBlock(kind, type, 'mix');
    S.step = kind === 'tabata' ? 2 : 1;
    return ctx.show('workout-new', {});
}

// ---------- Start ----------
function renderStart(root, params, ctx) {
    let kind = S.workout ? S.workout.kind : 'cross';
    const saved = listWorkouts(ctx.vault);
    mount(root, (redraw) => {
        const generate = () => {
            S.workout = generateWorkout(kind, S.g.focus, S.g.min);
            S.name = '';
            S.savedId = null;
            return ctx.show('workout-plan', {});
        };
        return [
            h('section', { class: 'card tz-stack' },
                h('h2', { class: 'hd' }, 'Co trenujemy?'),
                h('div', { class: 'tz-wk-tiles two' },
                    // Siłowy (UBB-100) ma własną drogę: klient, dwa kroki i plan, bez bloków czasowych.
                    tile(false, 'clipboard-list', 'Siłowy', 'FBW albo split, plan klienta', () => ctx.show('workout-sila', {})),
                    Object.keys(KINDS).map((k) =>
                        tile(kind === k, KIND_UI[k].icon, KINDS[k].label, KIND_UI[k].sub, () => { kind = k; redraw(); }))),
                h('p', { class: 'tz-wk-hint' }, KIND_HINT[kind])),
            h('section', { class: 'card tz-stack' },
                h('h2', { class: 'hd' }, 'Wygeneruj trening'),
                h('p', { class: 'sub' }, 'Wybierz nacisk i czas, a aplikacja ułoży cały trening.'),
                h('span', { class: 'sub' }, 'Nacisk'),
                chips(FOCUS, (k) => S.g.focus === k, (k) => { S.g.focus = k; redraw(); }),
                field('Czas treningu', stepper('Czas treningu', S.g.min, 'min', 5, (d) => { S.g.min = clamp(S.g.min + d, [5, 60]); redraw(); })),
                btn('btn tz-wk-wide', 'Wygeneruj trening', generate, 'shuffle'),
                btn('ghost tz-wk-wide', 'Ułóż samodzielnie', () => {
                    S.workout = { kind, blocks: [] };
                    S.name = '';
                    S.savedId = null;
                    return startNewDraft(ctx);
                })),
            btn('ghost tz-wk-wide', 'Katalog mobility', () => ctx.show('workout-mobility', {}), 'activity'),
            saved.length ? h('section', { class: 'card tz-stack' },
                h('h2', { class: 'hd' }, 'Zapisane treningi'),
                h('div', { class: 'tz-wk-saved' }, saved.map((rec) => h('div', { class: 'tz-wk-saved-row' },
                    h('button', { type: 'button', class: 'tz-wk-saved-open', onclick: () => {
                        S.workout = JSON.parse(JSON.stringify(rec.workout));
                        S.name = rec.name;
                        S.savedId = rec.id;
                        return ctx.show('workout-plan', {});
                    } },
                    h('span', { class: 'tz-wk-saved-name' }, rec.name),
                    h('span', { class: 'mut' }, `${KINDS[rec.workout.kind].label} · ${formatDuration(workoutSeconds(rec.workout))}`)),
                    h('button', { type: 'button', class: 'tz-wk-sq', 'aria-label': `Usuń trening ${rec.name}`, onclick: async () => {
                        if (!(await ctx.confirm({ title: 'Usunąć trening?', text: rec.name, okLabel: 'Usuń', danger: true }))) return;
                        try { await ctx.vault.remove(rec.id); } catch (e) { ctx.toast(SAVE_FAILED); return; }
                        if (S.savedId === rec.id) S.savedId = null;
                        ctx.show('workout', {}, { reset: true });
                    } }, icon('trash'))))))
                : null,
        ];
    });
}

// ---------- Plan ----------
function renderPlan(root, params, ctx) {
    if (!hasWorkout()) { ctx.show('workout', {}, { reset: true }); return; }
    mount(root, (redraw) => {
        const w = S.workout;
        const check = validateWorkout(w);
        const isTabata = w.kind === 'tabata';
        const sheet = h('div', { class: 'tz-wk-sheet' },
            w.blocks.map((b, k) => h('div', { class: `tz-wk-blk${b.type === 'przerwa' ? ' rest' : ''}` },
                h('button', { type: 'button', class: 'tz-wk-bh', 'aria-label': `Edytuj blok ${k + 1}`, onclick: () => { S.edit = k; return ctx.show('workout-edit', {}); } },
                    h('span', { class: `tz-wk-badge${b.type === 'przerwa' ? ' o' : ''}` }, TYPE_LABELS[b.type]),
                    h('span', { class: 'tz-wk-bmain' }, h('span', { class: 'tz-wk-bt' }, b.type === 'przerwa' ? 'Przerwa' : FOCUS[b.focus]), ' ', h('span', { class: 'tz-wk-bm' }, meta(b))),
                    h('span', { class: 'mut' }, formatDuration(blockSeconds(b)))),
                b.ex.length ? h('ol', {}, b.ex.map((e, j) => h('li', {}, h('i', {}, String(j + 1)), e.name, h('em', {}, e.d)))) : null)),
            h('div', { class: 'tz-wk-total' }, h('span', {}, 'Razem'), h('b', {}, w.blocks.length ? formatDuration(workoutSeconds(w)) : '0 min')));
        const nameInput = h('input', { class: 'in', type: 'text', maxlength: 80, value: S.name, placeholder: defaultName(w), 'aria-label': 'Nazwa treningu', oninput: (e) => { S.name = e.target.value; } });
        return [
            h('section', { class: 'card tz-stack' },
                h('h2', { class: 'hd' }, `Trening: ${KINDS[w.kind].label}`),
                w.blocks.length ? sheet : h('p', { class: 'sub' }, 'Trening nie ma jeszcze bloków.'),
                check.ok ? null : h('p', { class: 'tz-error', role: 'alert' }, check.errors[0]),
                check.ok && check.warnings.length ? h('p', { class: 'mut' }, check.warnings[0]) : null,
                btn('ghost tz-wk-wide', isTabata ? 'Dodaj Tabatę' : 'Dodaj blok', () => startNewDraft(ctx), 'plus'),
                btn('ghost tz-wk-wide', 'Wygeneruj od nowa', () => { S.workout = generateWorkout(w.kind, S.g.focus, S.g.min); S.savedId = null; redraw(); }, 'shuffle')),
            btn('btn tz-wk-wide', 'Start z odliczaniem', () => ctx.show('workout-run', {}), 'play', { disabled: !check.ok }),
            h('section', { class: 'card tz-stack' },
                h('label', { class: 'tz-field' }, h('span', { class: 'sub' }, 'Nazwa treningu'), nameInput),
                btn('ghost tz-wk-wide', S.savedId ? 'Zapisz zmiany' : 'Zapisz trening', async (ev) => {
                    // Przycisk zapamiętany przed `await`: po nim `ev.currentTarget` jest już null.
                    const saveBtn = ev.currentTarget;
                    saveBtn.disabled = true;
                    try {
                        const rec = await ctx.vault.put(workoutRecord(w, S.name, S.savedId));
                        S.savedId = rec.id;
                        S.name = rec.name;
                        nameInput.value = rec.name;
                        ctx.toast('Trening zapisany.');
                    } catch (e) {
                        ctx.toast(SAVE_FAILED);
                    }
                    saveBtn.disabled = !check.ok;
                }, 'check', { disabled: !check.ok })),
        ];
    });
}

// ---------- Edycja bloku ----------
function renderEdit(root, params, ctx) {
    const w = S.workout;
    const b = hasWorkout() ? w.blocks[S.edit] : null;
    if (!b) { ctx.show('workout-plan', {}, {}); return; }
    mount(root, (redraw) => {
        const kind = w.kind;
        const setType = (t) => { Object.assign(b, newBlock(kind, t, b.focus, { eq: b.eq })); redraw(); };
        const typeObj = Object.fromEntries(KINDS[kind].types.map((t) => [t, TYPE_LABELS[t]]));
        return [
            h('section', { class: 'card tz-stack' }, h('h2', { class: 'hd' }, `Blok ${S.edit + 1} z ${w.blocks.length}`),
                h('span', { class: 'sub' }, 'Rodzaj'), chips(typeObj, (t) => b.type === t, setType),
                h('p', { class: 'tz-wk-hint' }, HINT[b.type])),
            b.type === 'przerwa' ? null : h('section', { class: 'card tz-stack' }, h('span', { class: 'sub' }, 'Nacisk'),
                chips(FOCUS, (k) => b.focus === k, (k) => { b.focus = k; b.ex = generateExercises(kind, b); redraw(); }),
                equipmentBox(b, kind, redraw)),
            h('section', { class: 'card tz-stack' }, h('span', { class: 'sub' }, 'Czas'), ...paramFields(b, kind, redraw)),
            b.type === 'przerwa' ? null : exerciseCard(b, kind, redraw, h('h3', { class: 'hd tz-wk-h3' }, 'Ćwiczenia')),
            h('div', { class: 'tz-row tz-wk-actions' },
                btn('ghost', 'Usuń blok', () => { w.blocks.splice(S.edit, 1); return ctx.show('workout-plan', {}); }, 'trash'),
                btn('btn', 'Gotowe', () => ctx.show('workout-plan', {}), 'check')),
        ];
    });
}

// ---------- Nowy blok (trzy kroki; Tabata pomija pierwszy) ----------
function renderNew(root, params, ctx) {
    if (!hasWorkout() || !S.draft) { ctx.show('workout', {}, { reset: true }); return; }
    const w = S.workout;
    const kind = w.kind;
    const isTabata = kind === 'tabata';
    mount(root, (redraw) => {
        const b = S.draft;
        const dots = h('div', { class: 'tz-wk-dots', 'aria-hidden': 'true' }, [1, 2, 3].map((n) => h('i', { class: S.step >= n ? 'on' : '' })));
        const go = (n) => { S.step = n; redraw(); };
        if (S.step === 1) {
            return [dots, h('section', { class: 'card tz-stack' },
                h('h2', { class: 'hd' }, 'Jaki to blok?'), h('p', { class: 'sub' }, 'Wybierz, jak ma płynąć czas.'),
                h('div', { class: 'tz-wk-tiles' }, KINDS[kind].types.map((t) =>
                    tile(b.type === t, t === 'przerwa' ? 'pause' : 'timer', TYPE_LABELS[t], TYPE_SUB[t], () => { S.draft = newBlock(kind, t, b.focus, { eq: b.eq }); redraw(); }))),
                h('p', { class: 'tz-wk-hint' }, HINT[b.type])),
            btn('btn tz-wk-wide', 'Dalej', () => go(2))];
        }
        if (S.step === 2) {
            return [dots,
                b.type === 'przerwa' ? null : h('section', { class: 'card tz-stack' }, h('h2', { class: 'hd' }, 'Co ćwiczymy?'),
                    h('div', { class: 'tz-wk-tiles two' }, Object.keys(FOCUS).map((k) =>
                        tile(b.focus === k, null, FOCUS[k], FOCUS_SUB[k], () => { b.focus = k; b.ex = generateExercises(kind, b); redraw(); }))),
                    equipmentBox(b, kind, redraw)),
                h('section', { class: 'card tz-stack' }, h('h2', { class: 'hd' }, 'Ile czasu?'), ...paramFields(b, kind, redraw)),
                h('div', { class: 'tz-row tz-wk-actions' },
                    btn('ghost', 'Wstecz', () => (isTabata ? ctx.show('workout-plan', {}) : go(1))),
                    btn('btn', 'Dalej', () => { if (b.type !== 'przerwa' && !b.ex.length) b.ex = generateExercises(kind, b); go(3); }))];
        }
        const single = validateWorkout({ kind, blocks: [b] });
        return [dots,
            b.type === 'przerwa'
                ? h('section', { class: 'card tz-stack' }, h('h2', { class: 'hd' }, 'Przerwa'), h('p', { class: 'mut' }, `${meta(b)} · ${formatDuration(blockSeconds(b))}`))
                : exerciseCard(b, kind, redraw, h('div', {}, h('h2', { class: 'hd' }, `${TYPE_LABELS[b.type]} · ${FOCUS[b.focus]}`), h('p', { class: 'mut' }, `${meta(b)} · ${formatDuration(blockSeconds(b))}`))),
            single.ok ? null : h('p', { class: 'tz-error', role: 'alert' }, single.errors[0].replace(/^Blok 1: /, '')),
            h('div', { class: 'tz-row tz-wk-actions' },
                btn('ghost', 'Wstecz', () => go(2)),
                btn('btn', isTabata ? 'Dodaj Tabatę' : 'Dodaj do treningu', () => {
                    w.blocks.push(JSON.parse(JSON.stringify(b)));
                    S.draft = null;
                    return ctx.show('workout-plan', {});
                }, 'plus', { disabled: !single.ok }))];
    });
}

// ---------- Stoper ----------
let audioCtx = null;
function beep(freq, ms, vol = 0.3) {
    // Pod automatem testowym (Playwright) dźwięk milczy, żeby testy nie piszczały przez głośniki.
    if (navigator.webdriver === true) return;
    try {
        audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.frequency.value = freq;
        g.gain.value = vol;
        o.connect(g);
        g.connect(audioCtx.destination);
        o.start();
        o.stop(audioCtx.currentTime + ms / 1000);
    } catch (e) { /* bez dźwięku, stoper działa dalej */ }
}

function renderRun(root, params, ctx) {
    if (!hasWorkout() || !validateWorkout(S.workout).ok) { ctx.show('workout', {}, { reset: true }); return; }
    const runner = createRunner(timeline(S.workout));
    runner.start();
    // Wejście na stoper to dotknięcie „Start z odliczaniem”: tu odblokowujemy dźwięk (iOS Safari wymaga gestu).
    beep(1, 1, 0);
    const opt = { snd: true, vib: true, awake: true };
    let wake = null;
    let lastIndex = 0;
    let lastLeft = null;
    let ended = false;
    let timer = null;

    const cue = (kind) => {
        if (opt.snd) {
            if (kind === 'praca') { beep(880, 180); setTimeout(() => beep(1175, 220), 220); }
            else if (kind === 'przerwa') beep(440, 400);
            else if (kind === 'tick') beep(660, 90, 0.2);
            else { beep(880, 200); setTimeout(() => beep(880, 200), 300); setTimeout(() => beep(1320, 500), 600); }
        }
        if (opt.vib && navigator.vibrate && kind !== 'tick') { try { navigator.vibrate(kind === 'end' ? [200, 100, 200, 100, 400] : [250]); } catch (e) { /* brak wibracji */ } }
    };
    const acquire = async () => {
        if (!opt.awake || wake || ended || !navigator.wakeLock) return;
        try {
            wake = await navigator.wakeLock.request('screen');
            wake.addEventListener('release', () => { wake = null; });
        } catch (e) { wake = null; }
    };
    const release = () => { if (wake) { wake.release().catch(() => {}); wake = null; } };

    const els = {
        info: h('span', { class: 'mut', id: 'tz-wk-info' }),
        phase: h('span', { class: 'tz-wk-phase', id: 'tz-wk-phase' }),
        time: h('div', { class: 'tz-wk-time', id: 'tz-wk-time', role: 'timer' }),
        name: h('div', { class: 'tz-wk-run-name', id: 'tz-wk-name' }),
        next: h('div', { class: 'sub', id: 'tz-wk-next' }),
        bar: h('i', {}),
    };
    const pauseBtn = h('button', { type: 'button', class: 'btn tz-wk-grow' });
    const skipBtn = btn('ghost tz-wk-grow', 'Pomiń', () => { runner.skip(); paint(); }, 'skip');
    const closeBtn = h('button', { type: 'button', class: 'tz-icbtn', 'aria-label': 'Zakończ', title: 'Zakończ', onclick: async () => {
        if (!ended && !(await ctx.confirm({ title: 'Zakończyć trening?', okLabel: 'Zakończ' }))) return;
        cleanup();
        ctx.show('workout-plan', {});
    } }, icon('x'));

    function paint() {
        const p = runner.position();
        if (!p.segment) return;
        if (p.index !== lastIndex && !p.done) { cue(p.segment.phase); lastLeft = null; }
        lastIndex = p.index;
        if (p.done && !ended) { ended = true; cue('end'); release(); clearInterval(timer); }
        if (!p.done && !p.paused && p.left <= 3 && p.left > 0 && p.left !== lastLeft) cue('tick');
        lastLeft = p.left;
        const seg = p.segment;
        els.info.textContent = p.done ? 'Koniec' : seg.info;
        els.phase.textContent = p.done ? 'koniec' : seg.phase;
        els.phase.className = `tz-wk-phase${!p.done && seg.phase === 'praca' ? '' : ' rest'}`;
        els.time.textContent = formatClock(p.left);
        els.name.textContent = p.done ? 'Trening zakończony' : seg.name;
        els.next.textContent = p.done ? `Razem ${formatDuration(p.total / 1000)}` : (p.next ? `Następne: ${p.next.name}` : 'To ostatni odcinek');
        els.bar.style.width = `${Math.min(100, (p.elapsed / p.total) * 100)}%`;
        pauseBtn.replaceChildren(icon(p.paused ? 'play' : 'pause'), p.done ? 'Plan' : (p.paused ? 'Wznów' : 'Pauza'));
        skipBtn.disabled = p.done;
        root.dataset.state = p.done ? 'done' : (p.paused ? 'paused' : 'running');
    }
    function cleanup() {
        clearInterval(timer);
        release();
    }
    pauseBtn.addEventListener('click', () => {
        if (ended) { cleanup(); ctx.show('workout-plan', {}); return; }
        runner.toggle();
        beep(1, 1, 0); // odblokowuje dźwięk po geście użytkownika
        paint();
    });

    const toggles = [['snd', 'Dźwięk przy zmianie'], ['vib', 'Wibracja'], ['awake', 'Ekran nie gaśnie']].map(([key, label]) =>
        h('div', { class: 'tz-wk-tg' }, h('span', {}, label),
            h('button', { type: 'button', class: 'tz-switch tz-wk-sw', role: 'switch', 'aria-checked': 'true', 'aria-label': label, onclick: (e) => {
                opt[key] = !opt[key];
                e.currentTarget.setAttribute('aria-checked', String(opt[key]));
                if (key === 'awake') { if (opt.awake) acquire(); else release(); }
            } }, h('span', { class: 'tz-switch-knob', 'aria-hidden': 'true' }))));

    root.replaceChildren(
        h('div', { class: 'tz-wk-run' },
            h('div', { class: 'tz-wk-between' }, els.info, closeBtn),
            els.phase, els.time, els.name, els.next,
            h('div', { class: 'tz-wk-prog' }, els.bar),
            h('div', { class: 'tz-row tz-wk-actions' }, skipBtn, pauseBtn),
            h('div', { class: 'card tz-wk-toggles' }, toggles)));

    paint();
    acquire();
    timer = setInterval(() => { if (!root.isConnected) cleanup(); else paint(); }, 250);
    const signal = ctx.viewSignal(root);
    if (signal) {
        signal.addEventListener('abort', cleanup);
        // Po powrocie na ekran (odblokowanie telefonu) czas wynika z zegara, więc odczyt od razu jest właściwy.
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { paint(); acquire(); } }, { signal });
    }
}

export function registerWorkoutScreens(register) {
    register('workout', renderStart);
    register('workout-plan', renderPlan);
    register('workout-edit', renderEdit);
    register('workout-new', renderNew);
    register('workout-run', renderRun);
}

export { WORKOUT_KIND };
