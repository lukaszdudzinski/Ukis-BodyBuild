// Kreator treningu siłowego (UBB-100): trasy workout-sila { clientId?, form?, step? }, workout-sila-plan { clientId, form, proposal }
// i workout-mobility (katalog mobility). Logika w trainerStrength.js i trainerMobility.js.
// Stan z danymi klienta żyje tylko w parametrach trasy: zmiana zakładki i blokada Strefy go usuwają. Tekst zawsze przez h().
import { h, icon } from './dom.js';
import { pickExercise } from './exercisePicker.js';
import { activatePlan, plansReplacedBy, formatDateWords } from './planScreens.js';
import { GOALS, goalLabel, initials, searchClients, sortClients, plural } from '../trainerModel.js';
import { healthSummary } from '../trainerQuestionnaire.js';
import { DAYS, SESSION_MINUTES, formatRest, newPlan, validatePlan } from '../trainerPlan.js';
import {
    LEVELS, EQUIPMENT, PRIORITIES, START_LABELS, TIME_SLACK, FINISHERS, WEEK_CHOICES, TIMES, MAX_PRIORITIES, GOAL_NOTE_MAX, PHASE_LABEL,
    initialForm, buildProposal, restartWorkout, replaceItem, removeItem, addItem, setMobility, swapOptions, startOptions, lowHints,
    splitVariants, recommendedSplit, goalSummary, weeklySets, workoutMinutes, mobilitySets, phases, dose, itemNote, toPlan,
} from '../trainerStrength.js';
import { MOBILITY, MOBILITY_SETS, sortMobility } from '../trainerMobility.js';

const SAVE_FAILED = 'Nie udało się zapisać. Spróbuj jeszcze raz.';
const LETTERS = 'ABCDEFG';
// Niedokończona praca (id klienta → wybory i ćwiczenia), żeby telefon albo autoblokada w trakcie nie kasowały planu.
// Tylko w pamięci i bez tekstów klienta (cel własnymi słowami, treść wywiadu): te po odblokowaniu wracają z sejfu.
const unfinished = new Map();
function remember(clientId, { form, proposal = null, edited = [], built = null, step = 1 }) {
    const { goalNote, disliked, ...choices } = form;
    unfinished.set(clientId, structuredClone({ form: choices, proposal, edited, built, step }));
}
// Ustawienia, od których zależą ćwiczenia. Dni, liczba tygodni i notatka nie zmieniają propozycji, więc jej nie unieważniają.
const formKey = (f) => JSON.stringify([f.times, f.extra, f.split, f.variant, f.level, f.minutes, f.equipment, f.goal, f.priorities, f.finishers, f.skip]);
const LOSE_TEXT = { title: 'Ułożyć od nowa?', text: 'Twoje zmiany ćwiczeń i mobility znikną.', okLabel: 'Ułóż od nowa' };
const fullName = (c) => `${c.firstName || ''} ${c.lastName || ''}`.trim();

// Ostatni zakończony wywiad, a gdy go nie ma, szkic (jak ramka zdrowotna w karcie klienta).
function latestInterview(ctx, clientId) {
    const all = ctx.vault.list('interview', clientId).slice().sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    return all.find((r) => r.status !== 'szkic') || all[0] || null;
}

const btn = (cls, label, onclick, ic, attrs = {}) => h('button', { type: 'button', class: cls, onclick, ...attrs }, ic ? icon(ic) : null, label);
const chip = (on, label, onclick, attrs = {}) => h('button', { type: 'button', class: `chip${on ? ' chipon' : ''}`, 'aria-pressed': String(on), onclick, ...attrs }, label);
const chipRow = (label, items) => h('div', { class: 'tz-row', role: 'group', 'aria-label': label }, items);
const fromTag = (on) => (on ? h('span', { class: 'mut' }, 'z wywiadu') : null);
const title = (text, tag) => h('div', { class: 'tz-between' }, h('h3', { class: 'hd tz-set-hd' }, text), tag);

