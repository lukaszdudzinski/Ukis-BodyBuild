// wyglad: zar
// Zeszyt: zakładka z kartką dnia. Stan, zdarzenia i zapis do bazy (HTML w components/NotebookComponent.js).
import { NotebookComponent, NotebookIcons } from '../../components/NotebookComponent.js';
import { DatabaseManager } from '../db/DatabaseManager.js';
import { ExerciseCatalog } from '../../data/ExerciseCatalog.js';
import {
    emptyPage, sameName, fillFromLast, toggleFromLast, isLastOn, addExercise, addSet, updateSet, removeSet, renameExercise, removeExercise,
    isSuperset, locate, addSuperset, addRound, addMember, removeRound, joinWithNext,
    parseReps, parseWeight, toExercisesJson, fromExercisesJson, localDateStr, shiftDate, formatDayLabel,
} from './notebookModel.js';
import { buildSuggestionSource, suggest, lastPartner, lastResult, formatLastDay, formatChip, formatWeight } from './exerciseSuggest.js';
import { areAntagonists } from '../../data/exerciseTraits.js';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from './notebookSettings.js';
import { wysokoscKlawiatury, widocznaCzesc } from '../wyglad/klawiatura.js';

const TAB = 'notebook-dashboard';
const SAVE_DELAY = 400;
const CONFIRM_MS = 3000;
const LONG_PRESS_MS = 500; // przytrzymanie nazwy ćwiczenia otwiera menu („Połącz z następnym w superserię”)
// Kopia niepotwierdzonych zapisów na czas przeładowania strony (sessionStorage, nie localStorage):
// przy zamykaniu strony przeglądarka zatrzymuje wątek bazy, zanim ten dopisze plik, więc zapis
// wysłany z `pagehide` mógłby przepaść. Kopię zapisujemy synchronicznie i wgrywamy przy starcie.
const BACKUP_KEY = 'ukis.bodybuild.zeszyt.niezapisane';

const state = {
    date: null,            // dzień pokazywany w nagłówku
    followToday: true,     // po powrocie do zakładki przejdź na dzisiejszą kartkę (gdy użytkownik jej nie zmieniał)
    page: null,            // kartka w pamięci; null = trwa wczytywanie (edycje są ignorowane)
    loadedDate: null,      // dzień, do którego należy state.page
    ids: new Map(),        // dzień -> id treningu Zeszytu albo null
    editing: null,         // { id: null (nowe ćwiczenie) | id, value }
    confirmDeleteId: null,
    menu: null,            // { exerciseId, canJoin }: menu po przytrzymaniu nazwy ćwiczenia
    longPressAt: 0,        // kiedy menu otwarto przytrzymaniem (puszczenie palca nie jest stuknięciem)
    trainings: [],         // historia: podpowiedź pary do superserii i „Ostatnio …” (odświeżana przy każdym wczytaniu dnia)
    confirmTimer: null,
    lastOpen: new Set(),   // id ćwiczeń, których karta „Ostatnio” jest rozwinięta (tylko w pamięci, domyślnie zwinięta)
    confirmSet: null,      // { exerciseId, setIndex } — kosz serii uzbrojony pierwszym stuknięciem
    confirmSetTimer: null,
    seenOn: null,          // lokalna data (dziś) z chwili ostatniego wczytania kartki
    lastExerciseId: null,  // „+ seria” dotyczy ostatnio edytowanego ćwiczenia
    source: null,          // źródło podpowiedzi nazw
    pending: new Map(),    // dzień -> kartka czekająca na zapis (osobno dla każdego dnia)
    unconfirmed: new Map(), // dzień -> najnowsza kartka jeszcze niepotwierdzona przez bazę
    restorePromise: Promise.resolve(),
    restoring: false,      // kopia z poprzedniej strony jeszcze nie wgrana: pagehide jej nie kasuje
    timer: null,
    queue: Promise.resolve(),
    inFlight: 0,
    failed: new Set(),     // dni, których ostatni zapis się nie udał
    loadSeq: 0,
    loadPromise: Promise.resolve(),
    settings: { ...DEFAULT_SETTINGS }, // co „+ seria” przepisuje z poprzedniej serii (okienko pod kołem zębatym)
};

const root = () => document.getElementById(TAB);
const q = (sel) => root().querySelector(sel);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const exIdFrom = (str) => {
    if (!state.page) return undefined;
    for (const e of state.page.exercises) {
        if (isSuperset(e)) {
            const m = e.exercises.find((x) => String(x.id) === str);
            if (m) return m.id;
        } else if (String(e.id) === str) return e.id;
    }
    return undefined;
};
const ensureIds = (page) => page.exercises.forEach((e) => {
    if (e.id === undefined || e.id === null) e.id = newId();
    if (isSuperset(e)) e.exercises.forEach((m) => { if (m.id === undefined || m.id === null) m.id = newId(); });
});

// Karta „Ostatnio” pod zwykłymi ćwiczeniami: serie z ostatniego treningu przed dniem kartki jako kafelki-włączniki.
function lastResults() {
    const out = {};
    for (const e of state.page && state.loadedDate ? state.page.exercises : []) {
        if (isSuperset(e) || !e.name) continue;
        const last = lastResult(e.name, state.trainings, state.loadedDate);
        if (!last) continue;
        const dayLabel = formatLastDay(last.date);
        const short = last.date.split('-').slice(1).map(Number).reverse().join('.');
        const chips = last.sets.map((s, i) => {
            const w = formatWeight(s.weight);
            return {
                text: formatChip(s),
                on: isLastOn(e, i),
                label: `Seria ${i + 1} z ${short}: ${s.reps} powtórzeń${w ? ` × ${w} kg` : ''}`,
            };
        });
        const allOn = chips.every((c) => c.on);
        // Szare podpowiedzi w pustych polach serii nr i: wartości i-tej serii z ostatniego treningu (nie zapisują się).
        const hints = last.sets.map((s) => ({ reps: s.reps === null || s.reps === undefined ? '' : String(s.reps), weight: formatWeight(s.weight) }));
        out[e.id] = { last, dayLabel, short, chips, allOn, hints, open: state.lastOpen.has(e.id) };
    }
    return out;
}

