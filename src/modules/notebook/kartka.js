// wyglad: zar
// Kartka Zeszytu: stan, zdarzenia i zapis (HTML w components/NotebookComponent.js). Jedna kartka dla wszystkich:
// „mój dziennik” (NotebookUI.js, baza aplikacji) i Zeszyt klienta w Strefie trenera (trainer/ui/zeszytScreen.js, sejf).
// Skąd czytać i dokąd pisać, mówi źródło danych (zrodlo), zawsze w formacie zapisu Zeszytu (exercises jak w treningach):
//   wczytaj(data) → { id, exercises, niezapisane? } | null (niezapisane: źródło ma tę kartkę, ale baza jej jeszcze nie
//            przyjęła, więc kartka od razu ponawia zapis i pokazuje jego wynik)    zapisz({ id, date, exercises }) → id    usun(id)
//   historia() → [{ id, date, exercises }] (podpowiedzi nazw, „Ostatnio”, para do superserii)
//   daty?() → klucze stron po kolei (RRRR-MM-DD albo RRRR-MM-DD~coś, gdy jednego dnia jest kilka stron): strzałki
//            skaczą po nich (bez wyboru dnia z kalendarza)    etykieta?(klucz) → napis nad kartką
//   pytacPrzedEdycja?(klucz) → true: przed pierwszą zmianą na tej stronie zapytajOEdycje(klucz) → Promise<boolean>
//   nazwa?: tytuł „Zeszyt · <nazwa>”
//   miejsce?: 'zeszyt' | 'klient' → stoper cardio (cardio/stoper.js) działa w tym miejscu; bez miejsca nie ma stopera
//   zapiszCzas?({ strona, cwiczenie, sek }) → czas ze stopera dla ćwiczenia spoza wczytanej kartki (udany:
//            stoper o nim zapomina; błąd: czas czeka na następną próbę)
//   poStarcie?(cwiczenie) → stoper tego ćwiczenia właśnie włączono na kartce
//   puste?(klucz) → true: kartka z planem, zapis ma też puste serie i ćwiczenia bez wpisów (zapisz dostaje je z reps: null);
//            wczytaj może wtedy dać { id: null, exercises }: kartkę z planu, której jeszcze nie zapisano
//   plan?(klucz, ćwiczenie) → { tekst, uwaga, hints: [{ reps, weight }] } | null: wiersz planu pod nazwą i szare podpowiedzi serii
//   kopia?: true → kopia niezapisanych kartek w sessionStorage na czas przeładowania (tylko „mój dziennik”)
import { NotebookComponent, NotebookIcons } from '../../components/NotebookComponent.js';
import { ExerciseCatalog } from '../../data/ExerciseCatalog.js';
import {
    emptyPage, sameName, fillFromLast, toggleFromLast, isLastOn, addExercise, addSet, updateSet, removeSet, renameExercise, removeExercise,
    isSuperset, isCardio, setCardio, locate, addSuperset, addRound, addMember, removeMember, removeRound, joinWithNext,
    parseReps, parseWeight, toExercisesJson, fromExercisesJson, zmienNazwyCwiczen, localDateStr, shiftDate, formatDayLabel,
} from './notebookModel.js';
import { buildSuggestionSource, suggest, lastPartner, lastResult, lastCardio, formatLastDay, formatChip, formatWeight } from './exerciseSuggest.js';
import * as stoper from '../cardio/stoper.js';
import { bladCzasu, czasZPol, polaCzasu, zlePolaCzasu } from '../cardio/cardio.js';
import { areAntagonists } from '../../data/exerciseTraits.js';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from './notebookSettings.js';
import { wysokoscKlawiatury, widocznaCzesc } from '../wyglad/klawiatura.js';

const SAVE_DELAY = 400;
const CONFIRM_MS = 3000;
const LONG_PRESS_MS = 500; // przytrzymanie nazwy ćwiczenia otwiera menu („Połącz z następnym w superserię”)
// Kopia niepotwierdzonych zapisów na czas przeładowania strony (sessionStorage, nie localStorage):
// przy zamykaniu strony przeglądarka zatrzymuje wątek bazy, zanim ten dopisze plik, więc zapis
// wysłany z `pagehide` mógłby przepaść. Kopię zapisujemy synchronicznie i wgrywamy przy starcie.
export const BACKUP_KEY = 'ukis.bodybuild.zeszyt.niezapisane';
const KB_MARGIN = 16; // zapas nad klawiaturą
const NO_BLUR_CLICK = new Set(['nb-add-set', 'nb-add-ss', 'nb-fill-all', 'nb-last-toggle', 'nb-last-chip', 'nb-cardio-start', 'nb-cardio-stop']);
const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

const CARDIO_FIELDS = new Set(['nb-cardio-min', 'nb-cardio-sek']);
const EDIT_FIELDS = new Set(['nb-reps', 'nb-weight', ...CARDIO_FIELDS]); // pola wyników: pytanie o zgodę i zapis po zmianie

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---------- klawiatura ekranowa: pomocnicze (bez stanu kartki) ----------
// iOS Safari (PWA) nie zmniejsza układu strony, gdy wysuwa się klawiatura: maleje tylko visualViewport, a iOS
// przesuwa widoczną część do pola z fokusem (offsetTop). Na telefonie wyglad/klawiatura.js dosuwa wtedy całą
// aplikację do widocznej części, więc przewijany obszar kończy się nad klawiaturą. Wysokość klawiatury liczymy
// bez tego przesunięcia (dawniej je odejmowaliśmy: po przesunięciu Zeszyt „gubił” klawiaturę i skakał przy
// wpisywaniu, zgłoszenie 10.12). Android Chrome zwykle zmniejsza okno (wtedy klawiatury nie widać w visualViewport,
// a przewinięcie robi przeglądarka; nasza korekta działa tylko, gdy pole nadal wystaje).

// Element, który faktycznie się przewija (telefon: .tab-content-wrapper, Strefa trenera: .tz-main, komputer: też on albo strona).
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

// Ile klawiatura zasłania z przewijanego obszaru Zeszytu: tyle dopełnienia pod listą, żeby ostatni wiersz dało się
// przewinąć nad nią. Na telefonie zwykle 0 (aplikacja kończy się nad klawiaturą), na szerszym ekranie bywa więcej.
function keyboardOverlap(sheet) {
    if (!wysokoscKlawiatury()) return 0;
    const scroller = scrollBox(sheet);
    const scrollerBottom = isPage(scroller) ? window.innerHeight : scroller.getBoundingClientRect().bottom;
    return Math.max(0, Math.round(scrollerBottom - widocznaCzesc().dol));
}

