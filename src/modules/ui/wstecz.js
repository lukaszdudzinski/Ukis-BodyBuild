// wyglad: zar
// Przycisk „Wstecz” w Androidzie (zgłoszenie 61, decyzje właściciela 19.12). Aplikacja nie używa historii przeglądarki,
// więc systemowe „Wstecz” zamykało ją od razu. Teraz poza Apple w historii leży jeden wpis-strażnik (ten sam adres,
// bez # i bez przeładowania). Jego zdjęcie (popstate) to naciśnięcie „Wstecz”, a aplikacja kolejno:
//   a) zamyka otwarte okno tak jak Escape,
//   b) cofa podekran (Strefa trenera, rozdział Pomocy),
//   c) wraca do poprzedniego ekranu (stos odwiedzonych), a bez stosu do Menu,
//   d) w Menu pyta „Zamknąć aplikację?” bez strażnika, więc następne „Wstecz” zamyka aplikację.
// Z „Nie pokazuj więcej” (WSTECZ_BEZ_PYTANIA_KEY) w Menu bez okien strażnika nie ma: jedno „Wstecz” zamyka aplikację.
// Na iPhonie i Macu (UA jak skrypt #viewport-android) nic się nie zmienia: gest od krawędzi nie cofa ekranów.
// Chrome pomija wpisy dodane bez gestu użytkownika, dlatego pierwszy strażnik staje dopiero po pierwszym dotyku.

export const WSTECZ_BEZ_PYTANIA_KEY = 'ukis.bodybuild.wstecz.bez-pytania';
export const MENU = 'welcome-screen';
export const WYJSCIE_ID = 'wstecz-wyjscie';
export const WYJSCIE_TYTUL = 'Zamknąć aplikację?';
export const WYJSCIE_TRESC = 'Naciśnij Wstecz jeszcze raz, aby zamknąć aplikację.';
export const WYJSCIE_NIE_POKAZUJ = 'Nie pokazuj więcej';

// Znacznik wpisu-strażnika w history.state (nie w localStorage).
const STRAZNIK = 'ukisBodybuildWstecz';
const LIMIT_STOSU = 30;

export function czyApple(ua) {
    return /iPhone|iPad|iPod|Macintosh/i.test(ua || '');
}

// Stos odwiedzonych ekranów. przejscie(z, na): powrót do ekranu, który już jest na stosie (np. z paska), ucina stos
// do niego, inaczej odkłada ekran, z którego wychodzimy (bez dwóch takich samych pod rząd).
export function utworzStos(limit = LIMIT_STOSU) {
    let s = [];
    return {
        przejscie(z, na) {
            if (!na || z === na) return;
            const i = s.indexOf(na);
            if (i >= 0) { s = s.slice(0, i); return; }
            if (z && s[s.length - 1] !== z) s.push(z);
            if (s.length > limit) s = s.slice(s.length - limit);
        },
        zdejmij() { return s.pop() || null; },
        lista() { return s.slice(); },
        wyczysc() { s = []; },
    };
}

// Co zrobić z naciśnięciem „Wstecz”: 'okno' | 'krok' | 'ekran' | 'menu' | 'pytanie' | 'nic'.
export function decyzja({ okno = false, krok = false, poprzedni = null, ekran = MENU, dom = MENU, bezPytania = false }) {
    if (okno) return 'okno';
    if (krok) return 'krok';
    if (poprzedni) return 'ekran';
    if (ekran !== dom) return 'menu';
    return bezPytania ? 'nic' : 'pytanie';
}

// ---------- okna (a) ----------

const widoczny = (el) => !!el && el.isConnected && !el.closest('[hidden]') && el.getClientRects().length > 0;

function otwarteOkna() {
    return [...document.querySelectorAll('[aria-modal="true"]')].filter(widoczny);
}

// Zamyka najwyżej leżące okno istniejącą obsługą Escape. Prawda, gdy coś faktycznie się zmieniło w DOM
// (okno zniknęło, schowało się albo zamknęło się menu w nim).
function zamknijOkno() {
    const okna = otwarteOkna();
    if (!okna.length) return false;
    const aktywny = document.activeElement;
    const cele = [];
    if (aktywny && aktywny !== document.body && okna.some((o) => o.contains(aktywny))) cele.push(aktywny);
    for (let i = okna.length - 1; i >= 0; i--) cele.push(okna[i]);
    for (const cel of cele) {
        const obs = new MutationObserver(() => {});
        obs.observe(document.documentElement, {
            subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class', 'hidden', 'open'],
        });
        cel.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true, composed: true,
        }));
        const zmiany = obs.takeRecords().length;
        obs.disconnect();
        if (zmiany) return true;
    }
    return false;
}