// Podpowiedź pary: gdy A bloku jest wpisane, a B puste, szukamy w historii, z czym A było w superserii.
function pairHints() {
    const hints = {};
    for (const e of state.page ? state.page.exercises : []) {
        if (!isSuperset(e) || e.exercises.length < 2 || !e.exercises[0].name || e.exercises[1].name) continue;
        const name = lastPartner(e.exercises[0].name, state.trainings);
        if (name) hints[e.id] = { name, antagonist: areAntagonists(e.exercises[0].name, name) };
    }
    return hints;
}

function setStatus(kind) {
    const el = q('[data-testid="nb-status"]');
    if (!el) return;
    const texts = {
        saving: 'zapisywanie…',
        error: 'Nie udało się zapisać. Spróbuj ponownie.',
        'load-error': 'Nie udało się wczytać kartki. Stuknij, aby spróbować ponownie.',
    };
    el.dataset.kind = kind;
    el.className = 'nb-status' + (kind === 'ok' ? ' nb-ok' : kind === 'error' || kind === 'load-error' ? ' nb-error' : '');
    el.innerHTML = kind === 'ok' ? `${NotebookIcons.check}<span>zapisano</span>` : (texts[kind] || '');
}

function renderHeader() {
    q('[data-testid="nb-day-label"]').textContent = formatDayLabel(state.date, localDateStr());
    q('[data-testid="nb-date"]').value = state.date;
}

function setBusy(busy) {
    q('[data-testid="nb-add-exercise"]').disabled = busy;
    q('[data-testid="nb-add-set"]').disabled = busy;
    q('[data-testid="nb-add-ss"]').disabled = busy;
}

function renderList(focus = null) {
    clearTimeout(state.confirmSetTimer);
    state.confirmSet = null; // po każdej zmianie listy indeksy serii mogą się przesunąć
    q('.nb-list').innerHTML = NotebookComponent.renderSheet({ ...state, isToday: state.loadedDate === localDateStr(), hints: pairHints(), lasts: lastResults() });
    q('[data-testid="nb-add-set"]').hidden = !(state.page && state.page.exercises.length);
    setBusy(!state.page);
    if (state.editing) {
        const input = q('[data-testid="nb-name-input"]');
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
        showSuggestions(input.value);
        keepVisible(input);
    } else if (focus) {
        const row = [...root().querySelectorAll('[data-testid="nb-set"]')]
            .find((r) => r.dataset.exerciseId === String(focus.exerciseId) && r.dataset.setIndex === String(focus.setIndex));
        const input = row && row.querySelector(`[data-field="${focus.field}"]`);
        if (input) {
            input.focus();
            keepVisible(input);
        }
    }
}

// ---------- klawiatura ekranowa: wpisywany wiersz zawsze nad nią ----------
// iOS Safari (PWA) nie zmniejsza układu strony, gdy wysuwa się klawiatura: maleje tylko visualViewport, a iOS
// przesuwa widoczną część do pola z fokusem (offsetTop). Na telefonie wyglad/klawiatura.js dosuwa wtedy całą
// aplikację do widocznej części, więc przewijany obszar kończy się nad klawiaturą. Wysokość klawiatury liczymy
// bez tego przesunięcia (dawniej je odejmowaliśmy: po przesunięciu Zeszyt „gubił” klawiaturę i skakał przy
// wpisywaniu, zgłoszenie 10.12). Android Chrome zwykle zmniejsza okno (wtedy klawiatury nie widać w visualViewport,
// a przewinięcie robi przeglądarka; nasza korekta działa tylko, gdy pole nadal wystaje).
const KB_MARGIN = 16; // zapas nad klawiaturą

// Element, który faktycznie się przewija (telefon: .tab-content-wrapper, komputer: też on albo strona).
function scrollParent(el) {
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
        const oy = getComputedStyle(n).overflowY;
        if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight) return n;
    }
    return document.scrollingElement || document.documentElement;
}

const isPage = (scroller) => scroller === document.scrollingElement || scroller === document.documentElement;

// Obszar przewijania, w którym leży element, także gdy treść jest jeszcze za krótka, żeby się przewijać.
function scrollBox(el) {
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
        const oy = getComputedStyle(n).overflowY;
        if (oy === 'auto' || oy === 'scroll') return n;
    }
    return document.scrollingElement || document.documentElement;
}

// Górna krawędź pływającego paska dolnego (pigułka z nowego wyglądu leży nad treścią), gdy jest widoczny na dole ekranu.
function navTop() {
    const nav = document.querySelector('.bottom-nav-bar');
    if (!nav) return Infinity;
    const cs = getComputedStyle(nav);
    if (cs.display === 'none' || cs.visibility === 'hidden') return Infinity;
    const r = nav.getBoundingClientRect();
    if (!r.height || r.top < window.innerHeight / 2) return Infinity;
    return r.top;
}