// Rysuje ekran od nowa po każdej zmianie; fokus wraca na ten sam element (data-fk).
function mount(root, build) {
    const draw = (focusKey = null) => {
        const key = focusKey || (root.contains(document.activeElement) ? document.activeElement.dataset.fk : null);
        root.replaceChildren(h('div', { class: 'tz-stack' }, build(draw)));
        if (key) [...root.querySelectorAll('[data-fk]')].find((e) => e.dataset.fk === key)?.focus({ preventScroll: true });
    };
    draw();
}

function healthCard(ctx, clientId, hint) {
    const health = healthSummary(latestInterview(ctx, clientId));
    return health.flagged ? h('section', { class: 'card tz-health', role: 'note' },
        h('h3', { class: 'hi tz-health-title' }, icon('alert'), 'Uwaga zdrowotna'),
        h('p', { class: 'tz-note' }, health.text),
        h('p', { class: 'mut' }, hint)) : null;
}

// ---------- Dla kogo ----------

function renderClientPick(root, ctx) {
    const clients = sortClients(ctx.vault.list('client').filter((c) => !c.archived));
    const search = h('input', { class: 'in', type: 'search', 'aria-label': 'Szukaj klienta', placeholder: 'Szukaj klienta', autocomplete: 'off' });
    const list = h('div', { class: 'tz-list' });
    const paint = () => {
        const found = searchClients(clients, search.value);
        list.replaceChildren(...(found.length ? found.map((c) => {
            const iv = latestInterview(ctx, c.id);
            return h('button', { type: 'button', class: 'tz-client', onclick: () => ctx.show('workout-sila', { clientId: c.id }) },
                h('span', { class: 'tz-avatar', 'aria-hidden': 'true' }, initials(c)),
                h('span', { class: 'tz-client-main' },
                    h('span', { class: 'tz-client-name' }, fullName(c)),
                    h('span', { class: 'mut' }, iv ? [iv.goal ? goalLabel(iv.goal) : null, iv.status === 'szkic' ? 'wywiad niedokończony' : 'jest wywiad'].filter(Boolean).join(' · ') : 'bez wywiadu, wybierzesz sam')));
        }) : [h('p', { class: 'sub tz-empty' }, clients.length ? 'Nie ma takiego klienta.' : 'Najpierw dodaj klienta w zakładce Klienci.')]));
    };
    search.addEventListener('input', paint);
    paint();
    root.append(h('div', { class: 'tz-stack' }, h('section', { class: 'card tz-stack' },
        h('h2', { class: 'hd' }, 'Trening siłowy: dla kogo?'),
        h('p', { class: 'sub' }, 'Kreator przeczyta wywiad i ułoży plan. Wszystko możesz zmienić.'),
        clients.length > 6 ? search : null, list)));
}

// ---------- Dwa kroki ----------

