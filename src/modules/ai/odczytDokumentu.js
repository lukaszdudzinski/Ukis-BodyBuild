// Odczyt liczb ze zdjęcia dokumentu (np. wydruku z wagi składu ciała) przez serwer AI. Bez DOM.
// Rodzaje dokumentów i ich pola zna serwer (akcja `odczyt`).
import { assertAiConsent } from './aiConsent.js';
import { naglowkiAi } from './aiBezplatne.js';
import { assertAiDostepne } from './aiWylaczone.js';
import { wyslijRaz, wyslijZPonowieniem } from './aiKlient.js';

const DOMYSLNY_WORKER = 'https://uki-dieta.lukasz-dudzinski.workers.dev';

// Adres serwera AI jak w Diecie: podany, z ustawień albo domyślny; bez schematu dostaje https.
const adresWorkera = (url) => {
    const adres = (url || localStorage.getItem('dietWorkerUrl') || DOMYSLNY_WORKER).trim();
    return adres.startsWith('http') ? adres : `https://${adres}`;
};

const toObiekt = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

// Zwraca { pola, nie_wydruk }. `zdjecia`: tablica data URL (tylko wycinki wybrane przez użytkownika).
// Błędy i odmowy jak w Diecie (aiKlient.js); opcje ponawiania i `signal` jak w wyslijZPonowieniem.
export async function odczytaj(rodzaj, zdjecia, { url, onRetry, retryDelaysMs, retryJitterMs, signal } = {}) {
    const adres = adresWorkera(url);
    const body = await wyslijZPonowieniem({
        // Dostęp i zgoda przed każdą próbą: w przerwie przed ponowieniem użytkownik mógł je cofnąć.
        wyslij: async () => {
            assertAiDostepne();
            assertAiConsent();
            return wyslijRaz({
                url: adres,
                body: { action: 'odczyt', rodzaj, images: zdjecia },
                headers: naglowkiAi(),
                waliduj: (o) => o.nie_wydruk === true || toObiekt(o.pola),
                signal
            });
        },
        onRetry,
        retryDelaysMs,
        retryJitterMs,
        signal
    });
    return { pola: toObiekt(body.pola) ? body.pola : {}, nie_wydruk: body.nie_wydruk === true };
}
