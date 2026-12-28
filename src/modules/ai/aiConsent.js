// Zgoda na funkcje AI (RODO art. 9 i AI Act art. 50; pytanie właściciela 2026-12-06).
// Czat z Edwardem, Analizy AI i rozpoznawanie posiłków wysyłają dane (także o zdrowiu) na serwer w Cloudflare, gdzie
// działa model Gemma. Przed pierwszym wysłaniem użytkownik dostaje informację i decyduje; zgodę cofa w Profilu.
// Zgoda zapisuje wersję opisu (AI_ZGODA_WERSJA). Zgoda bez wersji albo ze starszą wersją nie wystarcza: przy następnym
// użyciu AI okno pokazuje się raz z nowym opisem (decyzja właściciela 2026-12-17, zlecenie 56 pkt 7).
import { notkaAiHtml, poZamknieciuOknaInfo } from './aiBezplatne.js';

export const AI_ZGODA_KEY = 'ukis.bodybuild.ai.zgoda';
// Wersja opisu zgody: zmiana opisu danych wysyłanych do AI = nowa wersja (wtedy wszyscy widzą okno jeszcze raz).
// 2: czat wysyła też podsumowanie danych z aplikacji (zlecenie 53).
// 3: Analizy AI wysyłają też cel kalorii i makro; wprost: bez nazwiska i danych kontaktowych (właściciel 2026-12-22).
// 4: Gemma na serwerach Cloudflare zamiast Google Gemini, czyli inny odbiorca danych (właściciel 2026-12-25, UBB-81).
// 5: odczyt wyniku z wagi składu ciała w Pomiarach: wychodzi też wycinek zdjęcia wyniku (27.12.2026, UBB-62).
export const AI_ZGODA_WERSJA = 5;
export const AI_DOPISEK = 'To sugestia sztucznej inteligencji (model Gemma), a nie zalecenie lekarza ani dietetyka. Może zawierać błędy.';
export const AI_ZGODA_TYTUL = 'Funkcje AI';
// Kto zgodził się na starszy opis (Google Gemini), dostaje w tym samym oknie jednorazową informację o zmianie modelu.
export const AI_ZGODA_TYTUL_ZMIANA = 'Zmieniliśmy model AI';
// Kto zgodził się już na Gemmę (od wersji 4), dla tego model się nie zmienił: doszła tylko nowa funkcja.
export const AI_ZGODA_TYTUL_FUNKCJA = 'Nowa funkcja AI';
export const AI_ZGODA_WERSJA_GEMMA = 4;
const WSTEP = 'Czat z Edwardem, Analizy AI, rozpoznawanie posiłków i odczyt wyniku z wagi składu ciała korzystają z modelu sztucznej inteligencji Gemma, który działa na serwerach Cloudflare.';
const WSTEP_ZMIANA = 'Czat z Edwardem, Analizy AI i rozpoznawanie posiłków korzystają teraz z modelu Gemma, który działa na serwerach Cloudflare. '
    + 'Wcześniej był to Google Gemini. Dane do analizy wysyłamy teraz do Cloudflare zamiast do Google, dlatego prosimy o zgodę jeszcze raz. '
    + 'Doszedł też odczyt wyniku z wagi składu ciała w Pomiarach.';
const WSTEP_FUNKCJA = 'W Pomiarach możesz teraz wczytać wynik z wagi składu ciała ze zdjęcia. Odczytuje go model sztucznej inteligencji Gemma na serwerach Cloudflare, '
    + 'ten sam, z którego korzystają czat z Edwardem, Analizy AI i rozpoznawanie posiłków. Aplikacja będzie wysyłać nowy rodzaj danych, dlatego prosimy o zgodę jeszcze raz.';

// Tytuł i wstęp zależą od tego, na który opis użytkownik zgodził się wcześniej (null: nie było zgody).
const naglowekOkna = (poprzednia) => {
    if (poprzednia === null) return { tytul: AI_ZGODA_TYTUL, wstep: WSTEP };
    return poprzednia < AI_ZGODA_WERSJA_GEMMA
        ? { tytul: AI_ZGODA_TYTUL_ZMIANA, wstep: WSTEP_ZMIANA }
        : { tytul: AI_ZGODA_TYTUL_FUNKCJA, wstep: WSTEP_FUNKCJA };
};