function renderForm(root, params, ctx) {
    const client = params.clientId ? ctx.vault.get(params.clientId) : null;
    if (!client) { renderClientPick(root, ctx); return; }
    const settings = ctx.vault.list('trainer_settings')[0] || null;
    const fresh = initialForm({ client, interview: latestInterview(ctx, client.id), settings });
    const saved = unfinished.get(client.id);
    if (saved && !params.form) Object.assign(params, structuredClone(saved), { form: { ...fresh, ...structuredClone(saved.form) }, back: true });
    // „Wstecz” z propozycji: formularz ze stosu nie zna ręcznych zmian zrobionych później, więc bierze je z pamięci.
    else if (saved) Object.assign(params, structuredClone({ proposal: saved.proposal, edited: saved.edited, built: saved.built }));
    params.form ??= fresh;
    params.step ??= 1;
    params.edited ??= [];
    const f = params.form;

    mount(root, (redraw) => {
        const keep = () => remember(client.id, params);
        const set = (patch) => { Object.assign(f, patch); keep(); redraw(); };
        const head = h('section', { class: 'card tz-stack' },
            h('div', { class: 'tz-wk-dots', 'aria-hidden': 'true' }, [1, 2, 3].map((n) => h('i', { class: params.step >= n ? 'on' : '' }))),
            h('h2', { class: 'hd', tabindex: '-1', dataset: { fk: 'naglowek' } }, params.step === 1 ? 'Ile razy i jaki podział?' : 'Cel i priorytety'),
            h('p', { class: 'sub' }, `${fullName(client)} · krok ${params.step} z 3`),
            params.back ? h('p', { class: 'mut' }, 'Wróciły Twoje ostatnie wybory dla tego klienta.') : null,
            params.proposal && params.built !== formKey(f) ? h('p', { class: 'mut' }, 'Ustawienia są inne niż w ułożonym planie. „Ułóż plan” ułoży go od nowa.') : null,
            params.back || params.proposal ? h('div', { class: 'tz-row' },
                params.proposal && params.built === formKey(f) ? btn('ghost tz-small', 'Wróć do propozycji', () => ctx.show('workout-sila-plan', { clientId: client.id, form: f, proposal: params.proposal, edited: params.edited })) : null,
                btn('ghost tz-small', 'Zacznij od nowa', () => { unfinished.delete(client.id); ctx.show('workout-sila', { clientId: client.id }); })) : null);
        const go = (step) => { params.step = step; redraw('naglowek'); root.closest('.tz-main')?.scrollTo?.(0, 0); };

        if (params.step === 1) {
            const setTimes = (times) => set({
                from: { ...f.from, times: false }, times, days: f.days.slice(0, times), variant: 0,
                split: f.splitOwn && splitVariants(times).length ? f.split : recommendedSplit(f.level, times),
            });
            const toggleDay = (id) => {
                const on = f.days.includes(id);
                if (!on && f.days.length >= f.times) { ctx.toast(`Wybrane są już ${f.times} dni. Najpierw odznacz jeden.`); return; }
                set({ days: on ? f.days.filter((d) => d !== id) : [...f.days, id], from: { ...f.from, days: false } });
            };
            const variants = splitVariants(f.times);
            const best = recommendedSplit(f.level, f.times);
            const splitTile = (id, name, sub, disabled = false) => h('button', {
                type: 'button', class: `tz-wk-tile${f.split === id ? ' on' : ''}`, 'aria-pressed': String(f.split === id), disabled, dataset: { fk: `split-${id}` },
                onclick: () => set({ split: id, splitOwn: true }),
            }, best === id ? `${name} (polecane)` : name, h('small', {}, sub));
            return [head,
                healthCard(ctx, client.id, 'Kreator nie omija ćwiczeń przy urazach. Zamienisz je w propozycji.'),
                h('section', { class: 'card tz-stack' },
                    title('Ile razy w tygodniu?', fromTag(f.from.times)),
                    f.from.wish ? h('p', { class: 'mut' }, `W wywiadzie: ${f.from.wish} w tygodniu. Kreator układa od 2 do 5 treningów.`) : null,
                    chipRow('Ile razy w tygodniu', TIMES.map((n) => chip(f.times === n, String(n), () => setTimes(n), { dataset: { fk: `times-${n}` } }))),
                    h('span', { class: 'sub' }, 'W które dni?', f.from.days ? h('span', { class: 'mut' }, ' z wywiadu') : null),
                    chipRow('Dni tygodnia', DAYS.map((d) => chip(f.days.includes(d.id), d.label, () => toggleDay(d.id), { dataset: { fk: `day-${d.id}` } }))),
                    h('label', { class: 'tz-check' },
                        h('input', { type: 'checkbox', checked: f.extra, dataset: { fk: 'extra' }, onchange: (e) => set({ extra: e.target.checked }) }),
                        h('span', { class: 'tz-stack tz-tight' }, h('span', {}, 'Dodatkowy trening'), h('span', { class: 'mut' }, 'Lżejszy, bez stałego dnia, gdy klient ma czas')))),
                h('section', { class: 'card tz-stack' },
                    title('FBW czy split?'),
                    h('div', { class: 'tz-wk-tiles two' },
                        splitTile('fbw', 'FBW', 'całe ciało na każdym treningu'),
                        splitTile('split', 'Split', variants.length ? 'podział na części ciała' : 'od 3 treningów w tygodniu', !variants.length)),
                    f.split === 'split' && variants.length ? h('div', { class: 'tz-stack tz-tight', role: 'radiogroup', 'aria-label': 'Układ splitu' },
                        variants.map((v, i) => h('label', { class: 'tz-check' },
                            h('input', { type: 'radio', name: 'tz-sila-split', checked: f.variant === i, dataset: { fk: `var-${i}` }, onchange: () => set({ variant: i }) }), h('span', {}, v.label)))) : null),
                h('section', { class: 'card tz-stack' },
                    title('Poziom', fromTag(f.from.level)),
                    chipRow('Poziom', Object.entries(LEVELS).map(([n, label]) => chip(f.level === Number(n), label, () => set({
                        level: Number(n), from: { ...f.from, level: false }, split: f.splitOwn ? f.split : recommendedSplit(Number(n), f.times),
                    }), { dataset: { fk: `lvl-${n}` } }))),
                    h('span', { class: 'sub' }, 'Czas treningu z rozgrzewką'),
                    chipRow('Czas treningu', SESSION_MINUTES.map((n) => chip(f.minutes === n, `${n} min`, () => set({ minutes: n }), { dataset: { fk: `min-${n}` } }))),
                    h('span', { class: 'sub' }, 'Sprzęt'),
                    chipRow('Sprzęt', Object.entries(EQUIPMENT).map(([id, label]) => chip(f.equipment === id, label, () => set({ equipment: id }), { dataset: { fk: `eq-${id}` } })))),
                btn('btn tz-wk-wide', 'Dalej', () => go(2))];
        }

        const sum = goalSummary(f.goal, f.level);
        const togglePriority = (id) => {
            if (f.priorities.includes(id)) set({ priorities: f.priorities.filter((p) => p !== id) });
            else if (f.priorities.length >= MAX_PRIORITIES) ctx.toast('Najwyżej trzy priorytety. Najpierw odznacz jeden.');
            else set({ priorities: [...f.priorities, id] });
        };
        const note = h('textarea', { class: 'in', rows: 3, maxlength: GOAL_NOTE_MAX, 'aria-label': 'Cel własnymi słowami', value: f.goalNote });
        note.addEventListener('input', () => { f.goalNote = note.value; });
        return [head,
            h('section', { class: 'card tz-stack' },
                title('Cel własnymi słowami', fromTag(f.from.goalNote)),
                note,
                h('p', { class: 'mut' }, 'To notatka dla Ciebie. Zobaczysz ją w planie, a klient jej nie dostanie. Plan układa się z przycisków niżej.')),
            h('section', { class: 'card tz-stack' },
                title('Cel główny', fromTag(f.from.goal)),
                chipRow('Cel główny', GOALS.map((g) => chip(f.goal === g.id, g.label, () => set({ goal: g.id, from: { ...f.from, goal: false } }), { dataset: { fk: `goal-${g.id}` } }))),
                h('p', { class: 'tz-wk-hint' }, `${sum.reps} powtórzeń, ${sum.sets} serie, przerwa ${formatRest(sum.rest)}, zapas ${plural(sum.rir, 'powtórzenie', 'powtórzenia', 'powtórzeń')}. W tygodniu ${sum.week} serii na partię.`)),
            h('section', { class: 'card tz-stack' },
                title('Priorytety, po kolei'),
                h('p', { class: 'sub' }, 'Najwyżej trzy. Od nich zaczynają się kolejne treningi.'),
                chipRow('Priorytety', Object.entries(PRIORITIES).map(([id, label]) => {
                    const n = f.priorities.indexOf(id);
                    return chip(n >= 0, n >= 0 ? `${n + 1}. ${label}` : label, () => togglePriority(id), { dataset: { fk: `prio-${id}` } });
                }))),
            h('section', { class: 'card tz-stack' },
                title('Na ile tygodni?'),
                chipRow('Liczba tygodni', WEEK_CHOICES.map((n) => chip(f.weeks === n, `${n} tyg.`, () => set({ weeks: n }), { dataset: { fk: `wk-${n}` } }))),
                h('p', { class: 'mut' }, phaseText(f))),
            h('details', { class: 'card tz-sila-more', open: !!params.more, ontoggle: (e) => { params.more = e.target.open; } },
                h('summary', {}, 'Więcej opcji', f.skip.length ? h('span', { class: 'mut' }, ` · pominę: ${f.skip.length}`) : null),
                h('div', { class: 'tz-stack' },
                    h('span', { class: 'sub' }, 'Na końcu treningu'),
                    chipRow('Na końcu treningu', Object.entries(FINISHERS).map(([id, label]) => chip(f.finishers.includes(id), label,
                        () => set({ finishers: f.finishers.includes(id) ? f.finishers.filter((x) => x !== id) : [...f.finishers, id] }), { dataset: { fk: `fin-${id}` } }))),
                    h('span', { class: 'sub' }, 'Ćwiczenia do pominięcia'),
                    f.disliked ? h('p', { class: 'mut' }, `Wywiad: ${f.disliked}`) : null,
                    f.skip.length ? h('div', { class: 'tz-row' }, f.skip.map((n) => h('button', {
                        type: 'button', class: 'chip', 'aria-label': `Nie pomijaj: ${n}`, onclick: () => set({ skip: f.skip.filter((x) => x !== n) }),
                    }, n, icon('x')))) : null,
                    btn('ghost tz-wk-sm', 'Pomiń ćwiczenie', async () => {
                        const picked = await pickExercise(ctx, { title: 'Którego ćwiczenia nie dawać?' });
                        if (picked && root.isConnected && !f.skip.includes(picked.name)) set({ skip: [...f.skip, picked.name] });
                    }, 'plus'))),
            h('div', { class: 'tz-row tz-wk-actions' },
                btn('ghost', 'Wstecz', () => go(1)),
                btn('btn', 'Ułóż plan', async () => {
                    if (params.edited.length && !(await ctx.confirm(LOSE_TEXT))) return;
                    if (root.isConnected) ctx.show('workout-sila-plan', { clientId: client.id, form: f, proposal: buildProposal(f) });
                }))];
    });
}