function keepVisible(input) {
    const el = input && input.isConnected ? input : document.activeElement;
    if (!el || !root() || !root().contains(el) || !/^(INPUT|TEXTAREA)$/.test(el.tagName)) return;
    const scroller = scrollParent(el);
    const row = el.closest('.nb-row') || el;
    const widok = widocznaCzesc();
    let bottom = widok.dol;
    if (!isPage(scroller)) bottom = Math.min(bottom, scroller.getBoundingClientRect().bottom);
    // Bez klawiatury dół użytecznej części to górna krawędź paska dolnego (z klawiaturą pasek jest pod nią).
    if (!wysokoscKlawiatury()) bottom = Math.min(bottom, navTop());
    const limit = bottom - KB_MARGIN;
    const topEdge = Math.max(widok.gora, isPage(scroller) ? 0 : scroller.getBoundingClientRect().top);
    const inputRect = el.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    // Cały wiersz nad klawiaturą, ale nigdy kosztem samego pola (wiersz ze zwiniętym polem nazwy bywa wysoki).
    let delta = Math.max(inputRect.bottom, Math.min(rowRect.bottom, inputRect.bottom + 24)) - limit;
    if (delta <= 0) {
        if (inputRect.top < topEdge) delta = inputRect.top - topEdge;
        else return;
    }
    scroller.scrollTop += delta;
}

// Ile klawiatura zasłania z przewijanego obszaru Zeszytu: tyle dopełnienia pod listą, żeby ostatni wiersz dało się
// przewinąć nad nią. Na telefonie zwykle 0 (aplikacja kończy się nad klawiaturą), na szerszym ekranie bywa więcej.
function keyboardOverlap(sheet) {
    if (!wysokoscKlawiatury()) return 0;
    const scroller = scrollBox(sheet);
    const scrollerBottom = isPage(scroller) ? window.innerHeight : scroller.getBoundingClientRect().bottom;
    return Math.max(0, Math.round(scrollerBottom - widocznaCzesc().dol));
}

let lastKb = 0;
function onViewportChange() {
    const sheet = root() && q('.nb-sheet');
    if (!sheet) return;
    const kb = keyboardOverlap(sheet);
    if (kb !== lastKb) {
        lastKb = kb;
        sheet.style.setProperty('--nb-kb', kb + 'px');
    }
    if (wysokoscKlawiatury()) keepVisible();
}

// ---------- arkusz „Ustawienia Zeszytu” (koło zębate; poza .nb-list, więc rysowanie listy go nie niszczy) ----------
// Arkusz dolny z-sheet (role="dialog", aria-modal): fokus w środku, Tab nie wychodzi, Escape / „Zamknij” /
// stuknięcie w zasłonę zamykają, a fokus wraca na koło zębate.
// Zasłona z arkuszem trafia przy starcie do <body>: przycisk Edwarda i pasek dolny leżą poza kontenerem zakładki
// (.app-wrapper ma własny kontekst warstw), więc tylko z <body> zasłona przykrywa je wszystkie.

let scrimEl = null;
const settingsScrim = () => scrimEl;
const sq = (sel) => (scrimEl ? scrimEl.querySelector(sel) : null);
const settingsPanel = () => sq('[data-testid="nb-settings-panel"]');
const settingsOpen = () => { const s = settingsScrim(); return !!s && !s.hidden; };
const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

// returnFocus: zamknięcie przez użytkownika (Escape, „Zamknij”, zasłona) oddaje fokus kołu zębatemu, także w Safari,
// gdzie kliknięty przycisk nie dostaje fokusu.
function setSettingsOpen(open, returnFocus = false) {
    const scrim = settingsScrim();
    const gear = q('[data-testid="nb-settings"]');
    if (!scrim || !gear) return;
    if (!open && !scrim.hidden && (returnFocus || scrim.contains(document.activeElement))) gear.focus(); // fokus nie ginie razem z arkuszem
    scrim.hidden = !open;
    gear.setAttribute('aria-expanded', String(open));
    if (open) sq('[data-testid="nb-settings-close"]').focus();
}

// Tab i Shift+Tab krążą po elementach arkusza. Kolejność liczymy sami: Safari domyślnie pomija przyciski
// przy Tab, więc fokus uciekałby z arkusza.
function trapFocus(e) {
    const items = [...settingsPanel().querySelectorAll(FOCUSABLE)].filter((el) => el.getClientRects().length);
    if (!items.length) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement);
    const next = i < 0 ? (e.shiftKey ? items.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + items.length) % items.length;
    items[next].focus();
}

function renderSettings() {
    scrimEl.querySelectorAll('[data-option]').forEach((box) => { box.checked = !!state.settings[box.dataset.option]; });
    const size = state.settings.fontSize;
    const sheet = q('.nb-sheet');
    if (sheet) sheet.dataset.font = size;
    const preview = sq('[data-testid="nb-font-preview"]');
    if (preview) preview.dataset.font = size;
    scrimEl.querySelectorAll('[data-font-size]').forEach((b) => {
        const on = b.dataset.fontSize === size;
        b.setAttribute('aria-pressed', String(on));
        b.classList.toggle('z-on', on);
    });
}

function onSettingChange(box) {
    state.settings = { ...state.settings, [box.dataset.option]: box.checked };
    saveSettings(state.settings);
}

function showSuggestions(value) {
    const box = q('.nb-suggestions');
    if (box) box.innerHTML = NotebookComponent.renderSuggestions(suggest(value, state.source));
}

// ---------- zapis: jedna kolejka, zapis zawsze na kartkę dnia, na którym zrobiono zmianę ----------

function scheduleSave() {
    if (!state.page || state.loadedDate === null) return;
    state.pending.set(state.loadedDate, state.page);
    state.unconfirmed.set(state.loadedDate, state.page);
    setStatus('saving');
    clearTimeout(state.timer);
    state.timer = setTimeout(flush, SAVE_DELAY);
}