export const aiZgodaTresc = (poprzednia = null) => [
    naglowekOkna(poprzednia).wstep,
    'Odpowiedzi AI traktuj jako sugestię. Mogą zawierać błędy i nie zastępują lekarza ani dietetyka. '
    + 'Przy posiłkach podawaj gramaturę, np. „150\u00a0g ryżu, 120\u00a0g kurczaka”. Wtedy wyliczenia i analiza diety będą dokładniejsze.',
    'Aby przygotować odpowiedź, aplikacja wysyła do Cloudflare:',
    '• w czacie: Twoje pytanie i podsumowanie danych z aplikacji (treningi, pomiary, dieta, cel, staż, początek ostatniej Analizy AI, a także płeć i wiek, jeśli je podasz),\n'
    + '• w Analizach AI: podsumowanie treningów, pomiarów, diety, celów kalorii i makro, snu, stażu i nazw Twoich planów treningowych razem z wiekiem i płcią,\n'
    + '• w Pomiarach: wycinek zdjęcia wyniku z wagi składu ciała, który sam zaznaczysz (całe zdjęcie zostaje w telefonie),\n'
    + '• w Diecie: zdjęcie i opis posiłku.',
    'Aplikacja nie wysyła imienia, nazwiska, nicku, adresu, telefonu ani e-maila, a także zdjęć sylwetki i danych ze Strefy trenera. '
    + 'Nie wpisuj takich danych w pytaniach, opisach posiłków ani nazwach planów.',
    'Według dokumentacji Cloudflare Twoje pytania, zdjęcia i odpowiedzi nie służą do trenowania modeli AI i nie są przechowywane po przygotowaniu odpowiedzi, '
    + 'poza wyjątkami, np. gdy wymaga tego prawo. Dane mogą być przetwarzane poza Europejskim Obszarem Gospodarczym, także w\u00a0USA.',
    'Funkcje AI są tylko dla osób, które ukończyły 18 lat. Wybierając „Zgadzam się”, potwierdzasz swój wiek i zgadzasz się na wysyłanie tych danych, także danych o zdrowiu, do analizy przez AI. '
    + 'Zgodę możesz cofnąć w Profil → Zaawansowane → „Cofnij zgodę na AI”.'
].join('\n\n');
// Polityka prywatności (plik polityka-prywatnosci.html w katalogu aplikacji), w nowej karcie jak inne linki zewnętrzne.
export const AI_ZGODA_POLITYKA = 'polityka-prywatnosci.html';

const czytaj = (storage) => {
    try { return storage.getItem(AI_ZGODA_KEY); } catch (e) { return null; }
};

// Zapis zgody: {"wersja": N, "data": ISO}. Dawny zapis (sama data ISO) to zgoda bez wersji, czyli starsza.
export function aiConsentRecord(storage = localStorage) {
    const v = czytaj(storage);
    if (!v) return null;
    try {
        const o = JSON.parse(v);
        if (o && typeof o === 'object' && Number.isFinite(o.wersja)) return { wersja: o.wersja, data: o.data || null };
    } catch (e) { /* dawny zapis: sama data */ }
    return { wersja: 1, data: v };
}

// Wartość zapisu zgody w bieżącej wersji (też dla testów).
export function aiConsentValue(now = new Date()) {
    return JSON.stringify({ wersja: AI_ZGODA_WERSJA, data: now.toISOString() });
}

// Zgoda na bieżący opis (tylko ona pozwala wysyłać dane do AI).
export function hasAiConsent(storage = localStorage) {
    const z = aiConsentRecord(storage);
    return !!z && z.wersja >= AI_ZGODA_WERSJA;
}

