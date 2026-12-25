// wyglad: zar
// Okres bezpłatny i informacja o darmowym modelu AI (decyzje właściciela 2026-12-17, zlecenie 56).
// Aplikacja jest bezpłatna do BEZPLATNIE_DO włącznie (data LOKALNA telefonu): funkcje AI działają wtedy dla wszystkich.
// Funkcje AI korzystają z modelu Gemma na serwerach Cloudflare: 20 zapytań dziennie i wspólna darmowa pula, więc w aplikacji są:
// notka przy każdym miejscu z AI, wspólny komunikat wyczerpanego limitu i okno na starcie z polem „Nie pokazuj więcej”.
import { ikona } from '../wyglad/ikony.js';
import { kodAi, aiDostepne, NAGLOWEK_KODU } from './aiWylaczone.js';
import { localDateStr } from '../notebook/notebookModel.js'; // „dziś” = data lokalna telefonu, nie UTC

// Ostatni dzień okresu bezpłatnego (włącznie).
export const BEZPLATNIE_DO = '2027-01-31';
export const BEZPLATNIE_DO_ETYKIETA = 'Bezpłatnie do 31.01.2027';

// Notka przy funkcjach AI (okno zgody, czat z Edwardem, Analizy AI, Dieta).
export const AI_INFO_BEZPLATNE = 'Możesz wysłać do AI 20 zapytań dziennie. Wszyscy korzystają też ze wspólnej darmowej puli. Gdy się wyczerpie, AI wróci następnego dnia.';

// Co analizuje AI i czego nie wysyłamy: na ekranach Dieta i Analizy AI (właściciel 2026-12-22). Pełny opis: okno zgody.
export const AI_DANE_DIETA = 'Opis i zdjęcie posiłku analizuje model AI Gemma na serwerach Cloudflare, dopiero po Twojej zgodzie. Aplikacja nie wysyła imienia, nazwiska ani danych kontaktowych.';
export const AI_DANE_ANALIZY = 'Twoje treningi, dietę i pomiary analizuje model AI Gemma na serwerach Cloudflare, dopiero po Twojej zgodzie. Aplikacja nie wysyła imienia, nazwiska ani danych kontaktowych.';

// Podpowiedź pod polem opisu w Diecie (właściciel 2026-12-25, UBB-81): bez gramatury model zgaduje wielkość porcji.
export const AI_GRAMATURA = 'Podaj gramaturę, także przy zdjęciu, np. „150\u00a0g ryżu, 120\u00a0g kurczaka”. Bez niej AI zgaduje wielkość porcji.';

// Wspólny komunikat wyczerpanej darmowej puli Cloudflare (czat, Analizy AI, Dieta). Pula jest jedna dla wszystkich.
export const AI_LIMIT_WYCZERPANY = 'Na dziś wyczerpała się darmowa pula zapytań do AI, wspólna dla wszystkich użytkowników. Spróbuj ponownie jutro. Reszta aplikacji działa normalnie.';

// Dzienny limit zapytań do AI na telefon (zlecenie 63, decyzja właściciela 2026-12-19), a przy osobnych kodach na kod. Serwer liczy zapytania po
// losowym identyfikatorze aplikacji i po przekroczeniu odpowiada 429 { error: "limit-telefonu", limit }.
export const LIMIT_TELEFONU_DOMYSLNY = 20;
export const AI_LIMIT_TELEFONU = 'Wykorzystano dzisiejszy limit 20 zapytań do AI. Limit odnowi się jutro. Reszta aplikacji działa normalnie.';

// Komunikat z liczbą z odpowiedzi serwera (gdy jej brak: 20).
export function komunikatLimituTelefonu(limit) {
    const n = Number.isInteger(limit) && limit > 0 ? limit : LIMIT_TELEFONU_DOMYSLNY;
    return AI_LIMIT_TELEFONU.replace(`limit ${LIMIT_TELEFONU_DOMYSLNY} zapytań`, `limit ${n} zapytań`);
}

// Odpowiedź serwera (obiekt albo surowy tekst) to wyczerpany limit tego telefonu? Zwraca komunikat albo null.
export function limitTelefonuZOdpowiedzi(odpowiedz) {
    let body = odpowiedz;
    if (typeof odpowiedz === 'string') {
        try { body = JSON.parse(odpowiedz); } catch (e) { return null; }
    }
    return body && body.error === 'limit-telefonu' ? komunikatLimituTelefonu(body.limit) : null;
}

