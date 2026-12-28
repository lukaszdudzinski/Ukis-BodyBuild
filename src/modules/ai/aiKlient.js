// Wspólny klient serwera AI: czytanie odpowiedzi, rozpoznanie błędu, ponawianie. Bez DOM.
// Korzystają z niego Dieta (DietAIEngine.js) i odczyt dokumentu (odczytDokumentu.js).
import { AI_LIMIT_WYCZERPANY, limitTelefonuZOdpowiedzi } from './aiBezplatne.js';
import { wylaczoneZOdpowiedzi } from './aiWylaczone.js';

const OVERLOAD_MSG = "Serwery AI są teraz przeciążone. Spróbuj ponownie za kilka minut.";
const NETWORK_MSG = "Brak połączenia z internetem lub serwer jest nieosiągalny.";
const INVALID_MSG = "Serwer AI zwrócił nieprawidłową odpowiedź. Spróbuj ponownie.";
const INCOMPLETE_MSG = "Serwer AI zwrócił niepełne dane. Spróbuj zrobić wyraźniejsze zdjęcie.";

// Treść napisu w trakcie oczekiwania na kolejną próbę (zależnie od rodzaju błędu).
const RETRY_LABELS = {
    overload: 'Serwery AI są przeciążone.',
    network: 'Brak połączenia.',
    invalid: 'Nieprawidłowa odpowiedź serwera.'
};

// Odmowy serwera właściwe dla aplikacji. Inna aplikacja poda własne w classifyFailure.
const ODMOWY = {
    wylaczone: wylaczoneZOdpowiedzi,
    limitTelefonu: limitTelefonuZOdpowiedzi,
    komunikatLimitu: AI_LIMIT_WYCZERPANY // wspólny tekst limitu (aiBezplatne.js, zlecenie 56)
};

const isQuotaText = (text) => /exceeded your current quota|quota exceeded/i.test(text);
const isOverloadText = (text) => /high demand|overloaded|UNAVAILABLE/i.test(text);

// Błąd z danymi do diagnostyki (kod HTTP, model, surowa odpowiedź). `retryable` decyduje o ponowieniu.
const aiError = (message, info = {}) => Object.assign(new Error(message), info);

// Użytkownik przerwał (AbortSignal): to nie błąd sieci, więc bez ponawiania. Wywołujący nie pokazuje tego jako błędu.
const przerwane = () => aiError('Przerwano zapytanie do AI.', { kind: 'przerwane' });

// Przerwa przed kolejną próbą; po przerwaniu kończy się od razu błędem „przerwane”.
const przerwa = (ms, signal) => new Promise((resolve, reject) => {
    if (signal?.aborted) {
        reject(przerwane());
        return;
    }
    let czas;
    const naPrzerwanie = () => {
        clearTimeout(czas);
        reject(przerwane());
    };
    czas = setTimeout(() => {
        signal?.removeEventListener('abort', naPrzerwanie);
        resolve();
    }, ms);
    signal?.addEventListener('abort', naPrzerwanie, { once: true });
});