// Zgoda udzielona na starszy opis: przy następnym użyciu AI okno pokaże nowy opis.
export function hasOldAiConsent(storage = localStorage) {
    const z = aiConsentRecord(storage);
    return !!z && z.wersja < AI_ZGODA_WERSJA;
}

export function giveAiConsent(storage = localStorage, now = new Date()) {
    try { storage.setItem(AI_ZGODA_KEY, aiConsentValue(now)); } catch (e) { /* prywatne okno */ }
}

export function withdrawAiConsent(storage = localStorage) {
    try { storage.removeItem(AI_ZGODA_KEY); } catch (e) { /* prywatne okno */ }
}

// Okno z-dialog: true po „Zgadzam się”, false po „Nie teraz”, Escape albo kliknięciu w tło.
export function askAiConsent() {
    return new Promise((resolve) => {
        const poprzedni = document.activeElement;
        const poprzednia = hasOldAiConsent() ? aiConsentRecord().wersja : null;
        const scrim = document.createElement('div');
        scrim.className = 'z-dialog-scrim';
        scrim.id = 'ai-zgoda';
        const okno = document.createElement('div');
        okno.className = 'z-dialog ai-zgoda-okno';
        okno.setAttribute('role', 'dialog');
        okno.setAttribute('aria-modal', 'true');
        okno.setAttribute('aria-labelledby', 'ai-zgoda-tytul');
        okno.setAttribute('aria-describedby', 'ai-zgoda-opis');
        const tytul = document.createElement('h2');
        tytul.id = 'ai-zgoda-tytul';
        tytul.className = 'z-hd';
        tytul.textContent = naglowekOkna(poprzednia).tytul;
        const opis = document.createElement('p');
        opis.id = 'ai-zgoda-opis';
        opis.className = 'z-sub';
        opis.textContent = aiZgodaTresc(poprzednia);
        const polityka = document.createElement('p');
        polityka.className = 'z-sub ai-zgoda-polityka';
        const link = document.createElement('a');
        link.href = AI_ZGODA_POLITYKA;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Polityka prywatności';
        polityka.append(link);
        const notka = document.createElement('div');
        notka.innerHTML = notkaAiHtml('ai-zgoda-notka');
        const akcje = document.createElement('div');
        akcje.className = 'z-dialog-actions';
        const koniec = (wynik) => {
            document.removeEventListener('keydown', klawisz, true);
            scrim.remove();
            if (wynik) giveAiConsent();
            if (poprzedni && typeof poprzedni.focus === 'function' && document.contains(poprzedni)) poprzedni.focus();
            resolve(wynik);
        };
        const klawisz = (e) => { if (e.key === 'Escape') { e.preventDefault(); koniec(false); } };
        const przycisk = (tekst, klasa, wynik) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = klasa;
            b.textContent = tekst;
            b.addEventListener('click', () => koniec(wynik));
            akcje.append(b);
            return b;
        };
        przycisk('Nie teraz', 'z-ghost', false);
        const tak = przycisk('Zgadzam się', 'z-btn', true);
        okno.append(tytul, opis, polityka, notka.firstElementChild, akcje);
        scrim.append(okno);
        scrim.addEventListener('click', (e) => { if (e.target === scrim) koniec(false); });
        document.addEventListener('keydown', klawisz, true);
        document.body.append(scrim);
        tak.focus({ preventScroll: true }); // długi opis czyta się od początku, przyciski są pod nim
        okno.scrollTop = 0;
    });
}

// Przed każdym wysłaniem do AI: true, gdy zgoda jest albo właśnie została udzielona.
export async function ensureAiConsent() {
    if (hasAiConsent()) return true;
    // Okno informacji o bezpłatnej aplikacji (aiBezplatne.js) i okno zgody nigdy naraz.
    await poZamknieciuOknaInfo();
    if (hasAiConsent()) return true;
    return askAiConsent();
}

// Silniki AI wołają to tuż przed wysłaniem: bez zgody nic nie wychodzi z telefonu.
export function assertAiConsent() {
    if (!hasAiConsent()) throw new Error('BRAK_ZGODY_AI');
}