// ---------- podekrany (b) ----------

const kroki = new Map();

// Ekran z własnym „wstecz” w nagłówku: fn() cofa krok i zwraca true albo zwraca false, gdy kroku nie ma.
export function dodajKrokWstecz(ekran, fn) {
    kroki.set(ekran, fn);
}

// ---------- stan ----------

let aktywne = false;
let uzbrojony = false; // po pierwszym geście użytkownika
let ekran = MENU;
let cofam = false; // switchTab z „Wstecz”: nie odkładamy ekranu na stos
let zdejmuje = 0; // własne history.back() (zdjęcie strażnika w Menu): te popstate pomijamy
const stos = utworzStos();

const maStraznika = () => !!(history.state && history.state[STRAZNIK]);

function bezPytania() {
    try { return !!localStorage.getItem(WSTECZ_BEZ_PYTANIA_KEY); } catch (e) { return false; }
}

// Ekran „domowy”: Menu, a w trybie „Tylko Strefa trenera” sama Strefa (Menu tam przekierowuje do Strefy).
function dom() {
    return document.body.classList.contains('tz-tylko') ? 'trainer-zone' : MENU;
}

function aktualnyEkran() {
    const t = document.querySelector('.tab-content.active-tab');
    return t ? t.id : ekran;
}

const oknoWyjscia = () => document.getElementById(WYJSCIE_ID);

// Czy strażnik ma teraz leżeć w historii.
function chcemyStraznika() {
    if (!uzbrojony || oknoWyjscia()) return false;
    if (aktualnyEkran() === dom() && bezPytania() && !otwarteOkna().length) return false;
    return true;
}

function postawStraznika() {
    if (maStraznika()) return;
    try { history.pushState({ ...(history.state || {}), [STRAZNIK]: 1 }, '', location.href); } catch (e) { /* nic */ }
}

// Uzgadnia historię ze stanem aplikacji (po geście użytkownika i po zmianie ekranu).
function uzgodnij() {
    if (!aktywne || zdejmuje) return;
    const chcemy = chcemyStraznika();
    if (chcemy && !maStraznika()) postawStraznika();
    else if (!chcemy && maStraznika() && uzbrojony && !oknoWyjscia()) {
        zdejmuje += 1;
        history.back();
        // Gdyby popstate nie przyszło (np. przeglądarka zignorowała back), nie blokujemy strażnika na zawsze.
        setTimeout(() => { zdejmuje = 0; }, 1000);
    }
}

// Początek gestu (faza przechwytywania): od teraz wolno stawiać strażnika.
function naPoczatekGestu(e) {
    // Tylko prawdziwe gesty: Escape wysłany przez zamknijOkno() nie może postawić strażnika.
    if (!aktywne || (e && !e.isTrusted)) return;
    uzbrojony = true;
    uzgodnij();
}

// Koniec obsługi gestu (faza bąbelkowania): okno mogło się otworzyć albo ekran zmienić. Jeszcze raz chwilę później
// dla okien, które otwierają się z opóźnieniem.
function poGescie(e) {
    if (!aktywne || (e && !e.isTrusted)) return;
    uzbrojony = true;
    uzgodnij();
    setTimeout(uzgodnij, 0);
    setTimeout(uzgodnij, 400);
}

// ---------- okno „Zamknąć aplikację?” (d) ----------