// Model bywa „gadatliwy”: wstęp przed JSON-em, znaczniki ```json, komentarz po nim.
// Zwraca obiekt albo null (nigdy nie rzuca SyntaxError).
export const parseJsonLoose = (text) => {
    const tryParse = (s) => {
        try {
            const v = JSON.parse(s);
            return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
        } catch (e) {
            return null;
        }
    };
    const trimmed = (text || '').replace(/```(?:json)?/gi, '').trim();
    if (!trimmed) return null;
    const direct = tryParse(trimmed);
    if (direct) return direct;
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    return start !== -1 && end > start ? tryParse(trimmed.slice(start, end + 1)) : null;
};

// Mapowanie odpowiedzi błędu (zarówno starego workera: 500 + tekst, jak i nowego: prawdziwy kod + pola).
export const classifyFailure = (status, raw, body, odmowy = ODMOWY) => {
    const errText = body && typeof body.error === 'string' ? body.error : raw;
    const info = { status, raw, model: body && body.model };

    // AI wyłączone w wersji testowej (serwer: 403 ai-wylaczone): bez ponawiania.
    const wylaczone = odmowy.wylaczone(body);
    if (wylaczone) return aiError(wylaczone, { ...info, kind: 'ai-wylaczone' });

    // Dzienny limit tego telefonu (serwer: 429 limit-telefonu, zlecenie 63): bez ponawiania, liczba z serwera.
    const limitTelefonu = odmowy.limitTelefonu(body);
    if (limitTelefonu) return aiError(limitTelefonu, { ...info, kind: 'limit-telefonu' });

    if (status === 429 || isQuotaText(errText)) {
        if (body && body.quota === 'minute') {
            const wait = body.retryAfterSec || 60;
            return aiError(`Za dużo zapytań do AI w tej minucie. Spróbuj ponownie za ${wait} s.`, info);
        }
        return aiError(odmowy.komunikatLimitu, info);
    }
    // Nowy worker: model odpowiedział, ale bez poprawnego JSON-a (kolejna próba zwykle się udaje).
    if (body && body.reason === 'invalid_output') {
        return aiError(INVALID_MSG, { ...info, retryable: true, kind: 'invalid' });
    }
    if ([502, 503, 504, 528].includes(status) || isOverloadText(errText)) {
        return aiError(OVERLOAD_MSG, { ...info, retryable: true, kind: 'overload' });
    }
    if (body && typeof body.error === 'string' && body.error) {
        return aiError(body.error, info);
    }
    return aiError(`Wystąpił błąd serwera AI (HTTP ${status}). Spróbuj ponownie.`, info);
};

// Jedno zapytanie do workera. Rzuca błąd z polami: status, raw, model, retryable, kind.
// `waliduj(body)` zwraca false, gdy odpowiedzi brakuje danych. `naOdpowiedz(body, response)` po udanej odpowiedzi.
// `signal` (opcjonalny AbortSignal) przerywa zapytanie: błąd z kind „przerwane”.
export async function wyslijRaz({ url, body, headers, waliduj, naOdpowiedz, signal }) {
    if (signal?.aborted) throw przerwane();
    let response;
    try {
        response = await fetch(url, { method: "POST", headers, body: JSON.stringify(body), ...(signal && { signal }) });
    } catch (error) {
        if (signal?.aborted) throw przerwane();
        // Chrome: „Failed to fetch”, Safari: „Load failed” — każdy błąd samego fetch to problem z siecią.
        throw aiError(NETWORK_MSG, { retryable: true, kind: 'network', raw: String(error) });
    }

    let raw = '';
    try {
        raw = await response.text();
    } catch (e) {
        if (signal?.aborted) throw przerwane();
        throw aiError(NETWORK_MSG, { status: response.status, retryable: true, kind: 'network', raw: String(e) });
    }
    const odpowiedz = parseJsonLoose(raw);

    if (!response.ok) {
        throw classifyFailure(response.status, raw, odpowiedz);
    }

    if (!odpowiedz) {
        throw aiError(INVALID_MSG, { status: response.status, raw, retryable: true, kind: 'invalid' });
    }
    if (odpowiedz.error) {
        throw classifyFailure(response.status, raw, odpowiedz);
    }
    if (waliduj && !waliduj(odpowiedz)) {
        throw aiError(INCOMPLETE_MSG, { status: response.status, raw });
    }
    if (naOdpowiedz) naOdpowiedz(odpowiedz, response);
    return odpowiedz;
}

// Zapytanie z ponowieniami błędów przejściowych. Liczba prób = retryDelaysMs.length + 1.
// Przed każdą przerwą: onRetry(napis, sekundy, numerNastępnejPróby, liczbaPrób).
// Ostateczny błąd dostaje `proby` = { attempt, maxAttempts, startedAt } (do diagnostyki).
// `wyslij` pozwala podmienić pojedyncze zapytanie (domyślnie wyslijRaz z podanymi danymi).
// `signal` (opcjonalny AbortSignal) kończy także przerwę między próbami; po przerwaniu nic więcej nie wychodzi.
export async function wyslijZPonowieniem({
    url, body, headers, waliduj,
    retryDelaysMs = [2000, 4000, 8000], retryJitterMs = 1000, onRetry, signal,
    wyslij = () => wyslijRaz({ url, body, headers, waliduj, signal })
}) {
    const maxAttempts = retryDelaysMs.length + 1;
    const startedAt = Date.now();

    for (let attempt = 1; ; attempt++) {
        if (signal?.aborted) throw przerwane();
        let failure;
        try {
            return await wyslij();
        } catch (error) {
            failure = error;
        }
        if (signal?.aborted) throw przerwane();

        if (!failure.retryable || attempt >= maxAttempts) {
            failure.proby = { attempt, maxAttempts, startedAt };
            throw failure;
        }

        const delay = retryDelaysMs[attempt - 1] + Math.random() * retryJitterMs;
        if (onRetry) {
            const label = RETRY_LABELS[failure.kind] || 'Błąd serwera.';
            onRetry(label, Math.max(1, Math.round(delay / 1000)), attempt + 1, maxAttempts);
        }
        await przerwa(delay, signal);
    }
}
