// wyglad: zar
// Wersja testowa: wsparcie AI jest wyłączone (decyzja właściciela 2026-12-22). Osoby z kodem korzystają z modelu Gemma na
// serwerach Cloudflare (2026-12-25), bo bezpłatnego Gemini nie wolno używać w aplikacji dla użytkowników w UE. Każda funkcja AI pokazuje komunikat i nic nie
// wysyła; serwer AI w Cloudflare też odrzuca zapytania, także ze starszych wersji aplikacji.
// Wyjątek: kod dostępu (Profil → Zaawansowane), który sprawdza serwer. Włączenie dla wszystkich: AI_DLA_WSZYSTKICH
// tutaj i zmienna AI_DLA_WSZYSTKICH = "tak" na serwerze.
export const AI_DLA_WSZYSTKICH = false;
export const AI_KOD_KEY = 'ukis.bodybuild.ai.kod';
export const NAGLOWEK_KODU = 'X-Ukis-Kod-AI';

export const AI_WYLACZONE_TYTUL = 'AI jest wyłączone';
export const AI_WYLACZONE = 'Funkcje AI są jeszcze w testach i na razie nie są dostępne dla wszystkich.';
export const AI_WYLACZONE_RESZTA = 'Reszta aplikacji działa normalnie.';
export const AI_WYLACZONE_DIETA = 'Posiłek zapiszesz ręcznie, także ze zdjęciem: dotknij „Dodaj posiłek”.';
export const AI_WYLACZONE_ANALIZY = 'Zapisane wcześniej analizy możesz dalej czytać.';
export const AI_WYLACZONE_KOD = 'Sprawdź kod dostępu w Profil → Zaawansowane.';
const OKNO_ID = 'ai-wylaczone';

export function kodAi(storage = localStorage) {
    try { return (storage.getItem(AI_KOD_KEY) || '').trim(); } catch (e) { return ''; }
}

export function zapiszKodAi(kod, storage = localStorage) {
    const k = String(kod || '').trim();
    try {
        if (k) storage.setItem(AI_KOD_KEY, k);
        else storage.removeItem(AI_KOD_KEY);
    } catch (e) { /* prywatne okno */ }
}

export function aiDostepne(storage = localStorage) {
    return AI_DLA_WSZYSTKICH || !!kodAi(storage);
}

// Silniki AI wołają to przed zebraniem danych i wysłaniem.
export function assertAiDostepne() {
    if (!aiDostepne()) throw Object.assign(new Error(AI_WYLACZONE), { dlaUzytkownika: true });
}

// Odmowa serwera (obiekt albo surowy tekst): komunikat dla użytkownika albo null.
export function wylaczoneZOdpowiedzi(odpowiedz) {
    let body = odpowiedz;
    if (typeof odpowiedz === 'string') {
        try { body = JSON.parse(odpowiedz); } catch (e) { return null; }
    }
    if (!body || body.kod !== 'ai-wylaczone') return null;
    return kodAi() ? `${AI_WYLACZONE} ${AI_WYLACZONE_KOD}` : AI_WYLACZONE;
}

// Wejścia do AI: true, gdy AI działa; w innym razie okno z komunikatem i false.
export function wymagajAi(dopisek = AI_WYLACZONE_RESZTA) {
    if (aiDostepne()) return true;
    pokazAiWylaczone(dopisek);
    return false;
}

export function pokazAiWylaczone(dopisek = AI_WYLACZONE_RESZTA) {
    if (document.getElementById(OKNO_ID)) return;
    const poprzedni = document.activeElement;
    const scrim = document.createElement('div');
    scrim.id = OKNO_ID;
    scrim.className = 'z-dialog-scrim';
    const okno = document.createElement('div');
    okno.className = 'z-dialog';
    okno.setAttribute('role', 'dialog');
    okno.setAttribute('aria-modal', 'true');
    okno.setAttribute('aria-labelledby', `${OKNO_ID}-tytul`);
    okno.setAttribute('aria-describedby', `${OKNO_ID}-opis`);
    const tytul = document.createElement('h2');
    tytul.id = `${OKNO_ID}-tytul`;
    tytul.className = 'z-hd';
    tytul.textContent = AI_WYLACZONE_TYTUL;
    const opis = document.createElement('p');
    opis.id = `${OKNO_ID}-opis`;
    opis.className = 'z-sub';
    opis.textContent = `${AI_WYLACZONE} ${dopisek}`;
    const akcje = document.createElement('div');
    akcje.className = 'z-dialog-actions';
    const ok = document.createElement('button');
    ok.type = 'button';
    ok.className = 'z-btn';
    ok.textContent = 'Rozumiem';
    akcje.append(ok);
    okno.append(tytul, opis, akcje);
    scrim.append(okno);

    const zamknij = () => {
        document.removeEventListener('keydown', klawisz, true);
        scrim.remove();
        if (poprzedni && poprzedni !== document.body && document.contains(poprzedni)) poprzedni.focus();
    };
    // Jedyny przycisk: Tab zostaje na nim, Escape zamyka.
    const klawisz = (e) => {
        if (!scrim.isConnected) { document.removeEventListener('keydown', klawisz, true); return; }
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); zamknij(); }
        if (e.key === 'Tab') { e.preventDefault(); ok.focus(); }
    };
    ok.addEventListener('click', zamknij);
    scrim.addEventListener('click', (e) => { if (e.target === scrim) zamknij(); });
    document.addEventListener('keydown', klawisz, true);
    document.body.append(scrim);
    ok.focus({ preventScroll: true });
}