function pokazOknoWyjscia() {
    if (oknoWyjscia()) return;
    const scrim = document.createElement('div');
    scrim.id = WYJSCIE_ID;
    scrim.className = 'z-dialog-scrim komunikat-scrim';
    const okno = document.createElement('div');
    okno.className = 'z-dialog komunikat-okno';
    okno.setAttribute('role', 'dialog');
    okno.setAttribute('aria-modal', 'true');
    okno.setAttribute('aria-labelledby', `${WYJSCIE_ID}-tytul`);
    okno.setAttribute('aria-describedby', `${WYJSCIE_ID}-tresc`);

    const tytul = document.createElement('h2');
    tytul.className = 'z-hd komunikat-tytul';
    tytul.id = `${WYJSCIE_ID}-tytul`;
    tytul.textContent = WYJSCIE_TYTUL;
    const tresc = document.createElement('p');
    tresc.className = 'komunikat-tresc';
    tresc.id = `${WYJSCIE_ID}-tresc`;
    tresc.textContent = WYJSCIE_TRESC;

    const pole = document.createElement('label');
    pole.className = 'z-check info-ai-pole';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.id = `${WYJSCIE_ID}-nie-pokazuj`;
    const napis = document.createElement('span');
    napis.textContent = WYJSCIE_NIE_POKAZUJ;
    pole.append(box, napis);

    const akcje = document.createElement('div');
    akcje.className = 'z-dialog-actions';
    const ok = document.createElement('button');
    ok.type = 'button';
    ok.className = 'z-btn';
    ok.textContent = 'OK';
    akcje.append(ok);
    okno.append(tytul, tresc, pole, akcje);
    scrim.appendChild(okno);

    // „OK” (z polem: zapamiętaj) i Escape zamykają okno; aplikacja zostaje otwarta.
    const zamknij = (zapisz) => {
        if (zapisz) {
            try { localStorage.setItem(WSTECZ_BEZ_PYTANIA_KEY, new Date().toISOString()); } catch (e) { /* prywatne okno */ }
        }
        scrim.remove();
        uzgodnij();
    };
    ok.addEventListener('click', () => zamknij(box.checked));
    scrim.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { e.preventDefault(); zamknij(false); }
        if (e.key === 'Tab') {
            e.preventDefault();
            (document.activeElement === ok ? box : ok).focus();
        }
    });
    scrim.addEventListener('click', (e) => { if (e.target === scrim) zamknij(false); });

    document.body.appendChild(scrim);
    try { ok.focus({ preventScroll: true }); } catch (e) { ok.focus(); }
}

// ---------- „Wstecz” ----------

function przejdz(tab) {
    if (typeof window.switchTab !== 'function') return;
    cofam = true;
    try { window.switchTab(tab); } finally { cofam = false; }
}

function naWstecz(e) {
    if (zdejmuje) { zdejmuje -= 1; return; }
    // Wejście na wpis-strażnik (np. „Dalej” albo powrót z kotwicy #) to nie naciśnięcie „Wstecz”.
    if (e.state && e.state[STRAZNIK]) return;
    if (!uzbrojony) return;

    const tu = aktualnyEkran();
    const krokFn = kroki.get(tu);
    const okno = zamknijOkno();
    let krok = false;
    if (!okno && krokFn) {
        try { krok = !!krokFn(); } catch (err) { console.warn('[Wstecz] krok:', err); }
    }
    let poprzedni = null;
    if (!okno && !krok) {
        poprzedni = stos.zdejmij();
        while (poprzedni === tu) poprzedni = stos.zdejmij();
    }
    const co = decyzja({ okno, krok, poprzedni, ekran: tu, dom: dom(), bezPytania: bezPytania() });
    if (co === 'ekran') przejdz(poprzedni);
    else if (co === 'menu') przejdz(dom());
    else if (co === 'pytanie') { pokazOknoWyjscia(); return; }
    else if (co === 'nic') return;
    if (chcemyStraznika()) postawStraznika();
}

// Podpięcie: raz, po initNavigation (window.switchTab). Poza Apple i tylko z działającym history.pushState.
export function initWstecz({ ua = navigator.userAgent } = {}) {
    if (aktywne || czyApple(ua) || !window.history || typeof history.pushState !== 'function') return false;
    aktywne = true;
    ekran = aktualnyEkran();
    // Po przeładowaniu strażnik z poprzedniego wejścia (dodany po geście) dalej leży w historii.
    if (maStraznika()) uzbrojony = true;
    document.addEventListener('tabChanged', (e) => {
        const na = e.detail && e.detail.tab;
        if (!na) return;
        if (!cofam) stos.przejscie(ekran, na);
        ekran = na;
        if (!cofam) uzgodnij();
    });
    window.addEventListener('popstate', naWstecz);
    // Każdy gest użytkownika (dotyk, klawisz) stawia strażnika z powrotem, jeśli powinien leżeć.
    window.addEventListener('pointerdown', naPoczatekGestu, true);
    window.addEventListener('keydown', naPoczatekGestu, true);
    window.addEventListener('click', poGescie);
    window.addEventListener('keyup', poGescie);
    return true;
}

// Dla testów jednostkowych modułu.
export const _test = { stos };
