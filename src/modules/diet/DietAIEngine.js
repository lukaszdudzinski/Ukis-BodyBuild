import { assertAiConsent } from '../ai/aiConsent.js';
import { naglowkiAi } from '../ai/aiBezplatne.js';
import { assertAiDostepne } from '../ai/aiWylaczone.js';
import { porownajWTle } from '../ai/porownanie.js';
import { wyslijRaz, wyslijZPonowieniem } from '../ai/aiKlient.js';

// Fragment odpowiedzi do logu: bez zdjęć (base64), bez opisu posiłku i bez znaczników HTML
// (panel Serwis → Logi błędów wstawia wpisy przez innerHTML).
const safeSnippet = (text, contextText) => {
    let s = String(text || '');
    if (contextText) s = s.split(contextText).join('[opis]');
    return s
        .replace(/data:[^\s"']+/g, '[base64]')
        .replace(/[A-Za-z0-9+/=]{100,}/g, '[base64]')
        .replace(/</g, '‹')
        .replace(/>/g, '›')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 160);
};

export const DietAIEngine = {
    // Przerwy przed kolejnymi próbami (wykładniczo) + losowy rozrzut, żeby klienci nie wracali naraz.
    retryDelaysMs: [2000, 4000, 8000],
    retryJitterMs: 1000,

    analyzeImage: async (imagesBase64, contextText) => {
        assertAiDostepne();
        assertAiConsent();
        // Z LocalStorage pobieramy URL do naszego Workera Cloudflare (lub używamy domyślnego dla wszystkich klientów)
        if (window.PremiumUI && !window.PremiumUI.checkPremium()) {
            window.PremiumUI.showPremiumPaywall();
            return { error: "Wymagany dostęp premium." };
        }

        const workerUrl = localStorage.getItem('dietWorkerUrl') || 'https://uki-dieta.lukasz-dudzinski.workers.dev';

        if (!workerUrl) {
            throw new Error("Brak skonfigurowanego adresu serwera (Workera Cloudflare) w Ustawieniach!");
        }

        // Upewniamy się, że URL jest poprawny
        let cleanUrl = workerUrl.trim();
        if (!cleanUrl.startsWith('http')) {
            cleanUrl = 'https://' + cleanUrl;
        }

        let imageList = [];
        if (Array.isArray(imagesBase64)) {
            imageList = imagesBase64.filter(Boolean);
        } else if (imagesBase64) {
            imageList = [imagesBase64];
        }

        try {
            return await wyslijZPonowieniem({
                retryDelaysMs: DietAIEngine.retryDelaysMs,
                retryJitterMs: DietAIEngine.retryJitterMs,
                wyslij: () => DietAIEngine.requestOnce(cleanUrl, imageList, contextText),
                onRetry: (label, sekundy, proba, max) => {
                    const loadingText = document.getElementById('diet-loading-text');
                    if (loadingText) {
                        loadingText.innerText = `${label} Ponawiam za ${sekundy} s (próba ${proba}/${max})...`;
                    }
                }
            });
        } catch (failure) {
            failure.diag = DietAIEngine.describeFailure(failure, {
                ...failure.proby, images: imageList.length, contextText
            });
            throw failure;
        }
    },

    // Jedno zapytanie do workera. Rzuca błąd z polami: status, raw, model, retryable, kind.
    requestOnce: async (url, imageList, contextText) => {
        const zapytanie = {
            images: imageList,
            imageBase64: imageList.length > 0 ? imageList[0] : null,
            contextText: contextText
        };
        return wyslijRaz({
            url,
            body: zapytanie,
            headers: naglowkiAi(), // z identyfikatorem telefonu do dziennego limitu (zlecenie 63)
            waliduj: (body) => !!body.food_name && typeof body.calories !== 'undefined',
            // Tylko u właściciela: to samo zapytanie w tle do Gemini, do dziennika porównań. Bez `await`.
            naOdpowiedz: (body, response) => {
                porownajWTle({ rodzaj: 'posilek', url, body: zapytanie, gemma: body, modelGemma: response.headers?.get('X-Ukis-AI') });
            }
        });
    },

    // Jednolinijkowy opis do Serwis → Logi błędów: bez zdjęć i bez treści opisu posiłku.
    describeFailure: (error, { attempt, maxAttempts, startedAt, images, contextText }) => {
        const parts = [`HTTP ${error.status || '—'}`];
        if (error.model) parts.push(`model ${error.model}`);
        parts.push(`próby ${attempt}/${maxAttempts}`);
        parts.push(`${((Date.now() - startedAt) / 1000).toFixed(1)} s`);
        parts.push(`zdjęć ${images}`);
        if (error.raw) parts.push(`odp: "${safeSnippet(error.raw, contextText)}"`);
        return parts.join(' | ');
    }
};