// Losowy identyfikator tej instalacji aplikacji, tylko do dziennego limitu na serwerze. Nie jedzie w kopii zapasowej
// (nowy telefon dostaje nowy), znika przy „Usuń wszystkie moje dane” (prefiks ukis.bodybuild.).
export const URZADZENIE_KEY = 'ukis.bodybuild.ai.urzadzenie';
export const NAGLOWEK_URZADZENIA = 'X-Ukis-Urzadzenie';
let urzadzenieWPamieci = null; // prywatne okno bez localStorage: jeden identyfikator na sesję

const nowyIdentyfikator = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    // Starsze przeglądarki: UUID v4 z getRandomValues.
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

export function identyfikatorUrzadzenia(storage = localStorage) {
    const zapisany = czytaj(storage, URZADZENIE_KEY);
    if (zapisany) return zapisany;
    const id = urzadzenieWPamieci || nowyIdentyfikator();
    try { storage.setItem(URZADZENIE_KEY, id); } catch (e) { /* prywatne okno: zostaje w pamięci */ }
    urzadzenieWPamieci = id;
    return id;
}

// Nagłówki każdego zapytania do serwera AI (czat, Analizy AI, Dieta).
export function naglowkiAi() {
    const kod = kodAi();
    return {
        'Content-Type': 'application/json',
        [NAGLOWEK_URZADZENIA]: identyfikatorUrzadzenia(),
        ...(kod ? { [NAGLOWEK_KODU]: encodeURIComponent(kod) } : {}) // nagłówek przyjmuje tylko ASCII
    };
}

// Okno na starcie: pokazuje się przy każdym uruchomieniu w okresie bezpłatnym, dopóki użytkownik nie zaznaczy
// „Nie pokazuj więcej” i nie zamknie go przyciskiem „Rozumiem” (wtedy zapis daty w INFO_AI_KEY).
export const INFO_AI_KEY = 'ukis.bodybuild.info-ai-bezplatne';
export const INFO_AI_TYTUL = 'Aplikacja jest bezpłatna';
export const INFO_AI_TRESC = 'Uki BodyBuild jest bezpłatna do końca stycznia 2027 i możesz korzystać ze wszystkich funkcji. '
    + 'Funkcje AI działają na modelu Gemma na serwerach Cloudflare. Możesz wysłać do AI 20 zapytań dziennie. '
    + 'Gdy wyczerpie się darmowa pula, wspólna dla wszystkich użytkowników, trener Edward, Analizy AI oraz liczenie kalorii '
    + 'i makroskładników posiłków w Diecie wrócą następnego dnia. '
    + 'Reszta aplikacji działa normalnie.';
// Wersja testowa z wyłączonym AI (aiWylaczone.js).
export const INFO_AI_TRESC_WYLACZONE = 'Uki BodyBuild jest bezpłatna do końca stycznia 2027. '
    + 'Pracujemy nad nową wersją funkcji AI. Są jeszcze w testach i na razie nie są dostępne dla wszystkich, dlatego nie działa '
    + 'czat z trenerem Edwardem, tworzenie Analiz AI ani liczenie kalorii ze zdjęć. Posiłki zapiszesz ręcznie, także ze zdjęciem. '
    + 'Reszta aplikacji działa normalnie.';
export const INFO_AI_NIE_POKAZUJ = 'Nie pokazuj więcej';
export const INFO_AI_ID = 'info-ai-bezplatne';

// Okna startowe i okno zgody na AI: okno informacji czeka, aż żadnego z nich nie będzie widać.
const INNE_OKNA = ['regulamin-okno', 'onboarding-modal', 'komunikat-klasyczny', 'premium-paywall-modal', 'ai-zgoda', 'ai-wylaczone'];

export function wOkresieBezplatnym(now = new Date()) {
    return localDateStr(now) <= BEZPLATNIE_DO;
}

// Notka HTML (mały szary tekst z ikoną Lucide „info”). `klasa`: dodatkowa klasa miejsca.
export function notkaAiHtml(klasa = '', tekst = AI_INFO_BEZPLATNE) {
    return `<p class="z-mut ai-notka${klasa ? ` ${klasa}` : ''}">${ikona('info', 14)}<span>${tekst}</span></p>`;
}

const czytaj = (storage, k) => {
    try { return storage.getItem(k); } catch (e) { return null; }
};

const trybAplikacji = () => {
    try {
        return !window.UkiAppStart || window.UkiAppStart.isAppMode();
    } catch (e) {
        return true;
    }
};

const widoczne = (id) => {
    const el = document.getElementById(id);
    return !!el && el.style.display !== 'none';
};

