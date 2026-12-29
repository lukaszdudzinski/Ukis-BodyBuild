// Zeszyt klienta (zgłoszenia 17 + 4): ta sama kartka co Zeszyt w dolnym menu (notebook/kartka.js), ale zapis idzie
// do sesji klienta w sejfie (kind 'session', source 'zeszyt'). Trasy: zeszyt { clientId, sessionId? } i
// Trasa zeszyt z { planId, workoutId, week }: kartka z treningiem z planu (UBB-103), zapisywana od pierwszej zmiany.
// zeszyt-koniec { clientId, sessionId } („Zakończ trening”: tylko zapisz, nowy plan albo trening w aktywnym planie).
// Każda sesja klienta to jedna strona (strzałki); wcześniejsze treningi da się poprawić po pytaniu (decyzja właściciela 12.12).
// Dane klienta nie trafiają do localStorage ani sessionStorage. Dane klienta do DOM tylko przez h() (kartka escapuje sama).
import { h, icon } from './dom.js';
import { utworzKartke } from '../../notebook/kartka.js';
import { formatCzas, jestCardioSesji } from '../../cardio/cardio.js';
import { newSession, finishSession, inProgressSession } from '../trainerSession.js';
import { sessionToExercises, withExercises, planSheetSession, planOnSheet, exerciseAsPlanned, isPlanSheet, sessionsToTrainings, sessionSummary, planableExercises, planFromSession, addWorkoutToPlan, canAddWorkout } from '../trainerZeszyt.js';
import { porzucCzasySesji, zapamietajKlienta, zapiszCzasKlienta } from '../trainerStoper.js';
import { activePlan, newWorkout, toIso, weekIndexFor } from '../trainerPlan.js';
import { lastMapFromSessions } from '../trainerLastResults.js';
import { paintWarmup } from './warmupCard.js';
import { formatDayLabel } from '../../notebook/notebookModel.js';
import { plural } from '../trainerModel.js';
import { syncClient } from '../trainerPaymentsStore.js';
import { putPlanDraft, planDraftFor } from './planEditScreen.js';
import { activatePlan, plansReplacedBy } from './planScreens.js';
import { workoutPickButton, pickWorkout, confirmReplace, openPicked } from './workoutPick.js';

const SAVE_FAILED = 'Nie udało się zapisać. Spróbuj jeszcze raz.';
// Przerwa między tyknięciami zegara dłuższa niż to oznacza uśpioną kartę: tego czasu nie liczymy (jak w sesji, decyzja 9).
const MAX_TICK_GAP_MS = 5000;
// Zapis przy wyjściu z treningu, który trwa dłużej: dane odkładamy w sejfie, zanim ekran zniknie (router czeka 3 s).
const KEEP_AFTER_MS = 1500;
const WEEK_CHOICES = [1, 4, 6, 8];

// „Wstecz”, inny ekran i blokada (kartka i ekran sesji): ekran zaraz zniknie, więc to, czego baza nie przyjęła na czas,
// zostaje w sejfie. save() rzuca, gdy zapis się nie udał; keep() odkłada dane (vault.keep) i daje false, gdy nie wszystko się dało.
export async function saveOrKeep(ctx, save, keep) {
    let ok = false;
    const saving = save().then(() => { ok = true; }, (e) => { console.error('[Strefa trenera] zapis treningu przy wyjściu:', e && e.message); });
    let timer = null;
    await Promise.race([saving, new Promise((resolve) => { timer = setTimeout(resolve, KEEP_AFTER_MS); })]);
    clearTimeout(timer);
    if (ok) return;
    const all = await keep();
    await saving;
    if (!(await ctx.vault.saveUnsaved()) || !all) throw new Error('TRENING_NIEZAPISANY');
}

export const isZeszytSession = (s) => !!s && s.source === 'zeszyt';

