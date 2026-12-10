// Zgoda na funkcje AI (RODO art. 9 i AI Act art. 50; pytanie właściciela 2026-12-06).
// Czat z Edwardem, Analizy AI i rozpoznawanie posiłków wysyłają dane (także o zdrowiu) przez serwer w Cloudflare
// do Google Gemini. Przed pierwszym wysłaniem użytkownik dostaje informację i decyduje; zgodę cofa w Profilu.

export const AI_ZGODA_KEY = 'ukis.bodybuild.ai.zgoda';
export const AI_DOPISEK = 'Odpowiedź przygotowała sztuczna inteligencja (Google Gemini). Może zawierać błędy i nie zastępuje lekarza ani dietetyka.';
export const AI_ZGODA_TYTUL = 'Funkcje AI';
export const AI_ZGODA_TRESC = 'Czat z Edwardem, Analizy AI i rozpoznawanie posiłków korzystają ze sztucznej inteligencji Google Gemini. '
    + 'Aby przygotować odpowiedź, aplikacja wyśle przez swój serwer w Cloudflare do Google potrzebne dane: Twoje pytanie, '
    + 'a przy analizach także pomiary (np. wagę i poziom tkanki tłuszczowej), wiek, płeć, dietę, treningi albo zdjęcia posiłków. '
    + 'Google może wykorzystywać te dane zgodnie ze swoimi warunkami. Dane klientów ze Strefy trenera nigdy nie trafiają do AI. '
    + 'Zgodę możesz cofnąć w Profilu → Zaawansowane.';

const czytaj = (storage) => {
    try { return storage.getItem(AI_ZGODA_KEY); } catch (e) { return null; }
};

export function hasAiConsent(storage = localStorage) {
    return !!czytaj(storage);
}

export function giveAiConsent(storage = localStorage, now = new Date()) {
    try { storage.setItem(AI_ZGODA_KEY, now.toISOString()); } catch (e) { /* prywatne okno */ }
}

export function withdrawAiConsent(storage = localStorage) {
    try { storage.removeItem(AI_ZGODA_KEY); } catch (e) { /* prywatne okno */ }
}

// Okno z-dialog: true po „Zgadzam się”, false po „Nie teraz”, Escape albo kliknięciu w tło.
export function askAiConsent() {
    return new Promise((resolve) => {
        const poprzedni = document.activeElement;
        const scrim = document.createElement('div');
        scrim.className = 'z-dialog-scrim';
        scrim.id = 'ai-zgoda';
        const okno = document.createElement('div');
        okno.className = 'z-dialog';
        okno.setAttribute('role', 'dialog');
        okno.setAttribute('aria-modal', 'true');
        okno.setAttribute('aria-labelledby', 'ai-zgoda-tytul');
        okno.setAttribute('aria-describedby', 'ai-zgoda-opis');
        const tytul = document.createElement('h2');
        tytul.id = 'ai-zgoda-tytul';
        tytul.className = 'z-hd';
        tytul.textContent = AI_ZGODA_TYTUL;
        const opis = document.createElement('p');
        opis.id = 'ai-zgoda-opis';
        opis.className = 'z-sub';
        opis.textContent = AI_ZGODA_TRESC;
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
        okno.append(tytul, opis, akcje);
        scrim.append(okno);
        scrim.addEventListener('click', (e) => { if (e.target === scrim) koniec(false); });
        document.addEventListener('keydown', klawisz, true);
        document.body.append(scrim);
        tak.focus();
    });
}

// Przed każdym wysłaniem do AI: true, gdy zgoda jest albo właśnie została udzielona.
export async function ensureAiConsent() {
    if (hasAiConsent()) return true;
    return askAiConsent();
}

// Silniki AI wołają to tuż przed wysłaniem: bez zgody nic nie wychodzi z telefonu.
export function assertAiConsent() {
    if (!hasAiConsent()) throw new Error('BRAK_ZGODY_AI');
}