function flush() {
    clearTimeout(state.timer);
    state.timer = null;
    const jobs = [...state.pending].map(([date, page]) => ({ date, page }));
    state.pending.clear();
    for (const job of jobs) {
        state.inFlight++;
        state.queue = state.queue.then(() => runSave(job));
    }
    return state.queue;
}

// Status wynika ze wszystkich dni: „zapisano” dopiero, gdy żadna kartka nie czeka na potwierdzenie bazy.
function saveStatus() {
    if (state.failed.size) return 'error';
    if (state.pending.size || state.inFlight || state.unconfirmed.size) return 'saving';
    return 'ok';
}

async function runSave(job) {
    try {
        const exercises = toExercisesJson(job.page);
        // Dzień jeszcze niewczytany (np. kopia po przeładowaniu): id bierzemy z bazy, żeby nie zrobić drugiej kartki.
        if (!state.ids.has(job.date)) {
            const t = await DatabaseManager.getNotebookTraining(job.date);
            state.ids.set(job.date, t ? t.id : null);
        }
        const id = state.ids.get(job.date);
        if (!exercises.length) {
            if (id !== null) await DatabaseManager.deleteTraining(id);
            state.ids.set(job.date, null);
        } else {
            state.ids.set(job.date, await DatabaseManager.saveNotebookTraining({ id, date: job.date, exercises }));
        }
        if (state.unconfirmed.get(job.date) === job.page) state.unconfirmed.delete(job.date);
        if (state.pending.get(job.date) === job.page) state.pending.delete(job.date); // ta sama kartka już zapisana
        state.failed.delete(job.date);
    } catch (e) {
        console.warn('Zeszyt: zapis nieudany', e);
        state.failed.add(job.date);
        // Dane zostają do ponownej próby: zawsze najnowsza kartka tego dnia (starsze zadanie z kolejki
        // mogło się wywrócić już po pobraniu nowszego, więc nie wstawiamy job.page na ślepo).
        if (!state.pending.has(job.date)) state.pending.set(job.date, state.unconfirmed.get(job.date) || job.page);
    } finally {
        state.inFlight--;
        if (state.inFlight === 0) setStatus(saveStatus());
    }
}

function writeBackup() {
    try {
        const data = state.restoring ? (JSON.parse(sessionStorage.getItem(BACKUP_KEY) || 'null') || {}) : {};
        if (!state.unconfirmed.size && !Object.keys(data).length) { sessionStorage.removeItem(BACKUP_KEY); return; }
        for (const [date, page] of state.unconfirmed) data[date] = toExercisesJson(page);
        sessionStorage.setItem(BACKUP_KEY, JSON.stringify(data));
    } catch (e) { /* brak sessionStorage: zostaje zwykły zapis */ }
}

// Wgrywa kopię z poprzedniej strony (gdy zamknięcie przerwało zapis). Kopię kasuje dopiero po udanym zapisie.
async function restoreBackup() {
    let data = null;
    try { data = JSON.parse(sessionStorage.getItem(BACKUP_KEY) || 'null'); } catch (e) { data = null; }
    if (!data || typeof data !== 'object') return;
    state.restoring = true;
    const entries = Object.entries(data).filter(([date, ex]) => /^\d{4}-\d{2}-\d{2}$/.test(date) && Array.isArray(ex));
    let done = 0;
    try {
        for (const [date, exercises] of entries) {
            const t = await DatabaseManager.getNotebookTraining(date);
            if (exercises.length) await DatabaseManager.saveNotebookTraining({ id: t ? t.id : null, date, exercises });
            else if (t) await DatabaseManager.deleteTraining(t.id);
            done++;
        }
        sessionStorage.removeItem(BACKUP_KEY);
    } catch (e) {
        console.warn('Zeszyt: nie udało się wgrać kopii kartki', e);
        // Niewgrane dni trafiają do zwykłej kolejki: są widoczne na kartce, ponawiane i znów kopiowane przy pagehide.
        for (const [date, exercises] of entries.slice(done)) {
            const page = fromExercisesJson(exercises);
            state.unconfirmed.set(date, page);
            state.pending.set(date, page);
            state.failed.add(date);
        }
    } finally {
        state.restoring = false;
    }
}

// ---------- wczytywanie dnia ----------

async function load(date) {
    const seq = ++state.loadSeq;
    // Ta sama kartka w pamięci zostaje (ze szkicami serii), jeśli baza ma dokładnie to, co z niej zapisano.
    const memPage = state.loadedDate === date ? state.page : null;
    state.page = null;
    state.loadedDate = null;
    state.editing = null;
    state.menu = null;
    state.confirmDeleteId = null;
    state.date = date;
    state.seenOn = localDateStr(); // dzień, w którym zdecydowano, którą kartkę pokazać
    renderHeader();
    setBusy(true);
    if (!memPage) {
        q('.nb-list').innerHTML = '';
        q('[data-testid="nb-add-set"]').hidden = true;
    }
    await state.restorePromise;
    flush();
    // Odczyt idzie przez kolejkę zapisów: ponowiony zapis nie wstawi kartki między odczytem a ustawieniem id.
    const read = state.queue.then(async () => {
        const t = await DatabaseManager.getNotebookTraining(date);
        state.ids.set(date, t ? t.id : null);
        return t;
    });
    state.queue = read.then(() => {}, () => {});
    let training;
    let page;
    try {
        training = await read;
        if (seq !== state.loadSeq) return;
        const saved = training ? training.exercises : [];
        const unsaved = state.unconfirmed.get(date); // zapis tej kartki się nie udał: ekran pokazuje dane z pamięci, nie starsze z bazy
        if (memPage && (unsaved || JSON.stringify(toExercisesJson(memPage)) === JSON.stringify(saved))) {
            page = memPage;
        } else if (unsaved) {
            page = unsaved;
        } else {
            page = training ? fromExercisesJson(saved) : emptyPage();
            ensureIds(page);
        }
    } catch (e) {
        // Błąd odczytu albo nieczytelna kartka: nic nie nadpisujemy, stuknięcie w komunikat ponawia.
        console.warn('Zeszyt: wczytanie nieudane', e);
        if (seq === state.loadSeq) setStatus('load-error');
        return;
    }
    state.page = page;
    state.loadedDate = date;
    renderList();
    setStatus(state.failed.size ? 'error' : state.unconfirmed.size || training ? saveStatus() : '');
}