// opcje: { sygnal (AbortSignal: odpina nasłuchy globalne), widoczna() (czy kartkę widać; domyślnie: korzeń ma klasę
// active-tab), sledzDzis (domyślnie true: po północy i po powrocie dzisiejsza kartka), idp (przedrostek id w arkuszu
// ustawień), poZmianieDnia(data), dodatekNaglowka (element obok tytułu „Zeszyt · …”) }
export function utworzKartke(korzen, zrodlo, opcje = {}) {
    const sledzDzis = opcje.sledzDzis !== false;
    const widoczna = opcje.widoczna || (() => korzen.classList.contains('active-tab'));
    const zycie = new AbortController();
    if (opcje.sygnal) {
        if (opcje.sygnal.aborted) zycie.abort();
        else opcje.sygnal.addEventListener('abort', () => zycie.abort(), { once: true });
    }
    const sygnal = zycie.signal;
    const na = { signal: sygnal };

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
        badTimes: new Map(),   // id cardio → { min, sek, sec }: teksty pól ze złą wartością i czas ćwiczenia z chwili wpisu (badTime)
        lastOpen: new Set(),   // id ćwiczeń, których karta „Ostatnio” jest rozwinięta (tylko w pamięci, domyślnie zwinięta)
        confirmSet: null,      // { exerciseId, setIndex } — kosz serii uzbrojony pierwszym stuknięciem
        confirmSetTimer: null,
        confirmMemberId: null, // kosz ćwiczenia w superserii uzbrojony pierwszym stuknięciem
        confirmMemberTimer: null,
        seenOn: null,          // lokalna data (dziś) z chwili ostatniego wczytania kartki
        lastExerciseId: null,  // „+ seria” dotyczy ostatnio edytowanego ćwiczenia
        source: null,          // źródło podpowiedzi nazw
        pending: new Map(),    // dzień -> kartka czekająca na zapis (osobno dla każdego dnia)
        unconfirmed: new Map(), // dzień -> najnowsza kartka jeszcze niepotwierdzona przez źródło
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

    const q = (sel) => korzen.querySelector(sel);
    // Klucz strony to data albo „data~coś” (kilka stron jednego dnia); dzień to zawsze pierwsze 10 znaków.
    const trybKartki = (key) => ({ puste: !!zrodlo.puste?.(key) }); // trening z planu: puste serie też są w zapisie
    const doZapisu = (key, page) => toExercisesJson(page, trybKartki(key));
    const dayOf = (key) => String(key || '').slice(0, 10);
    // Strona, na której pierwsza zmiana wymaga zgody (np. wcześniejszy trening klienta), dopóki jej nie udzielono.
    const unlocked = new Set();
    const locked = (key = state.loadedDate) => !!(key && zrodlo.pytacPrzedEdycja && zrodlo.pytacPrzedEdycja(key) && !unlocked.has(key));
    let asking = false;
    async function askToEdit() {
        const key = state.loadedDate;
        if (!locked(key)) return true;
        if (asking) return false;
        asking = true;
        try {
            const ok = await zrodlo.zapytajOEdycje(key);
            if (ok && state.loadedDate === key) unlocked.add(key);
            return !!ok && state.loadedDate === key;
        } catch (e) {
            return false;
        } finally {
            asking = false;
        }
    }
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
            if (isSuperset(e) || isCardio(e) || !e.name) continue;
            const last = lastResult(e.name, state.trainings, dayOf(state.loadedDate));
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

    // Plan pod nazwą ćwiczenia i szare podpowiedzi z planu (kartka z treningiem z planu klienta).
    function planInfo() {
        const out = {};
        const plan = state.page && state.loadedDate ? zrodlo.plan?.(state.loadedDate) : null; // raz na rysowanie
        if (!plan) return out;
        for (const e of state.page.exercises) {
            for (const m of isSuperset(e) ? e.exercises : [e]) {
                const info = plan(m);
                if (info) out[m.id] = info;
            }
        }
        return out;
    }

    // Dane wiersza cardio: miejsce i czas stopera oraz podpowiedź z ostatniego treningu (zamiast karty „Ostatnio”).
    function cardioView(ex) {
        const last = lastCardio(ex.name, state.trainings, dayOf(state.loadedDate));
        return { miejsce: zrodlo.miejsce, liveSec: ex.biegnie ? stoper.sekundy() : 0, hint: last ? polaCzasu(last.sec) : undefined, zle: badTime(ex) };
    }

    // Teksty pól czasu ze złą wartością, jeszcze niepoprawione: { min, sek }. Czas, który przyszedł ze stopera, je unieważnia.
    function badTime(ex) {
        const bad = state.badTimes.get(ex.id);
        return bad && !ex.biegnie && bad.sec === ex.sec ? bad : null;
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

    // Sąsiednia strona dla strzałek: bez listy o jeden dzień, z listą następna albo poprzednia strona (null: brak).
    function neighbour(dir) {
        if (!state.date) return null;
        if (!zrodlo.daty) return shiftDate(state.date, dir);
        const list = zrodlo.daty() || [];
        const i = list.indexOf(state.date);
        if (i >= 0) return list[i + dir] || null;
        return dir < 0 ? [...list].reverse().find((d) => d < state.date) || null : list.find((d) => d > state.date) || null;
    }

    function renderHeader() {
        q('[data-testid="nb-day-label"]').textContent = zrodlo.etykieta ? zrodlo.etykieta(state.date) : formatDayLabel(state.date, localDateStr());
        const input = q('[data-testid="nb-date"]');
        input.value = dayOf(state.date);
        if (zrodlo.daty) {
            input.hidden = true; // dni z listy (np. treningi klienta): wybór z kalendarza dałby pustą stronę
            q('[data-testid="nb-prev"]').disabled = !neighbour(-1);
            q('[data-testid="nb-next"]').disabled = !neighbour(1);
        }
    }

    function setBusy(busy) {
        q('[data-testid="nb-add-exercise"]').disabled = busy;
        q('[data-testid="nb-add-set"]').disabled = busy;
        q('[data-testid="nb-add-ss"]').disabled = busy;
    }

    function renderList(focus = null) {
        clearTimeout(state.confirmSetTimer);
        clearTimeout(state.confirmMemberTimer);
        state.confirmMemberId = null;
        state.confirmSet = null; // po każdej zmianie listy indeksy serii mogą się przesunąć
        q('.nb-list').innerHTML = NotebookComponent.renderSheet({ ...state, isToday: dayOf(state.loadedDate) === localDateStr(), hints: pairHints(), lasts: lastResults(), plans: planInfo(), cardioView });
        showAddSet();
        setBusy(!state.page);
        if (state.editing) {
            const input = q('[data-testid="nb-name-input"]');
            input.focus();
            input.setSelectionRange(input.value.length, input.value.length);
            showSuggestions(input.value);
            keepVisible(input);
        } else if (focus) {
            const row = focus.field === 'min' ? cardioRowOf(focus.exerciseId) : [...korzen.querySelectorAll('[data-testid="nb-set"]')]
                .find((r) => r.dataset.exerciseId === String(focus.exerciseId) && r.dataset.setIndex === String(focus.setIndex));
            const input = row && row.querySelector(focus.field === 'min' ? '[data-testid="nb-cardio-min"]' : `[data-field="${focus.field}"]`);
            if (input) {
                input.focus();
                keepVisible(input);
            }
        }
    }

    const cardioRowOf = (exId) => [...korzen.querySelectorAll('[data-testid="nb-cardio"]')].find((r) => r.dataset.exerciseId === String(exId));

    // „+ seria” tylko wtedy, gdy ma czego dotyczyć (cardio nie ma serii).
    function showAddSet() {
        const target = addSetTarget();
        q('[data-testid="nb-add-set"]').hidden = !target || isCardio(target);
    }

    function keepVisible(input) {
        const el = input && input.isConnected ? input : document.activeElement;
        if (!el || !korzen.isConnected || !korzen.contains(el) || !/^(INPUT|TEXTAREA)$/.test(el.tagName)) return;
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
        // Pole w ostatnim wierszu kartki (nowa seria, nowe ćwiczenie): także przyciski „+ seria / + ćwiczenie / + SS” pod nim,
        // inaczej z klawiaturą zostają ucięte pod krawędzią ekranu, aż użytkownik przesunie kartkę palcem (zgłoszenie 52,
        // symulator iOS 27.2). Nigdy kosztem samego pola: jego góra zostaje w widocznej części.
        const actions = q('.nb-actions');
        const fields = korzen.querySelectorAll('.nb-list input, .nb-list textarea');
        if (actions && fields.length && fields[fields.length - 1].closest('.nb-row') === el.closest('.nb-row')) {
            const more = Math.min(actions.getBoundingClientRect().bottom - limit, inputRect.top - topEdge);
            delta = Math.max(delta, more);
        }
        if (delta <= 0) {
            if (inputRect.top < topEdge) delta = inputRect.top - topEdge;
            else return;
        }
        scroller.scrollTop += delta;
    }

    let lastKb = 0;
    function onViewportChange() {
        const sheet = korzen.isConnected && q('.nb-sheet');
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
    const sq = (sel) => (scrimEl ? scrimEl.querySelector(sel) : null);
    const settingsPanel = () => sq('[data-testid="nb-settings-panel"]');
    const settingsOpen = () => !!scrimEl && !scrimEl.hidden;

    // returnFocus: zamknięcie przez użytkownika (Escape, „Zamknij”, zasłona) oddaje fokus kołu zębatemu, także w Safari,
    // gdzie kliknięty przycisk nie dostaje fokusu.
    function setSettingsOpen(open, returnFocus = false) {
        const gear = q('[data-testid="nb-settings"]');
        if (!scrimEl || !gear) return;
        if (!open && !scrimEl.hidden && (returnFocus || scrimEl.contains(document.activeElement))) gear.focus(); // fokus nie ginie razem z arkuszem
        scrimEl.hidden = !open;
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
        queueSave(state.loadedDate, state.page);
    }

    function queueSave(date, page) {
        state.pending.set(date, page);
        state.unconfirmed.set(date, page);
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

    // Status wynika ze wszystkich dni: „zapisano” dopiero, gdy żadna kartka nie czeka na potwierdzenie źródła.
    function saveStatus() {
        if (state.failed.size) return 'error';
        if (state.pending.size || state.inFlight || state.unconfirmed.size) return 'saving';
        return 'ok';
    }

    async function runSave(job) {
        try {
            const exercises = doZapisu(job.date, job.page);
            // Dzień jeszcze niewczytany (np. kopia po przeładowaniu): id bierzemy ze źródła, żeby nie zrobić drugiej kartki.
            if (!state.ids.has(job.date)) {
                const t = await zrodlo.wczytaj(job.date);
                state.ids.set(job.date, t ? t.id : null);
            }
            const id = state.ids.get(job.date);
            if (!exercises.length) {
                if (id !== null) await zrodlo.usun(id);
                state.ids.set(job.date, null);
            } else {
                state.ids.set(job.date, await zrodlo.zapisz({ id, date: job.date, exercises }));
            }
            if (state.unconfirmed.get(job.date) === job.page) state.unconfirmed.delete(job.date);
            if (state.pending.get(job.date) === job.page) state.pending.delete(job.date); // ta sama kartka już zapisana
            state.failed.delete(job.date);
            releaseTimes(job.date, job.page);
        } catch (e) {
            console.warn('Zeszyt: zapis nieudany', e);
            state.failed.add(job.date);
            if (sygnal.aborted && !zrodlo.kopia) return; // ekranu już nie ma, a kartkę przejęło źródło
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
                const t = await zrodlo.wczytaj(date);
                if (exercises.length) await zrodlo.zapisz({ id: t ? t.id : null, date, exercises });
                else if (t) await zrodlo.usun(t.id);
                releaseTimes(date, fromExercisesJson(exercises));
                done++;
            }
            sessionStorage.removeItem(BACKUP_KEY);
        } catch (e) {
            console.warn('Zeszyt: nie udało się wgrać kopii kartki', e);
            // Niewgrane dni trafiają do zwykłej kolejki: są widoczne na kartce, ponawiane i znów kopiowane przy pagehide.
            for (const [date, exercises] of entries.slice(done)) {
                const page = fromExercisesJson(exercises, trybKartki(date));
                state.unconfirmed.set(date, page);
                state.pending.set(date, page);
                state.failed.add(date);
            }
        } finally {
            state.restoring = false;
        }
    }

    // ---------- stoper cardio (cardio/stoper.js): jeden na całą aplikację, tu tylko ćwiczenia tego źródła ----------

    const stoperRef = (exId, key) => ({ miejsce: zrodlo.miejsce, strona: zrodlo.miejsce === 'zeszyt' ? key : null, cwiczenie: String(exId) });
    const isRunning = (exId, key = state.loadedDate) => !!zrodlo.miejsce && stoper.czyDziala(stoperRef(exId, key));

    // Własny start i stop ogłaszają zmianę, zanim kartka ma komplet danych: wtedy nasłuch milczy.
    let ownChange = false;
    function quietly(fn) {
        ownChange = true;
        try { return fn(); } finally { ownChange = false; }
    }

    // Kartka z `biegnie` tylko przy ćwiczeniu, którego stoper teraz działa.
    function markRunning(page, key) {
        return page.exercises.filter(isCardio).reduce((p, e) => {
            const biegnie = isRunning(e.id, key);
            return !!e.biegnie === biegnie ? p : setCardio(p, e.id, { biegnie });
        }, page);
    }

    // Kartka jest zapisana: stoper może zapomnieć czasy, które na niej są. Inny czas tego samego ćwiczenia czeka dalej.
    function releaseTimes(key, page) {
        if (!zrodlo.miejsce) return;
        for (const ex of page.exercises.filter(isCardio)) stoper.odebrano({ ...stoperRef(ex.id, key), sek: ex.sec });
    }

    const timedOn = (page, w) => !!page && page.exercises.find((e) => isCardio(e) && String(e.id) === w.cwiczenie);

    // Dzień kartki w pamięci (wczytanej albo jeszcze niezapisanej), na której jest ćwiczenie z czekającym czasem.
    function pageKeyOf(w) {
        const pages = new Map(state.unconfirmed);
        if (state.page) pages.set(state.loadedDate, state.page);
        for (const [key, page] of pages) {
            if ((w.strona === null || w.strona === key) && timedOn(page, w)) return key;
        }
        return null;
    }

    // Czasy, które czekają w stoperze: na kartkę w pamięci od razu, na pozostałe przez źródło.
    // Stoper zapomina o nich dopiero po udanym zapisie (runSave, saveTimeElsewhere).
    // save: false → tylko na kartkę: ta karta przeglądarki może mieć starszą kopię dnia, więc sama z siebie jej nie zapisuje.
    function receiveTimes(save = true) {
        if (!zrodlo.miejsce || state.restoring) return;
        for (const w of stoper.czekajace(zrodlo.miejsce)) {
            const key = pageKeyOf(w);
            if (key === null) {
                if (save && zrodlo.zapiszCzas) saveTimeElsewhere(w);
                continue;
            }
            const unsaved = state.unconfirmed.get(key);
            const loaded = key === state.loadedDate;
            const page = loaded ? state.page : unsaved;
            const ex = timedOn(page, w);
            const next = setCardio(page, ex.id, { sec: w.sek, biegnie: isRunning(ex.id, key) });
            if (loaded) state.page = next;
            if (timedOn(unsaved, w)?.sec === w.sek) continue; // ta kartka już czeka na zapis z tym czasem
            if (save) {
                queueSave(key, next);
            } else if (state.pending.has(key)) {
                // Ta kartka i tak czeka na (ponowny) zapis: nie może cofnąć czasu z drugiej karty.
                state.pending.set(key, next);
                state.unconfirmed.set(key, next);
            }
        }
        if (save) flush();
    }

    function saveTimeElsewhere(w) {
        flush();
        state.queue = state.queue.then(async () => {
            const waiting = stoper.czekajace(w.miejsce).find((x) => x.strona === w.strona && x.cwiczenie === w.cwiczenie);
            if (!waiting) return; // zapisany w międzyczasie
            try {
                await zrodlo.zapiszCzas(waiting);
                stoper.odebrano(waiting);
            } catch (e) {
                console.warn('Zeszyt: czas ze stopera niezapisany, czeka na następną próbę', e);
            }
        });
    }

    // Stan stopera na kartkę; rysuje tylko zmienione wiersze cardio, więc nie zabiera kursora z innych pól.
    // before: kartka sprzed zmiany. save: jak w receiveTimes.
    function updateStopwatch(before = state.page, save = true) {
        receiveTimes(save);
        if (!state.page) return;
        state.page = markRunning(state.page, state.loadedDate);
        for (const ex of state.page.exercises.filter(isCardio)) {
            const old = (locate(before, ex.id) || {}).ex;
            const row = cardioRowOf(ex.id);
            if (!row || (old && old.sec === ex.sec && !!old.biegnie === !!ex.biegnie)) continue;
            const hadFocus = row.contains(document.activeElement);
            row.outerHTML = NotebookComponent.cardioRow(ex, cardioView(ex));
            if (hadFocus) cardioRowOf(ex.id).querySelector('button')?.focus({ preventScroll: true });
        }
        showAddSet();
    }

    function onCardioStart(exId) {
        const before = state.page;
        const ex = (locate(before, exId) || {}).ex;
        if (!zrodlo.miejsce || !isCardio(ex)) return;
        const invalid = cardioRowOf(exId)?.querySelector('.nb-invalid');
        if (invalid) { invalid.focus(); return; } // stoper doliczałby do innego czasu, niż widać w polach
        receiveTimes(false); // czas z drugiej karty mógł jeszcze tu nie dotrzeć, a stoper ma liczyć od niego
        state.page = setCardio(state.page, exId, { biegnie: true });
        quietly(() => stoper.start(stoperRef(exId, state.loadedDate), locate(state.page, exId).ex.sec ?? 0));
        zrodlo.poStarcie?.(String(exId));
        saveStopwatch(before, exId);
    }

    // Zatrzymuje stoper ćwiczenia z wczytanej kartki i wpisuje jego czas (nic nie robi, gdy taki stoper nie działa).
    function stopCardio(teraz = Date.now()) {
        const before = state.page;
        const ex = before && before.exercises.find((e) => isCardio(e) && isRunning(e.id));
        if (!ex) return;
        const entry = quietly(() => stoper.stop(teraz));
        state.page = setCardio(before, ex.id, { sec: entry.sek, biegnie: false });
        saveStopwatch(before, ex.id);
    }

    function saveStopwatch(before, exId) {
        state.lastExerciseId = exId;
        scheduleSave();
        updateStopwatch(before);
        flush(); // od razu: aplikacja może zostać zamknięta z działającym stoperem
    }

    // ---------- wczytywanie dnia ----------

    async function load(date) {
        const seq = ++state.loadSeq;
        // Ta sama kartka w pamięci zostaje (ze szkicami serii), jeśli źródło ma dokładnie to, co z niej zapisano.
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
        if (opcje.poZmianieDnia) opcje.poZmianieDnia(date);
        await state.restorePromise;
        flush();
        // Odczyt idzie przez kolejkę zapisów: ponowiony zapis nie wstawi kartki między odczytem a ustawieniem id.
        const read = state.queue.then(async () => {
            const t = await zrodlo.wczytaj(date);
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
            const unsaved = state.unconfirmed.get(date); // zapis tej kartki się nie udał: ekran pokazuje dane z pamięci, nie starsze ze źródła
            if (unsaved) {
                page = unsaved;
            } else if (memPage && JSON.stringify(doZapisu(date, memPage)) === JSON.stringify(saved)) {
                page = memPage;
            } else {
                page = training ? fromExercisesJson(saved, trybKartki(date)) : emptyPage();
                ensureIds(page);
            }
        } catch (e) {
            // Błąd odczytu albo nieczytelna kartka: nic nie nadpisujemy, stuknięcie w komunikat ponawia.
            console.warn('Zeszyt: wczytanie nieudane', e);
            if (seq === state.loadSeq) setStatus('load-error');
            return;
        }
        state.badTimes.clear();
        state.page = markRunning(page, date);
        state.loadedDate = date;
        receiveTimes();
        if (training?.niezapisane && !state.unconfirmed.has(date)) {
            queueSave(date, state.page);
            flush();
        }
        renderList();
        setStatus(state.failed.size ? 'error' : state.unconfirmed.size || (training && training.id !== null) ? saveStatus() : '');
    }

    async function refreshSource() {
        try {
            state.trainings = await zrodlo.historia();
            state.source = buildSuggestionSource(state.trainings, ExerciseCatalog);
        } catch (e) {
            state.source = buildSuggestionSource([], ExerciseCatalog);
        }
    }

    // Kartka, potem historia: load() najpierw zapisuje zmiany poprzedniego dnia, więc świeża historia je zawiera
    // („Ostatnio …” nie pokaże starszego treningu). Po historii lista rysuje się ponownie, chyba że ktoś właśnie pisze.
    function loadWithHistory(date) {
        return load(date).then(refreshSource).then(renderIfIdle);
    }

    const isTyping = () => {
        const active = document.activeElement;
        return !!state.editing || !!(active && korzen.contains(active) && active.tagName === 'INPUT');
    };
    function renderIfIdle() {
        if (state.page && !isTyping()) renderList();
    }

    // ---------- zmiana nazw ćwiczeń z zewnątrz (Asystent Mapowania w Serwisie) ----------

    // mapa: Map stara nazwa → nowa; zapis(): zmienia nazwy w źródle. Zapis idzie przez kolejkę kartki, więc nie miesza się
    // z jej zapisami, a kartki w pamięci (także ze szkicami i niezapisane) mają nowe nazwy, zanim zapiszą się znowu.
    async function zmienNazwy(mapa, zapis) {
        await state.restorePromise;
        let loading;
        do {
            loading = state.loadPromise;
            await loading;
            await flush();
        } while (loading !== state.loadPromise);

        const rename = (page) => {
            const exercises = zmienNazwyCwiczen(page.exercises, mapa);
            const extra = page.extra && zmienNazwyCwiczen(page.extra, mapa);
            return exercises === page.exercises && extra === page.extra ? page : { ...page, exercises, ...(extra ? { extra } : {}) };
        };
        // Najpierw niezapisane kartki: ta wczytana może być jedną z nich i ma zostać tym samym obiektem.
        const unsaved = [...state.unconfirmed].map(([date, page]) => ({ date, page, next: rename(page) })).filter((u) => u.next !== u.page);
        const before = state.page;
        if (before) state.page = (unsaved.find((u) => u.page === before) || {}).next || rename(before);
        for (const { date, next } of unsaved) queueSave(date, next);
        if (state.page !== before) showNewNames(mapa);
        flush();
        const saved = state.queue.then(zapis);
        state.queue = saved.then(() => {}, () => {});
        const count = await saved;
        await refreshSource(); // „Ostatnio” i podpowiedzi pod nowymi nazwami
        renderIfIdle();
        return count;
    }

    // Nowe nazwy na ekranie. Gdy ktoś właśnie pisze, zmieniamy same napisy: kursor i wpisywany tekst zostają.
    function showNewNames(mapa) {
        if (!isTyping()) { renderList(); return; }
        korzen.querySelectorAll('[data-testid="nb-exercise"]').forEach((b) => {
            const loc = locate(state.page, exIdFrom(b.dataset.exerciseId));
            if (loc && loc.ex.name) b.textContent = loc.ex.name;
        });
        // Otwarte pole z niezmienioną starą nazwą ćwiczenia: zatwierdzenie nie może jej przywrócić.
        const input = q('[data-testid="nb-name-input"]');
        if (input && state.editing && state.editing.id !== null && mapa.has(input.value)) {
            state.editing.value = mapa.get(input.value);
            input.value = state.editing.value;
        }
    }

    function changeDay(date) {
        // Dzień RRRR-MM-DD; przy liście stron (daty()) także klucz z tej listy.
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') && !(zrodlo.daty && (zrodlo.daty() || []).includes(date))) return state.loadPromise;
        state.followToday = date === localDateStr();
        state.loadPromise = loadWithHistory(date);
        return state.loadPromise;
    }

    function enter() {
        const today = localDateStr();
        state.settings = loadSettings(); // ustawienia są wspólne dla każdej kartki Zeszytu
        renderSettings();
        // Kartka z innego dnia (np. otwarta z historii) zostaje tylko do końca dnia, w którym ją otwarto.
        if (!state.date || (sledzDzis && (state.followToday || (state.seenOn && state.seenOn !== today)))) {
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
        const dawna = ed.id === null ? null : (locate(state.page, ed.id) || {}).ex;
        let focus = null;
        if (name && ed.id === null) {
            const id = newId();
            const r = addExercise(state.page, name, id, state.settings);
            state.page = r.page;
            state.lastExerciseId = r.exerciseId;
            // Przełącznik „Wpisuj wyniki z ostatniego treningu”: nowe ćwiczenie od razu dostaje serie z historii (bez kursora).
            const last = r.exerciseId === id && state.settings.autoFillLast && lastResult(name, state.trainings, dayOf(state.loadedDate));
            const filled = last ? fillFromLast(state.page, id, last) : { changed: false };
            if (filled.changed) state.page = filled.page;
            const ex = r.page.exercises.find((e) => e.id === r.exerciseId);
            if (isCardio(ex)) focus = { exerciseId: ex.id, field: 'min' };
            else if (!filled.changed && r.setIndex >= 0 && ex) focus = { exerciseId: r.exerciseId, setIndex: r.setIndex, field: ex.sets[r.setIndex].reps === null ? 'reps' : 'weight' };
        } else if (name && (locate(state.page, ed.id) || {}).parent) {
            // Ćwiczenie w superserii: sama zmiana nazwy (nazw w bloku się nie scala).
            state.page = renameExercise(state.page, ed.id, name);
            state.lastExerciseId = ed.id;
            const ss = locate(state.page, ed.id).parent;
            if (ss.exercises.every((m) => m.name) && ss.exercises[0].sets[0] && ss.exercises[0].sets[0].reps === null) {
                focus = { exerciseId: ss.exercises[0].id, setIndex: 0, field: 'reps' };
            }
        } else if (name) {
            const old = (locate(state.page, ed.id) || {}).ex;
            state.page = renameExercise(state.page, ed.id, name);
            // Po scaleniu z ćwiczeniem o tej samej nazwie dawnego id już nie ma.
            const ex = (locate(state.page, ed.id) || {}).ex || state.page.exercises.find((e) => !isSuperset(e) && !isCardio(e) && sameName(e.name, name));
            state.lastExerciseId = ex ? ex.id : null;
            // Nowy rodzaj albo inne cardio bez czasu: od razu do wpisania wyniku.
            if (isCardio(ex) && !ex.sec && !sameName(old.name, name)) focus = { exerciseId: ex.id, field: 'min' };
            else if (isCardio(old) && !isCardio(ex)) focus = { exerciseId: ex.id, setIndex: 0, field: 'reps' };
        }
        renderList(focus);
        // Nazwa bez zmiany niczego nie zapisuje: samo dotknięcie nie zakłada treningu klienta.
        if (name && !(dawna && dawna.name.trim() === name)) scheduleSave();
    }

    function onNumberInput(input) {
        const row = input.closest('[data-testid="nb-set"]');
        const exId = exIdFrom(row.dataset.exerciseId);
        if (!state.page || exId === undefined || locked()) return;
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

    function onTimeInput(input) {
        const row = input.closest('[data-testid="nb-cardio"]');
        const exId = exIdFrom(row.dataset.exerciseId);
        if (!state.page || exId === undefined || locked()) return;
        const [min, sek] = [...CARDIO_FIELDS].map((id) => row.querySelector(`[data-testid="${id}"]`));
        const bad = zlePolaCzasu(min.value, sek.value);
        min.classList.toggle('nb-invalid', bad.min);
        sek.classList.toggle('nb-invalid', bad.sek);
        const time = czasZPol(min.value, sek.value);
        if (!time.ok) {
            state.badTimes.set(exId, { min: min.value, sek: sek.value, sec: locate(state.page, exId).ex.sec });
            return;
        }
        state.badTimes.delete(exId);
        state.page = setCardio(state.page, exId, { sec: time.sek });
        if (zrodlo.miejsce) stoper.popraw(stoperRef(exId, state.loadedDate), time.sek);
        state.lastExerciseId = exId;
        const start = row.querySelector('[data-testid="nb-cardio-start"]');
        if (start) start.outerHTML = NotebookComponent.startButton(locate(state.page, exId).ex); // „Stoper” ↔ „Dalej”
        scheduleSave();
    }

    // Superseria, w której jest ostatnio używane ćwiczenie (bez takiego: superseria na końcu kartki); inaczej null.
    function blockOfLast() {
        const last = state.page.exercises[state.page.exercises.length - 1];
        const loc = locate(state.page, state.lastExerciseId);
        return loc ? loc.parent || null : (last && isSuperset(last) ? last : null);
    }

    // Ćwiczenie, któremu „+ seria” doda serię: ostatnio używane, a bez takiego ostatnie na kartce (null: pusta kartka).
    function addSetTarget() {
        const last = state.page && state.page.exercises[state.page.exercises.length - 1];
        if (!last) return null;
        const loc = locate(state.page, state.lastExerciseId);
        return loc ? loc.ex : (isSuperset(last) ? last.exercises[0] : last);
    }

    function onAddSet() {
        const target = addSetTarget();
        if (!target) return;
        // „+ seria” w superserii dodaje rundę (serię u wszystkich ćwiczeń bloku), nie pojedynczą serię.
        const exId = target.id;
        const parent = blockOfLast();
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
        const r = addMember(state.page, ssId, id, trybKartki(state.loadedDate));
        if (!r.memberId) return;
        state.page = r.page;
        state.confirmDeleteId = null;
        state.editing = { id, value: '' }; // od razu wybór ćwiczenia
        renderList();
        scheduleSave();
    }

    // Kosz przy ćwiczeniu w nagłówku superserii: dwa stuknięcia, usuwa tylko to ćwiczenie (zostaje jedno: zwykłe ćwiczenie).
    function onDeleteMember(btn) {
        const exId = exIdFrom(btn.dataset.exerciseId);
        if (!state.page || exId === undefined) return;
        clearTimeout(state.confirmMemberTimer);
        if (state.confirmMemberId !== exId) {
            state.confirmMemberId = exId;
            btn.outerHTML = NotebookComponent.memberBin(exId, true);
            state.confirmMemberTimer = setTimeout(() => {
                state.confirmMemberId = null;
                const b = korzen.querySelector('[data-testid="nb-delete-member"].nb-armed');
                if (b) b.outerHTML = NotebookComponent.memberBin(exId, false);
            }, CONFIRM_MS);
            return;
        }
        state.editing = null;
        state.page = removeMember(state.page, exId);
        renderList();
        scheduleSave();
        flush();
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
            korzen.querySelectorAll('.nb-del.nb-armed').forEach((b) => { b.outerHTML = NotebookComponent.setBin(false, b.dataset.testid === 'nb-delete-round'); });
            korzen.querySelectorAll('.nb-row-armed').forEach((x) => x.classList.remove('nb-row-armed')); // czerwonawe tło wiersza/rundy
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
        if (!state.date || !korzen.isConnected || !widoczna()) return;
        const today = localDateStr();
        if (sledzDzis && state.seenOn && state.seenOn !== today) changeDay(today); // load() najpierw zapisuje zmiany starego dnia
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
        if (zrodlo.miejsce) quietly(() => stoper.porzuc(zrodlo.miejsce, exId)); // stoper i czekający czas znikają razem z ćwiczeniem
        renderList();
        scheduleSave();
        flush();
    }

    function onClick(e) {
        const t = e.target.closest('button[data-testid]') || e.target.closest('[data-testid]'); // napis w przycisku (np. nb-last w nb-last-toggle) nie przesłania przycisku
        if (!t || !(korzen.contains(t) || (scrimEl && scrimEl.contains(t)))) return;
        const id = t.dataset.testid;
        // Pole wyboru w ustawieniach przełącza się samo (zdarzenie change): nie pytamy o zgodę na edycję i nie powtarzamy stuknięcia.
        if (t.dataset.option) return;
        if (state.menu) {
            // Menu po przytrzymaniu: stuknięcie poza nim tylko je zamyka.
            if (!id.startsWith('nb-menu')) {
                state.menu = null;
                if (id !== 'nb-exercise' || Date.now() - state.longPressAt > 700) { renderList(); return; }
            }
        }
        // Przyciski pod polem nazwy nie zabierają mu fokusu (mousedown): wpisany fragment zatwierdzamy tu, przed akcją.
        if (state.editing && NO_BLUR_CLICK.has(id)) {
            const input = korzen.querySelector('[data-testid="nb-name-input"]');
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
            const day = neighbour(id === 'nb-prev' ? -1 : 1);
            if (day) changeDay(day);
        } else if (id === 'nb-date') {
            try { t.showPicker(); } catch (err) { /* iOS otwiera wybór sam */ }
        } else if (id === 'nb-status') {
            if (t.dataset.kind === 'error') { setStatus('saving'); flush(); }
            else if (t.dataset.kind === 'load-error' && state.date) changeDay(state.date);
        } else if (!state.page) {
            return; // trwa wczytywanie dnia
        } else if (locked() && id !== 'nb-last-toggle') {
            // Pierwsza zmiana na stronie, która wymaga zgody: najpierw pytanie, po zgodzie to samo stuknięcie jeszcze raz.
            askToEdit().then((ok) => { if (ok && t.isConnected) t.click(); });
            return;
        } else if (id === 'nb-add-exercise') {
            if (!state.editing || state.editing.id !== null) {
                state.editing = { id: null, value: '' };
                state.confirmDeleteId = null;
            }
            renderList();
        } else if (id === 'nb-add-set') {
            onAddSet();
        } else if (id === 'nb-cardio-start') {
            onCardioStart(exIdFrom(t.dataset.exerciseId));
        } else if (id === 'nb-cardio-stop') {
            stopCardio();
        } else if (id === 'nb-add-ss') {
            // Ostatnio używane ćwiczenie w superserii: „+ SS” dokłada do tego bloku kolejne ćwiczenie (C, D…).
            const parent = blockOfLast();
            if (parent) { onAddMember(parent.id); return; }
            const r = addSuperset(state.page, newId(), [newId(), newId()], trybKartki(state.loadedDate));
            state.page = r.page;
            state.confirmDeleteId = null;
            // Od razu wybór ćwiczenia: B, gdy ostatnie ćwiczenie stało się A; w nowym pustym bloku — A.
            state.editing = { id: r.pickId, value: '' };
            renderList();
            scheduleSave();
        } else if (id === 'nb-fill-all' || id === 'nb-last-chip') {
            const exId = exIdFrom(t.dataset.exerciseId);
            const ex = (locate(state.page, exId) || {}).ex;
            const last = ex && lastResult(ex.name, state.trainings, dayOf(state.loadedDate));
            const r = !last ? { changed: false }
                : id === 'nb-fill-all' ? fillFromLast(state.page, exId, last)
                    : toggleFromLast(state.page, exId, last, Number(t.dataset.lastIndex), trybKartki(state.loadedDate));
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
            const ss = state.page.exercises.find((x) => String(x.id) === t.dataset.ssId);
            if (!ss || !isSuperset(ss)) return;
            state.editing = null; // pole nazwy B (jeśli było otwarte) nie zatwierdza pustej nazwy po wstawieniu
            state.page = renameExercise(state.page, ss.exercises[1].id, t.dataset.name);
            state.lastExerciseId = ss.exercises[0].id;
            renderList(ss.exercises[0].sets[0] && ss.exercises[0].sets[0].reps === null ? { exerciseId: ss.exercises[0].id, setIndex: 0, field: 'reps' } : null);
            scheduleSave();
        } else if (id === 'nb-menu-join') {
            const exId = exIdFrom(t.dataset.exerciseId);
            state.menu = null;
            const r = joinWithNext(state.page, exId, newId(), trybKartki(state.loadedDate));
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
        } else if (id === 'nb-delete-member') {
            onDeleteMember(t);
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
        } else if (e.key === 'Enter' && id === 'nb-cardio-min') {
            e.preventDefault();
            e.target.closest('[data-testid="nb-cardio"]').querySelector('[data-testid="nb-cardio-sek"]').focus();
        } else if (e.key === 'Enter' && (id === 'nb-weight' || id === 'nb-cardio-sek')) {
            e.preventDefault();
            e.target.blur();
        }
    }

    // ---------- start ----------

    korzen.innerHTML = NotebookComponent.render({ nazwa: zrodlo.nazwa || null, idp: opcje.idp || 'nb' });
    if (opcje.dodatekNaglowka) q('.nb-title-extra')?.append(opcje.dodatekNaglowka);
    if (opcje.nadKartka) q('.nb-head').after(opcje.nadKartka);
    scrimEl = korzen.querySelector('[data-testid="nb-settings-scrim"]');
    document.body.appendChild(scrimEl);
    scrimEl.addEventListener('click', onClick);
    scrimEl.addEventListener('change', (e) => { if (e.target.dataset.option) onSettingChange(e.target); });
    sygnal.addEventListener('abort', () => {
        if (scrimEl) scrimEl.remove();
        if (zrodlo.kopia) return;
        // Dane klienta nie zostają w pamięci po zniknięciu kartki (np. po blokadzie Strefy).
        state.page = null;
        state.pending.clear();
        state.unconfirmed.clear();
        state.trainings = [];
        state.source = null;
    }, { once: true });
    state.settings = loadSettings();
    renderSettings();

    korzen.addEventListener('click', onClick, na);
    korzen.addEventListener('keydown', onKeyDown, na);
    // Przytrzymanie nazwy zwykłego ćwiczenia (nie bloku) otwiera menu z „Połącz z następnym w superserię”.
    let press = null;
    const cancelPress = () => { if (press) { clearTimeout(press.timer); press = null; } };
    korzen.addEventListener('pointerdown', (e) => {
        const b = e.target.closest('[data-testid="nb-exercise"]');
        cancelPress();
        if (!b || !state.page || state.editing || locked()) return;
        const exId = exIdFrom(b.dataset.exerciseId);
        const loc = locate(state.page, exId);
        if (!loc || loc.parent) return;
        press = { x: e.clientX, y: e.clientY, timer: setTimeout(() => {
            press = null;
            const i = state.page.exercises.findIndex((x) => x.id === exId);
            const nextEx = state.page.exercises[i + 1];
            state.menu = { exerciseId: exId, canJoin: !!nextEx && !isSuperset(nextEx) && !isCardio(nextEx) && !isCardio(loc.ex) };
            state.longPressAt = Date.now();
            renderList();
        }, LONG_PRESS_MS) };
    }, na);
    korzen.addEventListener('pointermove', (e) => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) cancelPress(); }, na);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => korzen.addEventListener(n, cancelPress, na));
    korzen.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-testid="nb-exercise"]')) e.preventDefault(); }, na);
    // Stuknięcie w podpowiedź, „Usuń”, „Ostatnio w parze”, „Stoper” lub „Stop” nie zabiera fokusu polu (inaczej blur
    // zatwierdziłby wpisany fragment, przerysował kartkę i schował klawiaturę, a click nie trafiłby w nowy przycisk: zgłoszenie 38).
    korzen.addEventListener('mousedown', (e) => {
        if (e.target.closest('[data-testid="nb-suggestion"], [data-testid="nb-delete-exercise"], [data-testid="nb-pair-hint"], [data-testid="nb-add-set"], [data-testid="nb-add-ss"], [data-testid="nb-fill-all"], [data-testid="nb-last-toggle"], [data-testid="nb-last-chip"], [data-testid="nb-cardio-start"], [data-testid="nb-cardio-stop"]')) e.preventDefault();
    }, na);
    korzen.addEventListener('input', (e) => {
        const id = e.target.dataset.testid;
        if (id === 'nb-name-input' && state.editing) {
            state.editing.value = e.target.value;
            showSuggestions(e.target.value);
        } else if (id === 'nb-reps' || id === 'nb-weight') {
            onNumberInput(e.target);
        } else if (CARDIO_FIELDS.has(id)) {
            onTimeInput(e.target);
        }
    }, na);
    korzen.addEventListener('change', (e) => {
        const id = e.target.dataset.testid;
        if (EDIT_FIELDS.has(id)) flush();
        else if (id === 'nb-date') changeDay(e.target.value);
        else if (e.target.dataset.option) onSettingChange(e.target);
    }, na);
    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', onViewportChange, na);
        window.visualViewport.addEventListener('scroll', onViewportChange, na);
    }
    // wyglad/klawiatura.js poprawił stan klawiatury bez zdarzenia visualViewport (iOS 26 przy zmianie pola).
    window.addEventListener('ukis-klawiatura', onViewportChange, na);
    // Stoper zmienił się w innym miejscu aplikacji albo w drugiej karcie przeglądarki (wtedy tylko je pokazujemy).
    window.addEventListener('ukis-stoper', (e) => { if (!ownChange) updateStopwatch(state.page, !e.detail?.innaKarta); }, na);
    korzen.addEventListener('focusin', (e) => {
        const t = e.target;
        // Pole serii albo czasu na stronie, która wymaga zgody na zmianę: najpierw pytanie, po zgodzie fokus wraca do pola.
        if (EDIT_FIELDS.has(t.dataset.testid) && locked()) {
            t.blur();
            askToEdit().then((ok) => { if (ok && t.isConnected) t.focus(); });
            return;
        }
        // Klawiatura wysuwa się chwilę po fokusie: poprawiamy od razu i po jej animacji (resize też to zrobi).
        requestAnimationFrame(() => keepVisible(t));
        setTimeout(() => keepVisible(t), 300);
        const row = e.target.closest('[data-testid="nb-set"], [data-testid="nb-cardio"]');
        if (row && exIdFrom(row.dataset.exerciseId) !== undefined) {
            state.lastExerciseId = exIdFrom(row.dataset.exerciseId);
            showAddSet();
        }
    }, na);
    korzen.addEventListener('focusout', (e) => {
        if (e.target.dataset.testid !== 'nb-name-input' || !e.target.isConnected) return;
        const rel = e.relatedTarget;
        if (rel && rel.closest && rel.closest('.nb-name-row')) return;
        commitName(e.target.value);
    }, na);

    // Arkusz ustawień: Escape zamyka tylko arkusz (nie anuluje np. wpisywanej nazwy ćwiczenia), Tab zostaje w środku.
    document.addEventListener('keydown', (e) => {
        if (!settingsOpen()) return;
        if (e.key === 'Escape') {
            setSettingsOpen(false, true);
            e.stopPropagation();
        } else if (e.key === 'Tab') {
            trapFocus(e);
        }
    }, { capture: true, signal: sygnal });

    // Zapis przed zamknięciem / schowaniem aplikacji (iPhone: przełączenie aplikacji, zablokowanie ekranu).
    window.addEventListener('pagehide', () => { flush(); if (zrodlo.kopia) writeBackup(); }, na);
    window.addEventListener('pageshow', (e) => {
        if (e.persisted && zrodlo.kopia) { try { sessionStorage.removeItem(BACKUP_KEY); } catch (err) { /* nic */ } }
        onResume();
    }, na);
    if (zrodlo.kopia) state.restorePromise = restoreBackup();
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') flush();
        else onResume();
    }, na);

    return {
        wejdz: () => enter(),
        // Wybrany dzień wygrywa z regułą „nowy dzień → dzisiejsza kartka” przy najbliższym wejdz().
        otworzDzien: (date) => {
            state.date = date;
            state.followToday = date === localDateStr();
            state.seenOn = localDateStr();
        },
        czekaj: () => state.loadPromise,
        flush: () => flush(),
        zmienNazwy: (mapa, zapis) => zmienNazwy(mapa, zapis),
        // Zapis wszystkiego, co czeka, z błędem, gdy któraś kartka nadal nie jest zapisana (np. baza odmówiła):
        // ekran, który zaraz zniknie albo zamyka trening, nie może tego przemilczeć (flush() błędów nie zgłasza).
        zapiszWszystko: () => flush().then(() => {
            if (state.failed.size) throw new Error('ZESZYT_NIEZAPISANY');
        }),
        // Kartki, których źródło jeszcze nie potwierdziło: [{ date, exercises }].
        niezapisane: () => [...state.unconfirmed].map(([date, page]) => ({ date, exercises: doZapisu(date, page) })),
        dzien: () => state.loadedDate,
        // Komunikat o niepoprawionym polu czasu (dostaje fokus) albo null. Ekran, który zamyka trening, pyta o to najpierw:
        // na kartce jest ostatni poprawny czas, a nie ten z pola.
        zlyCzas: () => {
            for (const ex of (state.page?.exercises || []).filter(isCardio)) {
                const bad = badTime(ex);
                if (!bad) continue;
                const { pole, tekst } = bladCzasu(ex.name, bad.min, bad.sek);
                cardioRowOf(ex.id)?.querySelector(`[data-testid="nb-cardio-${pole}"]`)?.focus();
                return tekst;
            }
            return null;
        },
        // teraz: chwila stuknięcia, gdy kartka musiała się najpierw wczytać (czekaj()).
        zatrzymajStoper: (teraz) => stopCardio(teraz),
        // Czasy, które czekały na odbiór, gdy tej kartki nie było (start aplikacji).
        odbierzCzasy: () => state.restorePromise.then(receiveTimes),
        zamknijUstawienia: () => setSettingsOpen(false),
        // Zapis tego, co czeka, i odpięcie nasłuchów globalnych (zasłona ustawień znika z <body>).
        zniszcz: () => {
            const p = flush();
            zycie.abort();
            return p;
        },
    };
}