// Czy któreś z innych okien (startowe, „Co nowego”, zgoda na AI) jest teraz otwarte.
export function inneOknoOtwarte() {
    if (INNE_OKNA.some(widoczne)) return true;
    const coNowego = document.getElementById('changelog-modal-overlay');
    return !!coNowego && coNowego.style.display !== 'none';
}

// Okno informacji jest teraz otwarte.
export function oknoInfoOtwarte() {
    return !!document.getElementById(INFO_AI_ID);
}

// Czeka, aż okno informacji się zamknie (okno zgody na AI nie może wyskoczyć razem z nim).
export function poZamknieciuOknaInfo() {
    if (typeof document === 'undefined' || !oknoInfoOtwarte()) return Promise.resolve();
    return new Promise((resolve) => {
        const obs = new MutationObserver(() => {
            if (oknoInfoOtwarte()) return;
            obs.disconnect();
            resolve();
        });
        obs.observe(document.body, { childList: true });
    });
}

let zamknieteWTejSesji = false;

export function trzebaPokazacInfo(storage = localStorage, now = new Date()) {
    return !zamknieteWTejSesji && wOkresieBezplatnym(now) && !czytaj(storage, INFO_AI_KEY);
}

// Pokazuje okno informacji, gdy trzeba, ale dopiero gdy nie widać innych okien (kolejka okien startowych w AppUI.js).
export function pokazInfoAiJesliTrzeba(storage = localStorage) {
    if (typeof document === 'undefined' || !document.body) return;
    if (!trybAplikacji() || !trzebaPokazacInfo(storage) || oknoInfoOtwarte()) return;
    if (inneOknoOtwarte()) {
        const czekaj = new MutationObserver(() => {
            if (inneOknoOtwarte()) return;
            czekaj.disconnect();
            pokazInfoAiJesliTrzeba(storage);
        });
        czekaj.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
        return;
    }
    pokazOknoInfo(storage);
}

// Samo okno (z-dialog, jak komunikat klasyczny). Zwraca element zasłony.
export function pokazOknoInfo(storage = localStorage) {
    const scrim = document.createElement('div');
    scrim.id = INFO_AI_ID;
    scrim.className = 'z-dialog-scrim komunikat-scrim';
    const okno = document.createElement('div');
    okno.className = 'z-dialog komunikat-okno';
    okno.setAttribute('role', 'dialog');
    okno.setAttribute('aria-modal', 'true');
    okno.setAttribute('aria-labelledby', `${INFO_AI_ID}-tytul`);
    okno.setAttribute('aria-describedby', `${INFO_AI_ID}-tresc`);

    const tytul = document.createElement('h2');
    tytul.className = 'z-hd komunikat-tytul';
    tytul.id = `${INFO_AI_ID}-tytul`;
    tytul.textContent = INFO_AI_TYTUL;
    const tresc = document.createElement('p');
    tresc.className = 'komunikat-tresc';
    tresc.id = `${INFO_AI_ID}-tresc`;
    tresc.textContent = aiDostepne(storage) ? INFO_AI_TRESC : INFO_AI_TRESC_WYLACZONE;

    const pole = document.createElement('label');
    pole.className = 'z-check info-ai-pole';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.id = `${INFO_AI_ID}-nie-pokazuj`;
    const napis = document.createElement('span');
    napis.textContent = INFO_AI_NIE_POKAZUJ;
    pole.append(box, napis);

    const akcje = document.createElement('div');
    akcje.className = 'z-dialog-actions';
    const ok = document.createElement('button');
    ok.type = 'button';
    ok.className = 'z-btn';
    ok.textContent = 'Rozumiem';
    akcje.append(ok);
    okno.append(tytul, tresc, pole, akcje);
    scrim.appendChild(okno);

    // „Rozumiem” z zaznaczonym polem: okno już nie wraca. Bez zaznaczenia (i Escape): wraca przy następnym uruchomieniu.
    const zamknij = (zapisz) => {
        if (zapisz) {
            try { storage.setItem(INFO_AI_KEY, new Date().toISOString()); } catch (e) { /* prywatne okno: pokaże się jeszcze raz */ }
        }
        zamknieteWTejSesji = true;
        scrim.remove();
    };
    ok.addEventListener('click', () => zamknij(box.checked));
    scrim.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') zamknij(false);
        // Fokus zostaje w oknie (aria-modal): Tab krąży między polem a przyciskiem.
        if (e.key === 'Tab') {
            e.preventDefault();
            (document.activeElement === ok ? box : ok).focus();
        }
    });

    document.body.appendChild(scrim);
    try { ok.focus({ preventScroll: true }); } catch (e) { ok.focus(); }
    return scrim;
}