async function refreshSource() {
    try {
        state.trainings = await DatabaseManager.getTrainings();
        state.source = buildSuggestionSource(state.trainings, ExerciseCatalog);
    } catch (e) {
        state.source = buildSuggestionSource([], ExerciseCatalog);
    }
}

// Kartka, potem historia: load() najpierw zapisuje zmiany poprzedniego dnia, więc świeża historia je zawiera
// („Ostatnio …” nie pokaże starszego treningu). Po historii lista rysuje się ponownie, chyba że ktoś właśnie pisze.
function loadWithHistory(date) {
    return load(date).then(refreshSource).then(() => {
        const active = document.activeElement;
        if (state.page && !state.editing && !(active && root() && root().contains(active) && active.tagName === 'INPUT')) renderList();
    });
}

function changeDay(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return state.loadPromise;
    state.followToday = date === localDateStr();
    state.loadPromise = loadWithHistory(date);
    return state.loadPromise;
}

function enter() {
    const today = localDateStr();
    // Kartka z innego dnia (np. otwarta z historii) zostaje tylko do końca dnia, w którym ją otwarto.
    if (state.followToday || !state.date || (state.seenOn && state.seenOn !== today)) {
        state.date = today;
        state.followToday = true;
    }
    state.loadPromise = loadWithHistory(state.date);
    return state.loadPromise;
}

// ---------- edycja ----------

function commitName(raw) {
    const ed = state.editing;
    if (!ed || !state.page) return;
    state.editing = null;
    state.confirmDeleteId = null;
    const name = String(raw ?? '').trim();
    let focus = null;
    if (name && ed.id === null) {
        const id = newId();
        const r = addExercise(state.page, name, id, state.settings);
        state.page = r.page;
        state.lastExerciseId = r.exerciseId;
        // Przełącznik „Wpisuj wyniki z ostatniego treningu”: nowe ćwiczenie od razu dostaje serie z historii (bez kursora).
        const last = r.exerciseId === id && state.settings.autoFillLast && lastResult(name, state.trainings, state.loadedDate);
        const filled = last ? fillFromLast(state.page, id, last) : { changed: false };
        if (filled.changed) state.page = filled.page;
        const ex = r.page.exercises.find((e) => e.id === r.exerciseId);
        if (!filled.changed && r.setIndex >= 0 && ex) focus = { exerciseId: r.exerciseId, setIndex: r.setIndex, field: ex.sets[r.setIndex].reps === null ? 'reps' : 'weight' };
    } else if (name && (locate(state.page, ed.id) || {}).parent) {
        // Ćwiczenie w superserii: sama zmiana nazwy (nazw w bloku się nie scala).
        state.page = renameExercise(state.page, ed.id, name);
        state.lastExerciseId = ed.id;
        const ss = locate(state.page, ed.id).parent;
        if (ss.exercises.every((m) => m.name) && ss.exercises[0].sets[0] && ss.exercises[0].sets[0].reps === null) {
            focus = { exerciseId: ss.exercises[0].id, setIndex: 0, field: 'reps' };
        }
    } else if (name) {
        state.page = renameExercise(state.page, ed.id, name);
        state.lastExerciseId = (state.page.exercises.find((e) => !isSuperset(e) && sameName(e.name, name)) || {}).id ?? null;
    }
    renderList(focus);
    if (name) scheduleSave();
}

function onNumberInput(input) {
    const row = input.closest('[data-testid="nb-set"]');
    const exId = exIdFrom(row.dataset.exerciseId);
    if (!state.page || exId === undefined) return;
    const text = input.value.trim();
    const isReps = input.dataset.field === 'reps';
    const value = text === '' ? null : isReps ? parseReps(text) : parseWeight(text);
    const valid = text === '' || value !== null;
    input.classList.toggle('nb-invalid', !valid);
    if (!valid) return;
    state.page = updateSet(state.page, exId, Number(row.dataset.setIndex), { [input.dataset.field]: value });
    state.lastExerciseId = exId;
    scheduleSave();
}

function onAddSet() {
    if (!state.page || !state.page.exercises.length) return;
    const last = state.page.exercises[state.page.exercises.length - 1];
    const loc = locate(state.page, state.lastExerciseId);
    // „+ seria” w superserii dodaje rundę (serię u wszystkich ćwiczeń bloku), nie pojedynczą serię.
    const target = loc ? loc.ex : (isSuperset(last) ? last.exercises[0] : last);
    const exId = target.id;
    const parent = loc ? loc.parent : (isSuperset(last) ? last : null);
    if (parent) return onAddRound(parent.id);
    const r = addSet(state.page, exId, state.settings);
    if (r.setIndex < 0) return;
    state.page = r.page;
    state.lastExerciseId = exId;
    const set = r.page.exercises.find((e) => e.id === exId).sets[r.setIndex];
    renderList({ exerciseId: exId, setIndex: r.setIndex, field: set.reps === null ? 'reps' : 'weight' });
    scheduleSave();
}