// „Tydz. 1–3 wprowadzenie, 4–6 cel główny, 7 lżej”.
function phaseText(f) {
    const list = phases(f.weeks, f.level);
    return `Tydz. ${list.map((p, i) => {
        const end = (list[i + 1] ? list[i + 1].from : f.weeks);
        return `${p.from + 1 === end ? end : `${p.from + 1}–${end}`} ${PHASE_LABEL[p.kind]}`;
    }).join(', ')}.`;
}

// ---------- Mobility ----------

function mobilityItem(id, { checked = null, onToggle = null } = {}) {
    const m = MOBILITY[id];
    return h('div', { class: 'tz-mob' },
        onToggle ? h('input', { type: 'checkbox', checked, 'aria-label': m.name, dataset: { fk: `mob-${id}` }, onchange: (e) => onToggle(e.target.checked) }) : null,
        h('details', {}, h('summary', {}, h('span', {}, m.name), h('span', { class: 'mut' }, m.dose)), h('p', { class: 'sub' }, m.how)));
}

function mobilitySegments(setId, item) {
    return MOBILITY_SETS[setId].segments.map((s, i) => h('div', { class: 'tz-stack tz-tight' },
        h('h4', { class: 'tz-mob-joint' }, `${i + 1}. ${s.joint}`, h('span', { class: 'mut' }, ` ${s.why}`)),
        s.ids.map(item)));
}