// Trasa sesji w toku: Zeszyt dla sesji z Zeszytu, ekran sesji dla pozostałych.
export function sessionRoute(session) {
    return [isZeszytSession(session) ? 'zeszyt' : 'session', { clientId: session.clientId, sessionId: session.id }];
}

// „Marek N.”: imię i inicjał nazwiska w tytule kartki.
export function shortName(client) {
    const first = String(client.firstName || '').trim();
    const last = String(client.lastName || '').trim();
    return [first, last ? `${last[0]}.` : ''].filter(Boolean).join(' ');
}

function clockText(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

// ---------- Kartka (trasa zeszyt) ----------

const byStart = (a, b) => String(a.date).localeCompare(String(b.date)) || String(a.startedAt || '').localeCompare(String(b.startedAt || ''));

// Sesja, którą Zeszyt otwiera jako bieżącą: w toku z Zeszytu albo dzisiejsza zakończona (każdego rodzaju).
function openable(session, clientId, today) {
    if (!session || session.kind !== 'session' || session.clientId !== clientId) return false;
    if (session.status === 'w_toku') return isZeszytSession(session);
    return session.status === 'zakonczona' && session.date === today;
}

function renderZeszyt(root, params, ctx) {
    const client = params.clientId ? ctx.vault.get(params.clientId) : null;
    if (!client) { ctx.show('clients', {}, { reset: true }); return; }
    const today = toIso(new Date());
    const all = () => ctx.vault.list('session', client.id);
    // Trening z planu: tylko przy wejściu, gdy plan i trening jeszcze są.
    const plan = !params.sessionId && params.planId ? ctx.vault.get(params.planId) : null;
    const workout = plan && plan.kind === 'plan' && plan.clientId === client.id ? (plan.workouts || []).find((w) => w.id === params.workoutId) || null : null;
    let current = params.sessionId ? ctx.vault.get(params.sessionId) : null;
    if (params.sessionId && !openable(current, client.id, today)) {
        ctx.show('client', { id: client.id });
        return;
    }
    if (!current) {
        // Sesja w toku klienta otwiera się zamiast drugiej (jak przy „Rozpocznij trening”).
        const open = inProgressSession(all(), client.id);
        if (open) {
            ctx.show('client', { id: client.id });
            ctx.show(...sessionRoute(open));
            return;
        }
        // Dzisiejszy trening już zakończony: Zeszyt otwiera go do dalszego wpisywania, a nie nową pustą kartkę.
        // Trening z planu i „Pusta kartka” z arkusza wyboru mają zawsze własną kartkę.
        current = workout || params.pusta ? null : all().filter((s) => s.status === 'zakonczona' && s.date === today).sort(byStart).pop() || null;
        if (current) params.sessionId = current.id;
    }
    let currentId = current ? current.id : null;
    // Klucz bieżącej strony przy kilku treningach jednego dnia: ten sam przed pierwszym zapisem i po nim, bo kartka pamięta go do końca.
    const currentPageId = currentId || crypto.randomUUID();
    const currentDate = current ? current.date : today;
    // Sesja bieżącej strony przed pierwszym udanym zapisem: jedno id na wszystkie próby, żeby ponowienie nie zrobiło drugiej.
    let fresh = null;
    const freshSession = () => (fresh ??= workout
        ? { ...planSheetSession({ id: crypto.randomUUID(), clientId: client.id, plan, workout, week: Number(params.week) || 1, lastByName: lastMapFromSessions(all()) }), date: currentDate }
        : { ...newSession({ clientId: client.id, now: new Date() }), id: crypto.randomUUID(), date: currentDate, source: 'zeszyt' });
    let handedOver = false; // kartkę przejął sejf (leaveSheet): spóźnione zapisy tego ekranu nie mogą nadpisać nowszych

    // --- Strony: każda sesja klienta osobno, po kolei; klucz to data, a gdy jednego dnia jest kilka sesji, „data~id”.
    // Bieżąca strona bez sesji (pierwszy wpis dopiero ją utworzy) ma klucz z datą.
    const pages = () => {
        const list = all().sort(byStart);
        if (!currentId) list.push({ id: null, date: currentDate });
        const perDay = new Map();
        for (const s of list) perDay.set(s.date, (perDay.get(s.date) || 0) + 1);
        const seen = new Map();
        return list.map((s) => {
            const n = (seen.get(s.date) || 0) + 1;
            seen.set(s.date, n);
            const many = perDay.get(s.date) > 1;
            return { key: many ? `${s.date}~${s.id === currentId ? currentPageId : s.id}` : s.date, id: s.id, date: s.date, n, many };
        });
    };
    const pageOf = (key) => pages().find((p) => p.key === key) || null;
    // Rekord strony; bieżąca strona z treningiem z planu ma go, zanim się zapisze.
    const recordOf = (page) => (page && page.id ? ctx.vault.get(page.id) : page && workout ? freshSession() : null);
    const currentKey = () => (pages().find((p) => p.id === currentId) || { key: currentDate }).key;

    // --- Czas: liczy się tylko, gdy kartkę widać (jak w ekranie sesji); dotyczy tylko bieżącej sesji. ---
    let activeSec = current ? current.activeSec || 0 : 0;
    let pendingMs = 0;
    let lastTick = Date.now();
    let savedActive = activeSec;
    const visible = () => root.isConnected && document.visibilityState !== 'hidden' && root.getClientRects().length > 0;
    const tick = () => {
        const now = Date.now();
        const gap = now - lastTick;
        lastTick = now;
        if (gap > 0 && gap <= MAX_TICK_GAP_MS && visible()) pendingMs += gap;
        const secs = Math.floor(pendingMs / 1000);
        activeSec += secs;
        pendingMs -= secs * 1000;
    };
    const clock = h('span', { class: 'tz-clock' }, clockText(activeSec));
    const clockBox = h('span', { class: 'tz-clockbox' }, h('span', { class: 'tz-sr' }, 'Czas sesji'), clock);

    // --- Zapisy po kolei: kartka i czas nie nadpisują się nawzajem starszą wersją rekordu. ---
    let chain = Promise.resolve();
    const serial = (fn) => {
        const p = chain.then(fn);
        chain = p.catch(() => {});
        return p;
    };
    // Zapis rekordu; bieżąca sesja dostaje przy tym naliczony czas, wcześniejsze treningi zostają ze swoim czasem.
    const put = async (rec) => {
        if (rec.id !== currentId) return ctx.vault.put(rec);
        tick();
        const saved = await ctx.vault.put({ ...rec, activeSec });
        savedActive = saved.activeSec;
        return saved;
    };

    const zrodlo = {
        nazwa: shortName(client),
        wczytaj: async (key) => {
            const page = pageOf(key);
            const rec = recordOf(page);
            return rec ? { id: page.id, exercises: sessionToExercises(rec, { puste: isPlanSheet(rec) }), niezapisane: !!page.id && ctx.vault.hasUnsaved(rec.id) } : null;
        },
        puste: (key) => isPlanSheet(recordOf(pageOf(key))),
        // Raz na rysowanie kartki: funkcja (ćwiczenie) → plan. Ćwiczenie ze zmienioną nazwą nie jest już ćwiczeniem z planu.
        plan: (key) => {
            const rec = recordOf(pageOf(key));
            if (!isPlanSheet(rec)) return null;
            const byId = new Map(rec.exercises.map((e) => [e.id, e]));
            return (ex) => planOnSheet(exerciseAsPlanned(byId.get(ex.id), ex.name), ex.sets);
        },
        // Pierwszy zapis bieżącej strony tworzy sesję klienta (jak „Rozpocznij sesję”), kolejne podmieniają ćwiczenia.
        zapisz: ({ date: key, exercises }) => serial(async () => {
            if (handedOver) throw new Error('KARTKA_ODLOZONA');
            const page = pageOf(key);
            const rec = page && page.id ? ctx.vault.get(page.id) : null;
            if (rec) return (await put(withExercises(rec, exercises))).id;
            if (key !== currentKey()) throw new Error('BRAK_TRENINGU');
            const saved = await ctx.vault.put({ ...withExercises(freshSession(), exercises), activeSec: (tick(), activeSec) });
            savedActive = saved.activeSec;
            currentId = saved.id;
            params.sessionId = saved.id; // „Wstecz” z końca treningu wraca do tej sesji
            return saved.id;
        }),
        // Pusta kartka: rozpoczęta sesja w toku znika (jak „Odrzuć sesję”), a zakończony trening zostaje bez ćwiczeń
        // (jego płatność i miejsce w historii się nie zmieniają).
        usun: (id) => serial(async () => {
            const rec = ctx.vault.get(id);
            if (!rec) return;
            if (id === currentId && rec.status === 'w_toku') {
                await ctx.vault.remove(id);
                currentId = null;
                fresh = null;
                delete params.sessionId;
            } else {
                await put(withExercises(rec, []));
            }
        }),
        historia: async () => sessionsToTrainings(all()),
        miejsce: 'klient',
        zapiszCzas: (wpis) => serial(() => zapiszCzasKlienta(ctx.vault, wpis)),
        poStarcie: (cwiczenie) => zapamietajKlienta(cwiczenie, client.id),
        daty: () => pages().map((p) => p.key),
        etykieta: (key) => {
            const page = pageOf(key);
            const label = formatDayLabel(String(key).slice(0, 10), today);
            return page && page.many ? `${label} · trening ${page.n}` : label;
        },
        // Wcześniejszy trening (inny dzień niż dziś, poza bieżącą sesją): pierwsza zmiana dopiero po pytaniu.
        pytacPrzedEdycja: (key) => String(key).slice(0, 10) !== today && key !== currentKey(),
        zapytajOEdycje: () => ctx.confirm({ title: 'Poprawić wcześniejszy trening?', text: 'Dane z treningu są brane do analiz.', okLabel: 'Popraw' }),
    };

    const saveTime = () => serial(async () => {
        tick();
        if (handedOver || !currentId || activeSec === savedActive || !ctx.vault.isUnlocked()) return;
        const rec = ctx.vault.get(currentId);
        if (rec) await put(rec);
    });

    const finishBtn = h('button', { type: 'button', class: 'btn tz-wide' }, icon('check'), 'Zakończ trening');
    // Nad kartką: nazwa treningu (na bieżącej stronie przycisk arkusza „Co dziś robicie?”, gdy klient ma plan) i rozgrzewka z planu.
    const planName = h('div', { class: 'tz-zeszyt-plan' });
    const warmBox = h('section', { class: 'card tz-stack tz-sess-warm' });
    const planHead = h('div', { class: 'tz-stack tz-tight' }, planName, warmBox);
    let headFor;
    // Plan, z którego arkusz proponuje treningi: ten z kartki albo aktywny plan klienta.
    const planFor = (rec) => (rec?.planId && ctx.vault.get(rec.planId)) || activePlan(ctx.vault.list('plan', client.id), today);
    const paintPlanHead = (key) => {
        const rec = recordOf(pageOf(key));
        const on = isPlanSheet(rec);
        const from = key === currentKey() && (!rec || rec.status === 'w_toku') ? planFor(rec) : null;
        planHead.hidden = !on && !from;
        const id = on ? `${rec.planId}:${rec.workoutId}:${rec.date}` : '';
        if (planHead.hidden || headFor === `${id}|${!!from}`) return;
        headFor = `${id}|${!!from}`;
        const src = on ? ctx.vault.get(rec.planId) : null;
        const label = on ? { name: rec.workoutName, week: rec.week, weeks: src?.weeks } : {};
        planName.replaceChildren(from ? workoutPickButton(label, changeWorkout)
            : h('p', { class: 'sub' }, [label.name, label.week ? `tydz. ${label.week}${label.weeks ? ` z ${label.weeks}` : ''}` : null].filter(Boolean).join(' · ')));
        paintWarmup(warmBox, id, src ? (src.workouts || []).find((w) => w.id === rec.workoutId) : null, { open: false });
    };
    const sheetBox = h('div', { class: 'nb-klient' });
    const kartka = utworzKartke(sheetBox, zrodlo, {
        sygnal: ctx.viewSignal(root),
        widoczna: () => root.isConnected,
        sledzDzis: false,
        idp: 'nbk',
        dodatekNaglowka: clockBox,
        nadKartka: planHead,
        poZmianieDnia: (key) => { finishBtn.hidden = key !== currentKey(); paintPlanHead(key); },
    });
    ctx.onCardioTimes(root, () => kartka.odbierzCzasy());
    // Kartka i czas zapisane w sejfie; błąd (np. baza odmówiła zapisu) wychodzi na zewnątrz: „Zakończ trening” zostaje
    // wtedy na kartce, a „Wstecz” i blokada odkładają ją w sejfie (leaveSheet).
    const saveAll = async () => {
        await kartka.zapiszWszystko();
        await saveTime();
    };
    // Niezapisane kartki i czas sesji do sejfu bez udziału bazy (vault.keep): przetrwają zmianę ekranu i blokadę.
    // false: czegoś nie dało się odłożyć (opróżniona kartka treningu w toku to usunięcie sesji, a nie zapis).
    const handOver = async (pages) => {
        handedOver = true;
        tick();
        let all = true;
        const keep = (rec) => ctx.vault.keep(rec.id === (currentId || fresh?.id) ? { ...rec, activeSec } : rec);
        for (const { date: key, exercises } of pages) {
            const page = pageOf(key);
            const rec = page && page.id ? ctx.vault.get(page.id) : key === currentKey() ? freshSession() : null;
            if (rec && (exercises.length || rec.status !== 'w_toku')) await keep(withExercises(rec, exercises));
            else all = false;
        }
        const rec = all && currentId && activeSec !== savedActive ? ctx.vault.get(currentId) : null;
        if (rec) await keep(rec);
        return all;
    };
    const leaveSheet = () => {
        const pages = kartka.niezapisane(); // teraz: ekran może zniknąć, zanim zapis się skończy
        return saveOrKeep(ctx, saveAll, () => handOver(pages));
    };
    let leave = ctx.onLeave(root, leaveSheet);

    const interval = setInterval(() => {
        if (!root.isConnected) { stop(); return; }
        tick();
        clock.textContent = clockText(activeSec);
    }, 1000);
    // iOS potrafi zamknąć aplikację w tle bez żadnego zdarzenia: czas zapisujemy przy przejściu w tło (kartka zapisuje się sama).
    const onVisibility = () => {
        if (document.visibilityState === 'hidden') { if (root.isConnected) saveTime().catch(() => {}); }
        else lastTick = Date.now();
    };
    document.addEventListener('visibilitychange', onVisibility);
    function stop() {
        clearInterval(interval);
        document.removeEventListener('visibilitychange', onVisibility);
    }

    finishBtn.addEventListener('click', async () => {
        const teraz = Date.now();
        finishBtn.disabled = true;
        // Kartka może się jeszcze wczytywać (powrót z innej strony czeka na jej zapis): stoper zatrzymuje się na wczytanej,
        // z czasem z chwili stuknięcia.
        await kartka.czekaj();
        if (!root.isConnected) return;
        if (finishBtn.hidden || !kartka.dzien()) { finishBtn.disabled = false; return; } // inna strona albo błąd wczytania
        const zlyCzas = kartka.zlyCzas();
        if (zlyCzas) { finishBtn.disabled = false; ctx.toast(zlyCzas); return; }
        kartka.zatrzymajStoper(teraz);
        try {
            await saveAll();
        } catch (e) {
            // Nie kończymy treningu na starszej wersji: trener zostaje na kartce, a kartka ponowi zapis.
            console.error('[Strefa trenera] zapis Zeszytu:', e && e.message);
            finishBtn.disabled = false;
            if (root.isConnected) ctx.toast(SAVE_FAILED);
            return;
        }
        finishBtn.disabled = false;
        if (!root.isConnected) return;
        if (!currentId) { ctx.toast('Kartka jest pusta. Wpisz pierwszą serię albo czas cardio.'); return; }
        // Trening z planu bez żadnej wpisanej serii (np. sama zmiana ćwiczeń): nie ma czego kończyć.
        const rec = ctx.vault.get(currentId);
        const sum = sessionSummary(rec);
        if (isPlanSheet(rec) && rec.status === 'w_toku' && !sum.sets && !sum.cardioSec) {
            const drop = await ctx.confirm({ title: 'Odrzucić ten trening?', text: 'Nie ma w nim żadnej wpisanej serii.', okLabel: 'Odrzuć', danger: true });
            if (!drop || !root.isConnected) return;
            try {
                await serial(() => ctx.vault.remove(rec.id));
            } catch (e) {
                console.error('[Strefa trenera] odrzucenie treningu:', e && e.message);
                ctx.toast('Nie udało się odrzucić treningu. Spróbuj jeszcze raz.');
                return;
            }
            leave();
            leave = () => {};
            ctx.show('client', { id: client.id });
            return;
        }
        leave();
        leave = () => {};
        ctx.show('zeszyt-koniec', { clientId: client.id, sessionId: currentId });
    });

    async function changeWorkout() {
        const rec = recordOf(pageOf(currentKey()));
        const from = planFor(rec);
        if (!from) return;
        const picked = await pickWorkout(ctx, { plan: from, workoutId: rec?.workoutId ?? null });
        if (!picked || !root.isConnected) return;
        const failed = (e, text) => {
            console.error('[Strefa trenera] zmiana treningu:', e && e.message);
            if (root.isConnected) ctx.toast(text);
        };
        await kartka.czekaj();
        try {
            await saveAll(); // pytanie ma znać także to, co wpisano przed chwilą
        } catch (e) { failed(e, SAVE_FAILED); return; }
        if (!root.isConnected) return;
        const saved = currentId ? ctx.vault.get(currentId) : null;
        if (saved || kartka.zlyCzas()) {
            const sum = saved ? sessionSummary(saved) : {};
            if (!(await confirmReplace(ctx, { sets: sum.sets, cardio: !!sum.cardioSec })) || !root.isConnected) return;
        }
        if (saved) {
            try {
                await serial(async () => {
                    await ctx.vault.remove(saved.id);
                    handedOver = true; // spóźniony zapis kartki nie wskrzesi usuniętego treningu
                });
            } catch (e) { failed(e, 'Nie udało się zmienić treningu. Spróbuj jeszcze raz.'); return; }
            porzucCzasySesji([saved]);
        }
        leave();
        leave = () => {};
        if (root.isConnected) await openPicked(ctx, { clientId: client.id, plan: from, week: rec?.week || weekIndexFor(from, today) + 1, workoutId: picked.workoutId });
    }

    root.append(h('div', { class: 'tz-stack' }, sheetBox, h('div', { class: 'tz-row' }, finishBtn)));
    kartka.otworzDzien(currentKey());
    kartka.wejdz();
}

// ---------- Koniec treningu (trasa zeszyt-koniec) ----------

function renderKoniec(root, params, ctx) {
    const client = params.clientId ? ctx.vault.get(params.clientId) : null;
    if (!client) { ctx.show('clients', {}, { reset: true }); return; }
    const today = toIso(new Date());
    const session = params.sessionId ? ctx.vault.get(params.sessionId) : null;
    if (!openable(session, client.id, today)) {
        ctx.show('client', { id: client.id });
        return;
    }
    const sum = sessionSummary(session);
    // Trening z planu: plan już jest, więc zostaje samo „Zakończ i zapisz”.
    const fromPlan = isPlanSheet(session);
    const plan = activePlan(ctx.vault.list('plan', client.id), today);
    // „Dodaj do planu”: baza to aktualny zapisany plan (przegląd W3); nazwa nowego treningu i limit liczone z niego.
    const addable = plan && canAddWorkout(plan) ? plan : null;
    // Do planu wchodzą tylko ćwiczenia z seriami: samo cardio nie daje planu, a przy pozostałych opis mówi, gdzie ono zostaje.
    const planable = planableExercises(session) > 0;
    const cardioNote = (session.exercises || []).some(jestCardioSesji) ? ' Cardio zostaje tylko w historii.' : '';
    const [, m, d] = String(session.date).split('-').map(Number);
    const options = [
        { id: 'zapisz', title: 'Tylko zapisz', sub: 'Trafi do historii i Postępów.' },
        planable && !fromPlan ? { id: 'nowy', title: 'Zapisz jako nowy plan', sub: `Plan „Plan z ${d}.${m}”, 1 trening, ćwiczenia z seriami i ciężarami.${cardioNote}` } : null,
        planable && !fromPlan && addable ? { id: 'dodaj', title: `Dodaj do planu „${addable.name}”`, sub: `Jako nowy ${newWorkout(addable).name}.${cardioNote}` } : null,
    ].filter(Boolean);
    let choice = 'zapisz';
    let weeks = 4;

    const radios = options.map((o) => h('button', {
        type: 'button', class: 'tz-zk-opt', role: 'radio', dataset: { opt: o.id },
        onclick: () => { choice = o.id; paint(); },
    }, h('span', { class: 'tz-zk-dot', 'aria-hidden': 'true' }),
    h('span', { class: 'tz-zk-txt' }, h('span', { class: 'tz-zk-title' }, o.title), h('span', { class: 'tz-zk-sub' }, o.sub))));
    const weekChips = WEEK_CHOICES.map((n) => h('button', {
        type: 'button', class: 'chip tz-zk-week', onclick: () => { weeks = n; paint(); },
    }, String(n)));
    const weeksBox = h('div', { class: 'tz-stack tz-tight' },
        h('span', { class: 'sub', id: 'tz-zk-weeks' }, 'Ile tygodni'),
        h('div', { class: 'tz-row', role: 'group', 'aria-labelledby': 'tz-zk-weeks' }, weekChips),
        h('p', { class: 'mut' }, 'Kolejne tygodnie jak pierwszy; progresję ustawisz w edytorze planu.'));
    const paint = () => {
        radios.forEach((r, i) => {
            const on = options[i].id === choice;
            r.setAttribute('aria-checked', String(on));
            r.classList.toggle('tz-zk-on', on);
        });
        weekChips.forEach((c, i) => {
            const on = WEEK_CHOICES[i] === weeks;
            c.classList.toggle('chipon', on);
            c.setAttribute('aria-pressed', String(on));
        });
        weeksBox.hidden = choice !== 'nowy';
    };
    paint();

    const save = h('button', { type: 'button', class: 'btn tz-wide' }, icon('check'), 'Zakończ i zapisz');
    save.addEventListener('click', async () => {
        save.disabled = true;
        const fresh = ctx.vault.get(session.id) || session;
        // Nowy plan zapisuje się od razu (decyzja właściciela 12.12). Gdy zastąpi aktywny plan klienta, najpierw pytanie;
        // zastąpiony plan trafia do Archiwum (tylko status: treningi, Postępy i płatności zostają). „Anuluj”: nic się nie dzieje.
        let newPlanRec = null;
        let replaced = [];
        if (choice === 'nowy') {
            const settings = ctx.vault.list('trainer_settings')[0] || null;
            newPlanRec = planFromSession(fresh, { client, settings, today: new Date(), weeks });
            replaced = plansReplacedBy(ctx, newPlanRec);
            if (replaced.length) {
                const ok = await ctx.confirm({
                    title: `Ten plan zastąpi aktywny plan «${replaced[0].name}» od dziś. Zastąpić?`,
                    text: 'Poprzedni plan trafi do Archiwum. Treningi klienta, Postępy i płatności zostają bez zmian.',
                    okLabel: 'Zastąp',
                });
                if (!ok || !root.isConnected) { save.disabled = false; return; }
            }
        }
        try {
            await ctx.vault.put(finishSession(fresh));
        } catch (e) {
            console.error('[Strefa trenera] zakończenie treningu:', e && e.message);
            ctx.toast(SAVE_FAILED);
            save.disabled = false;
            return;
        }
        try {
            await syncClient(ctx, client.id);
        } catch (e) {
            console.error('[Strefa trenera] płatności po treningu:', e && e.message);
        }
        let planId = null;
        try {
            if (choice === 'nowy') {
                planId = (await activatePlan(ctx, newPlanRec, replaced.length ? { replacedStatus: 'archiwum' } : undefined)).id;
            } else if (choice === 'dodaj') {
                // Szkic edytora tego planu (jeśli aktualny) dostaje ten sam trening, żeby nie zgubić ani szkicu, ani treningu.
                const draft = planDraftFor(ctx, client.id, addable.id);
                const base = ctx.vault.get(addable.id) || addable;
                planId = (await ctx.vault.put(addWorkoutToPlan(base, fresh))).id;
                if (draft && canAddWorkout(draft.plan)) await putPlanDraft(ctx, client.id, addable.id, addWorkoutToPlan(draft.plan, fresh));
            }
        } catch (e) {
            console.error('[Strefa trenera] plan z treningu:', e && e.message);
            ctx.toast('Trening zapisany, ale planu nie udało się zapisać.');
            planId = null;
        }
        if (!root.isConnected) return;
        ctx.show('clients', {}, { reset: true });
        ctx.show('client', { id: client.id });
        if (planId) {
            // Plan już jest zapisany; edytor otwiera się do poprawek („Wstecz” wraca do planu).
            ctx.toast('Trening i plan zapisane.');
            ctx.show('plans', { clientId: client.id });
            ctx.show('plan', { clientId: client.id, planId });
            ctx.show('plan-edit', { clientId: client.id, planId });
        } else if (choice === 'zapisz') {
            ctx.toast('Trening zapisany.');
        }
    });

    root.append(h('div', { class: 'tz-stack' },
        h('section', { class: 'card tz-stack' },
            h('h2', { class: 'hd' }, 'Zakończ trening'),
            h('p', { class: 'sub' }, ['Zeszyt', shortName(client), fromPlan ? session.workoutName : null].filter(Boolean).join(' · ')),
            h('div', { class: `tz-zk-sum${sum.cardioSec ? ' tz-zk-sum4' : ''}` },
                h('div', {}, h('b', {}, `${sum.minutes} min`), h('span', {}, 'czas')),
                h('div', {}, h('b', {}, String(sum.exercises)), h('span', {}, plural(sum.exercises, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń').replace(/^\S+ /, ''))),
                h('div', {}, h('b', {}, String(sum.sets)), h('span', {}, plural(sum.sets, 'seria', 'serie', 'serii').replace(/^\S+ /, ''))),
                sum.cardioSec ? h('div', {}, h('b', {}, formatCzas(sum.cardioSec)), h('span', {}, 'cardio')) : null)),
        h('section', { class: 'card tz-stack' },
            fromPlan ? h('p', { class: 'sub' }, 'Trafi do historii i Postępów.') : [
                h('h3', { class: 'hd tz-set-hd', id: 'tz-zk-co' }, 'Co zrobić z tym treningiem?'),
                h('div', { class: 'tz-stack tz-tight', role: 'radiogroup', 'aria-labelledby': 'tz-zk-co' }, radios),
                weeksBox,
            ],
            save)));
}

export function registerZeszytScreens(register) {
    register('zeszyt', renderZeszyt);
    register('zeszyt-koniec', renderKoniec);
}