function onAddRound(ssId) {
    if (!state.page) return;
    const r = addRound(state.page, ssId, state.settings);
    if (r.roundIndex < 0) return;
    state.page = r.page;
    const ss = state.page.exercises.find((e) => e.id === ssId);
    const first = ss.exercises[0];
    state.lastExerciseId = first.id;
    renderList({ exerciseId: first.id, setIndex: r.roundIndex, field: first.sets[r.roundIndex].reps === null ? 'reps' : 'weight' });
    scheduleSave();
}

function onAddMember(ssId) {
    if (!state.page) return;
    const id = newId();
    const r = addMember(state.page, ssId, id);
    if (!r.memberId) return;
    state.page = r.page;
    state.confirmDeleteId = null;
    state.editing = { id, value: '' }; // od razu wybór ćwiczenia
    renderList();
    scheduleSave();
}

function onDeleteSet(btn) {
    const isRound = btn.dataset.testid === 'nb-delete-round';
    const row = btn.closest('[data-testid="nb-set"]');
    const exId = exIdFrom(row.dataset.exerciseId);
    const idx = Number(row.dataset.setIndex);
    if (exId === undefined) return;
    clearTimeout(state.confirmSetTimer);
    const c = state.confirmSet;
    const resetBins = () => {
        root().querySelectorAll('.nb-del.nb-armed').forEach((b) => { b.outerHTML = NotebookComponent.setBin(false, b.dataset.testid === 'nb-delete-round'); });
        root().querySelectorAll('.nb-row-armed').forEach((x) => x.classList.remove('nb-row-armed')); // czerwonawe tło wiersza/rundy
    };
    if (!c || c.exerciseId !== exId || c.setIndex !== idx) {
        resetBins();
        state.confirmSet = { exerciseId: exId, setIndex: idx };
        (isRound ? btn.closest('.nb-round') || row : row).classList.add('nb-row-armed');
        btn.outerHTML = NotebookComponent.setBin(true, isRound);
        state.confirmSetTimer = setTimeout(() => {
            state.confirmSet = null;
            resetBins();
        }, CONFIRM_MS);
        return;
    }
    if (isRound) {
        const parent = (locate(state.page, exId) || {}).parent;
        if (!parent) return;
        state.page = removeRound(state.page, parent.id, idx);
    } else {
        state.page = removeSet(state.page, exId, idx);
    }
    renderList();
    scheduleSave();
    flush();
}

// Powrót do aplikacji (iPhone trzyma ją w pamięci nawet przez noc): po północy przejdź na nową dzisiejszą kartkę.
function onResume() {
    const el = root();
    if (!el || !state.date || !el.classList.contains('active-tab')) return;
    const today = localDateStr();
    if (state.seenOn && state.seenOn !== today) changeDay(today); // load() najpierw zapisuje zmiany starego dnia
    else renderHeader();
}

function onDeleteExercise(btn) {
    const exId = exIdFrom(btn.dataset.exerciseId);
    if (!state.page || exId === undefined) return;
    clearTimeout(state.confirmTimer);
    if (state.confirmDeleteId !== exId) {
        state.confirmDeleteId = exId;
        btn.textContent = 'Na pewno usunąć?';
        state.confirmTimer = setTimeout(() => {
            if (state.confirmDeleteId !== exId) return;
            state.confirmDeleteId = null;
            const b = q('[data-testid="nb-delete-exercise"]');
            if (b) b.innerHTML = `${NotebookIcons.trash}<span>Usuń</span>`;
        }, CONFIRM_MS);
        return;
    }
    state.confirmDeleteId = null;
    state.editing = null;
    state.page = removeExercise(state.page, exId);
    renderList();
    scheduleSave();
    flush();
}

const NO_BLUR_CLICK = new Set(['nb-add-round', 'nb-add-member', 'nb-add-set', 'nb-add-ss', 'nb-fill-all', 'nb-last-toggle', 'nb-last-chip']);