function renderMobility(root, params, ctx) {
    params.set ??= 'przysiad';
    mount(root, (redraw) => [
        h('section', { class: 'card tz-stack' },
            h('h2', { class: 'hd' }, 'Katalog mobility'),
            h('p', { class: 'sub' }, 'Staw po stawie, od dołu do góry. Dotknij ćwiczenia, żeby zobaczyć, jak je wykonać.'),
            chipRow('Ruch', Object.entries(MOBILITY_SETS).map(([id, s]) => chip(params.set === id, s.label, () => { params.set = id; redraw(); }, { dataset: { fk: `set-${id}` } })))),
        h('section', { class: 'card tz-stack' }, mobilitySegments(params.set, (id) => mobilityItem(id)))]);
}

// ---------- Propozycja ----------

function renderProposal(root, params, ctx) {
    const client = params.clientId ? ctx.vault.get(params.clientId) : null;
    if (!client || !params.form || !params.proposal) { ctx.show('workout', {}, { reset: true }); return; }
    const f = params.form;
    params.open ??= [0];
    params.swap ??= null; // „trening-ćwiczenie” z otwartą listą zamienników
    params.mob ??= null; // trening z otwartym wyborem mobility
    params.edited ??= []; // treningi zmienione ręcznie: przed ułożeniem ich od nowa pytamy
    params.built = formKey(f);
    // Stałe id przed pierwszym zapisem: ponowiony zapis (gdy archiwizacja starego planu się nie udała) nie robi drugiego planu.
    params.planId ??= crypto.randomUUID();
    const startDate = newPlan({ client, today: new Date() }).startDate;
    const days = DAYS.filter((d) => f.days.includes(d.id));

    mount(root, (redraw) => {
        const p = params.proposal;
        remember(client.id, { ...params, step: 2 });
        // wi: trening zmieniony ręcznie; focusKey: gdzie zostaje fokus, gdy dotknięty przycisk znika.
        const set = (next, wi, focusKey = null) => {
            params.proposal = next;
            params.swap = null;
            if (!params.edited.includes(wi)) params.edited.push(wi);
            redraw(focusKey);
        };
        const restart = async (wi, s) => {
            if (params.edited.includes(wi) && !(await ctx.confirm(LOSE_TEXT))) return;
            if (!root.isConnected) return;
            params.edited = params.edited.filter((x) => x !== wi);
            params.proposal = restartWorkout(params.proposal, f, wi, s);
            params.swap = null;
            redraw(`start-${wi}-${s}`);
        };

        const itemRow = (w, wi, it, ii) => {
            const key = `${wi}-${ii}`;
            const open = params.swap === key;
            const d = dose(f, it);
            const linkedPrev = ii > 0 && w.items[ii - 1].link;
            const note = itemNote(it, ii === 0);
            return h('div', { class: `tz-sila-item${it.link ? ' tz-sila-link' : ''}` },
                h('div', { class: 'tz-wk-exrow' },
                    h('span', { class: 'tz-wk-n' }, String(ii + 1)),
                    h('span', { class: 'tz-wk-nm' }, it.name,
                        h('span', { class: 'sub tz-sila-dose' }, `${d.sets} × ${d.reps || '20–30 s'}${it.link ? ', superseria z następnym' : `, przerwa ${formatRest(d.rest)}`}`),
                        note ? h('span', { class: 'mut tz-sila-dose' }, note) : null,
                        linkedPrev ? h('span', { class: 'tz-sr' }, 'Superseria z poprzednim') : null),
                    btn('ghost tz-small', 'Zamień', () => { params.swap = open ? null : key; redraw(); }, null, { 'aria-expanded': String(open), 'aria-label': `Zamień: ${it.name}`, dataset: { fk: `swap-${key}` } })),
                open ? h('div', { class: 'tz-stack tz-tight tz-sila-swap' },
                    swapOptions(p, f, wi, ii).map((n) => h('button', { type: 'button', class: 'tz-pick', onclick: () => set(replaceItem(p, wi, ii, n), wi, `swap-${key}`) }, n)),
                    h('div', { class: 'tz-row' },
                        btn('ghost tz-small', 'Inne z katalogu', async () => {
                            const picked = await pickExercise(ctx, { title: 'Zamień na' });
                            if (!picked || !root.isConnected) return;
                            if (w.items.some((x) => x.name === picked.name)) { ctx.toast('To ćwiczenie już jest w tym treningu.'); return; }
                            set(replaceItem(p, wi, ii, picked.name), wi, `swap-${key}`);
                        }),
                        w.items.length > 1 ? btn('ghost tz-small tz-danger', 'Usuń', () => set(removeItem(p, wi, ii), wi, `swap-${wi}-${Math.max(0, ii - 1)}`), 'trash') : null)) : null);
        };

        const mobilityBox = (w, wi) => {
            const editing = params.mob === wi;
            const sets = mobilitySets(w);
            const shown = params.mobSet && MOBILITY_SETS[params.mobSet] ? params.mobSet : sets[0] || 'przysiad';
            const toggle = (id, on) => set(setMobility(p, wi, sortMobility(on ? [...w.mobility, id] : w.mobility.filter((x) => x !== id))), wi);
            return h('div', { class: 'tz-stack tz-tight tz-sila-warm' },
                h('div', { class: 'tz-between' },
                    h('h4', { class: 'tz-mob-joint' }, 'Rozgrzewka', h('span', { class: 'mut' }, ` ok. ${5 + w.mobility.length} min`)),
                    btn('ghost tz-small', editing ? 'Gotowe' : 'Zmień', () => { params.mob = editing ? null : wi; params.mobSet = null; redraw(); }, null, { 'aria-expanded': String(editing), 'aria-label': editing ? 'Gotowe' : 'Zmień mobility', dataset: { fk: `mobedit-${wi}` } })),
                h('p', { class: 'sub' }, 'Cardio 3 min: rower, orbitrek, wioślarz albo SkiErg'),
                editing ? [
                    chipRow('Mobility pod ruch', Object.entries(MOBILITY_SETS).map(([id, s]) => chip(shown === id, s.label, () => { params.mobSet = id; redraw(); }, { dataset: { fk: `mobset-${id}` } }))),
                    mobilitySegments(shown, (id) => mobilityItem(id, { checked: w.mobility.includes(id), onToggle: (on) => toggle(id, on) })),
                ] : w.mobility.length ? w.mobility.map((id) => mobilityItem(id)) : h('p', { class: 'mut' }, 'Bez mobility.'));
        };

        const workoutCard = (w, wi) => {
            const min = workoutMinutes(f, w);
            const starts = startOptions(w.type);
            const day = !w.extra && days[wi] ? days[wi].label : 'bez stałego dnia';
            const open = params.open.includes(wi);
            return h('details', { class: 'card tz-sila-wo', open, ontoggle: (e) => {
                params.open = e.target.open ? [...new Set([...params.open, wi])] : params.open.filter((x) => x !== wi);
            } },
            h('summary', { dataset: { fk: `wo-${wi}` } },
                h('span', { class: 'hd tz-set-hd' }, `Trening ${LETTERS[wi]}`),
                h('span', { class: `sub${min > f.minutes + TIME_SLACK ? ' hi' : ''}` }, `${w.extra ? 'dodatkowy' : day} · ok. ${min} min`)),
            h('div', { class: 'tz-stack' },
                starts.length > 1 ? h('div', { class: 'tz-stack tz-tight' }, h('span', { class: 'sub' }, 'Zaczyna się od'),
                    chipRow(`Trening ${LETTERS[wi]} zaczyna się od`, starts.map((s) => chip(s === w.start, START_LABELS[s], () => { if (s !== w.start) restart(wi, s); }, { dataset: { fk: `start-${wi}-${s}` } })))) : null,
                mobilityBox(w, wi),
                h('div', {}, w.items.map((it, ii) => itemRow(w, wi, it, ii))),
                w.items.length < 12 ? btn('ghost tz-wk-sm', 'Dodaj ćwiczenie', async () => {
                    const picked = await pickExercise(ctx, { title: 'Dodaj ćwiczenie' });
                    if (!picked || !root.isConnected) return;
                    if (w.items.some((x) => x.name === picked.name)) { ctx.toast('To ćwiczenie już jest w tym treningu.'); return; }
                    set(addItem(p, wi, picked.name), wi, `add-${wi}`);
                }, 'plus', { dataset: { fk: `add-${wi}` }, 'aria-label': `Dodaj ćwiczenie do treningu ${LETTERS[wi]}` }) : null));
        };

        const save = async (ev) => {
            const saveBtn = ev.currentTarget;
            const settings = ctx.vault.list('trainer_settings')[0] || null;
            const plan = toPlan(params.proposal, f, { client, settings, today: new Date() });
            plan.id = params.planId;
            const check = validatePlan(plan);
            if (!check.ok) { ctx.toast(Object.values(check.errors)[0]); return; }
            saveBtn.disabled = true;
            const replaced = plansReplacedBy(ctx, plan);
            if (replaced.length) {
                const ok = await ctx.confirm({
                    title: `Ten plan zastąpi aktywny plan «${replaced[0].name}». Zastąpić?`,
                    text: `Nowy plan startuje ${formatDateWords(plan.startDate, { weekday: true, year: false })}. Poprzedni od razu trafi do Archiwum. Treningi klienta, Postępy i płatności zostają bez zmian.`, okLabel: 'Zastąp',
                });
                if (!ok || !root.isConnected) { saveBtn.disabled = false; return; }
            }
            let saved;
            try {
                saved = await activatePlan(ctx, plan, replaced.length ? { replacedStatus: 'archiwum' } : undefined);
            } catch (e) {
                console.error('[Strefa trenera] plan z kreatora:', e && e.message);
                ctx.toast(SAVE_FAILED);
                saveBtn.disabled = false;
                return;
            }
            unfinished.delete(client.id);
            if (!root.isConnected) return;
            ctx.toast('Plan zapisany.');
            ctx.show('clients', {}, { reset: true });
            ctx.show('client', { id: client.id });
            ctx.show('plans', { clientId: client.id });
            ctx.show('plan', { clientId: client.id, planId: saved.id });
        };

        const counts = weeklySets(p, f);
        const low = counts.filter((c) => c.low);
        const hints = lowHints(p, f);
        return [
            h('section', { class: 'card tz-stack' },
                h('div', { class: 'tz-wk-dots', 'aria-hidden': 'true' }, [1, 2, 3].map(() => h('i', { class: 'on' }))),
                h('h2', { class: 'hd' }, `Plan: ${goalLabel(f.goal)}`),
                h('p', { class: 'sub' }, `${fullName(client)} · ${plural(f.times, 'trening', 'treningi', 'treningów')} w tygodniu${f.extra ? ' i dodatkowy' : ''} · ${f.weeks} tyg.`),
                h('p', { class: 'sub' }, `Start: ${formatDateWords(startDate, { weekday: true, year: false })}`),
                h('p', { class: 'mut' }, phaseText(f)),
                String(f.goalNote).trim() ? h('p', { class: 'tz-note' }, f.goalNote.trim()) : null),
            healthCard(ctx, client.id, 'Sprawdź ćwiczenia i mobility. „Zamień” podaje inne na ten sam ruch.'),
            p.workouts.map(workoutCard),
            h('section', { class: 'card tz-stack' },
                h('h3', { class: 'hd tz-set-hd' }, 'Serie w tygodniu'),
                h('p', { class: 'sub' }, `Cel na partię: ${goalSummary(f.goal, f.level).week}${f.extra ? ', bez treningu dodatkowego' : ''}.`),
                h('div', { class: 'tz-row' }, counts.map((c) => h('span', { class: `tz-count${c.high ? ' tz-over' : ''}` }, `${c.label} ${c.sets}`, c.priority ? h('span', { class: 'tz-sr' }, ', priorytet') : null))),
                low.length ? h('p', { class: 'mut' }, `Poniżej zakresu: ${low.map((c) => c.label).join(', ')}. ${hints[0].patch ? `Pomoże ${hints.map((x) => x.text).join(' albo ')}.` : hints[0].text}`) : null,
                h('p', { class: 'mut' }, 'Licznik w zapisanym planie łączy pośladki z nogami (łydki są osobno) i dolicza trening dodatkowy, więc pokaże więcej.')),
            btn('btn tz-wk-wide', 'Zapisz jako plan klienta', save, 'check'),
            h('p', { class: 'mut' }, 'Ciężary, tempo i progresję dopiszesz w planie, przyciskiem „Edytuj”.'),
            btn('ghost tz-wk-wide', 'Zmień ustawienia', () => ctx.show('workout-sila', { clientId: client.id, form: f, step: 2, proposal: p, edited: params.edited }))];
    });
}

export function registerStrengthScreens(register) {
    register('workout-sila', renderForm);
    register('workout-sila-plan', renderProposal);
    register('workout-mobility', renderMobility);
}