function onClick(e) {
    const t = e.target.closest('button[data-testid]') || e.target.closest('[data-testid]'); // napis w przycisku (np. nb-last w nb-last-toggle) nie przesłania przycisku
    if (!t || !(root().contains(t) || (scrimEl && scrimEl.contains(t)))) return;
    const id = t.dataset.testid;
    if (state.menu) {
        // Menu po przytrzymaniu: stuknięcie poza nim tylko je zamyka.
        if (!id.startsWith('nb-menu')) {
            state.menu = null;
            if (id !== 'nb-exercise' || Date.now() - state.longPressAt > 700) { renderList(); return; }
        }
    }
    // Przyciski pod polem nazwy nie zabierają mu fokusu (mousedown): wpisany fragment zatwierdzamy tu, przed akcją.
    if (state.editing && NO_BLUR_CLICK.has(id)) {
        const input = root().querySelector('[data-testid="nb-name-input"]');
        commitName(input ? input.value : '');
    }
    if (id === 'nb-settings') {
        setSettingsOpen(!settingsOpen());
    } else if (id === 'nb-settings-close') {
        setSettingsOpen(false, true);
    } else if (id === 'nb-settings-scrim') {
        if (e.target === t) setSettingsOpen(false, true); // zasłona, nie sam arkusz
    } else if (id === 'nb-settings-panel') {
        return; // stuknięcie w puste miejsce arkusza
    } else if (t.dataset.fontSize) {
        state.settings = { ...state.settings, fontSize: t.dataset.fontSize };
        saveSettings(state.settings);
        renderSettings();
    } else if (id === 'nb-prev' || id === 'nb-next') {
        if (state.date) changeDay(shiftDate(state.date, id === 'nb-prev' ? -1 : 1));
    } else if (id === 'nb-date') {
        try { t.showPicker(); } catch (err) { /* iOS otwiera wybór sam */ }
    } else if (id === 'nb-status') {
        if (t.dataset.kind === 'error') { setStatus('saving'); flush(); }
        else if (t.dataset.kind === 'load-error' && state.date) changeDay(state.date);
    } else if (!state.page) {
        return; // trwa wczytywanie dnia
    } else if (id === 'nb-add-exercise') {
        if (!state.editing || state.editing.id !== null) {
            state.editing = { id: null, value: '' };
            state.confirmDeleteId = null;
        }
        renderList();
    } else if (id === 'nb-add-set') {
        onAddSet();
    } else if (id === 'nb-add-ss') {
        const r = addSuperset(state.page, newId(), [newId(), newId()]);
        state.page = r.page;
        state.confirmDeleteId = null;
        // Od razu wybór ćwiczenia: B, gdy ostatnie ćwiczenie stało się A; w nowym pustym bloku — A.
        state.editing = { id: r.pickId, value: '' };
        renderList();
        scheduleSave();
    } else if (id === 'nb-add-round') {
        onAddRound(state.page.exercises.find((e) => String(e.id) === t.dataset.ssId)?.id);
    } else if (id === 'nb-add-member') {
        onAddMember(state.page.exercises.find((e) => String(e.id) === t.dataset.ssId)?.id);
    } else if (id === 'nb-fill-all' || id === 'nb-last-chip') {
        const exId = exIdFrom(t.dataset.exerciseId);
        const ex = (locate(state.page, exId) || {}).ex;
        const last = ex && lastResult(ex.name, state.trainings, state.loadedDate);
        const r = !last ? { changed: false }
            : id === 'nb-fill-all' ? fillFromLast(state.page, exId, last)
                : toggleFromLast(state.page, exId, last, Number(t.dataset.lastIndex));
        if (!r.changed) return renderList();
        state.page = r.page;
        state.lastExerciseId = exId;
        renderList();
        scheduleSave();
    } else if (id === 'nb-last-toggle') {
        const exId = exIdFrom(t.dataset.exerciseId);
        if (state.lastOpen.has(exId)) state.lastOpen.delete(exId); else state.lastOpen.add(exId);
        renderList();
    } else if (id === 'nb-pair-hint') {
        const ss = state.page.exercises.find((e) => String(e.id) === t.dataset.ssId);
        if (!ss || !isSuperset(ss)) return;
        state.editing = null; // pole nazwy B (jeśli było otwarte) nie zatwierdza pustej nazwy po wstawieniu
        state.page = renameExercise(state.page, ss.exercises[1].id, t.dataset.name);
        state.lastExerciseId = ss.exercises[0].id;
        renderList(ss.exercises[0].sets[0] && ss.exercises[0].sets[0].reps === null ? { exerciseId: ss.exercises[0].id, setIndex: 0, field: 'reps' } : null);
        scheduleSave();
    } else if (id === 'nb-menu-join') {
        const exId = exIdFrom(t.dataset.exerciseId);
        state.menu = null;
        const r = joinWithNext(state.page, exId, newId());
        state.page = r.page;
        renderList();
        if (r.supersetId) scheduleSave();
    } else if (id === 'nb-menu-change' || id === 'nb-menu-delete') {
        const exId = exIdFrom(t.dataset.exerciseId);
        const ex = (locate(state.page, exId) || {}).ex;
        state.menu = null;
        if (!ex) return;
        state.editing = { id: exId, value: ex.name };
        state.confirmDeleteId = id === 'nb-menu-delete' ? exId : null; // „Usuń”: pole z już uzbrojonym „Na pewno usunąć?”
        renderList();
    } else if (id === 'nb-delete-round') {
        onDeleteSet(t);
    } else if (id === 'nb-delete-set') {
        onDeleteSet(t);
    } else if (id === 'nb-exercise') {
        if (Date.now() - state.longPressAt < 700) return; // puszczenie palca po przytrzymaniu
        const exId = exIdFrom(t.dataset.exerciseId);
        const ex = (locate(state.page, exId) || {}).ex;
        if (!ex) return;
        state.editing = { id: exId, value: ex.name };
        state.confirmDeleteId = null;
        renderList();
    } else if (id === 'nb-delete-exercise') {
        onDeleteExercise(t);
    } else if (id === 'nb-suggestion') {
        commitName(t.dataset.name);
    }
}

function onKeyDown(e) {
    const id = e.target.dataset && e.target.dataset.testid;
    if (e.key === 'Enter' && id === 'nb-name-input') {
        e.preventDefault();
        commitName(e.target.value);
    } else if (e.key === 'Escape' && state.menu) {
        state.menu = null;
        renderList();
    } else if (e.key === 'Escape' && id === 'nb-name-input') {
        state.editing = null;
        renderList();
    } else if (e.key === 'Enter' && id === 'nb-reps') {
        e.preventDefault();
        e.target.closest('[data-testid="nb-set"]').querySelector('[data-field="weight"]').focus();
    } else if (e.key === 'Enter' && id === 'nb-weight') {
        e.preventDefault();
        e.target.blur();
    }
}

export const NotebookUI = {
    init: () => {
        const el = root();
        if (!el) return;
        el.innerHTML = NotebookComponent.render();
        if (scrimEl) scrimEl.remove(); // ponowne init (testy): bez drugiej zasłony w <body>
        scrimEl = el.querySelector('[data-testid="nb-settings-scrim"]');
        document.body.appendChild(scrimEl);
        scrimEl.addEventListener('click', onClick);
        scrimEl.addEventListener('change', (e) => { if (e.target.dataset.option) onSettingChange(e.target); });
        state.settings = loadSettings();
        renderSettings();

        el.addEventListener('click', onClick);
        el.addEventListener('keydown', onKeyDown);
        // Przytrzymanie nazwy zwykłego ćwiczenia (nie bloku) otwiera menu z „Połącz z następnym w superserię”.
        let press = null;
        const cancelPress = () => { if (press) { clearTimeout(press.timer); press = null; } };
        el.addEventListener('pointerdown', (e) => {
            const b = e.target.closest('[data-testid="nb-exercise"]');
            cancelPress();
            if (!b || !state.page || state.editing) return;
            const exId = exIdFrom(b.dataset.exerciseId);
            const loc = locate(state.page, exId);
            if (!loc || loc.parent) return;
            press = { x: e.clientX, y: e.clientY, timer: setTimeout(() => {
                press = null;
                const i = state.page.exercises.findIndex((x) => x.id === exId);
                const nextEx = state.page.exercises[i + 1];
                state.menu = { exerciseId: exId, canJoin: !!nextEx && !isSuperset(nextEx) };
                state.longPressAt = Date.now();
                renderList();
            }, LONG_PRESS_MS) };
        });
        el.addEventListener('pointermove', (e) => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) cancelPress(); });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => el.addEventListener(n, cancelPress));
        el.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-testid="nb-exercise"]')) e.preventDefault(); });
        // Stuknięcie w podpowiedź, „Usuń” lub „Ostatnio w parze” nie zabiera fokusu polu (inaczej blur zatwierdziłby wpisany
        // fragment, przerysował kartkę i schował klawiaturę, a click nie trafiłby w nowy przycisk: zgłoszenie 38).
        el.addEventListener('mousedown', (e) => {
            if (e.target.closest('[data-testid="nb-suggestion"], [data-testid="nb-delete-exercise"], [data-testid="nb-pair-hint"], [data-testid="nb-add-round"], [data-testid="nb-add-member"], [data-testid="nb-add-set"], [data-testid="nb-add-ss"], [data-testid="nb-fill-all"], [data-testid="nb-last-toggle"], [data-testid="nb-last-chip"]')) e.preventDefault();
        });
        el.addEventListener('input', (e) => {
            const id = e.target.dataset.testid;
            if (id === 'nb-name-input' && state.editing) {
                state.editing.value = e.target.value;
                showSuggestions(e.target.value);
            } else if (id === 'nb-reps' || id === 'nb-weight') {
                onNumberInput(e.target);
            }
        });
        el.addEventListener('change', (e) => {
            const id = e.target.dataset.testid;
            if (id === 'nb-reps' || id === 'nb-weight') flush();
            else if (id === 'nb-date') changeDay(e.target.value);
            else if (e.target.dataset.option) onSettingChange(e.target);
        });
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', onViewportChange);
            window.visualViewport.addEventListener('scroll', onViewportChange);
        }
        // wyglad/klawiatura.js poprawił stan klawiatury bez zdarzenia visualViewport (iOS 26 przy zmianie pola).
        window.addEventListener('ukis-klawiatura', onViewportChange);
        el.addEventListener('focusin', (e) => {
            // Klawiatura wysuwa się chwilę po fokusie: poprawiamy od razu i po jej animacji (resize też to zrobi).
            const t = e.target;
            requestAnimationFrame(() => keepVisible(t));
            setTimeout(() => keepVisible(t), 300);
            const row = e.target.closest('[data-testid="nb-set"]');
            if (row && exIdFrom(row.dataset.exerciseId) !== undefined) state.lastExerciseId = exIdFrom(row.dataset.exerciseId);
        });
        el.addEventListener('focusout', (e) => {
            if (e.target.dataset.testid !== 'nb-name-input' || !e.target.isConnected) return;
            const rel = e.relatedTarget;
            if (rel && rel.closest && rel.closest('.nb-name-row')) return;
            commitName(e.target.value);
        });

        // Arkusz ustawień: Escape zamyka tylko arkusz (nie anuluje np. wpisywanej nazwy ćwiczenia), Tab zostaje w środku.
        document.addEventListener('keydown', (e) => {
            if (!settingsOpen()) return;
            if (e.key === 'Escape') {
                setSettingsOpen(false, true);
                e.stopPropagation();
            } else if (e.key === 'Tab') {
                trapFocus(e);
            }
        }, true);

        document.addEventListener('tabChanged', (e) => {
            setSettingsOpen(false);
            if (e.detail && e.detail.tab === TAB) enter();
        });
        // Zapis przed zamknięciem / schowaniem aplikacji (iPhone: przełączenie aplikacji, zablokowanie ekranu).
        window.addEventListener('pagehide', () => { flush(); writeBackup(); });
        window.addEventListener('pageshow', (e) => {
            if (e.persisted) { try { sessionStorage.removeItem(BACKUP_KEY); } catch (err) { /* nic */ } }
            onResume();
        });
        state.restorePromise = restoreBackup();
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') flush();
            else onResume();
        });
    },

    openDay: async (date) => {
        state.date = date;
        state.followToday = date === localDateStr();
        state.seenOn = localDateStr(); // wybrany dzień wygrywa z regułą „nowy dzień → dzisiejsza kartka” w enter()
        if (window.switchTab) window.switchTab(TAB);
        else enter();
        await state.loadPromise;
    },

    flush: () => flush(),
};
