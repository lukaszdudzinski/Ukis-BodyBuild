// „Usuń wszystkie moje dane” (zgłoszenie 60, decyzja właściciela 2026-12-18).
// Przycisk w Serwisie zapisuje flagę i przeładowuje stronę. Przy następnym starcie, zanim cokolwiek otworzy bazę,
// `wykonajZaplanowaneUsuwanie()` kasuje dane BodyBuild z telefonu: bazę SQLite (OPFS), zdjęcia (IndexedDB),
// klucz urządzenia Strefy trenera, zapasową bazę trybu testowego i ustawienia z localStorage.
// Usuwanie przy otwartej bazie nie działa (plik jest zablokowany), dlatego idzie dopiero po przeładowaniu.
//
// Domena lukaszdudzinski.github.io jest wspólna dla aplikacji UKIS (AGENTS.md, zasada 1): nie ma tu
// localStorage.clear() ani usuwania cudzych plików. Klucze wspólne z innymi aplikacjami i stara baza kvvfs
// znikają tylko na własnym adresie aplikacji (ukibodybuild.pl, także localhost w testach).
// Pliki aplikacji w Cache Storage i service worker zostają: to nie są dane użytkownika, a aplikacja działa dalej offline.
import { SETTINGS_KEYS, LOCAL_KEYS, SKIPPED_KEYS } from './backupScope.js';

export const FLAGA_USUWANIA = 'ukis.bodybuild.usun-wszystko';
export const HOST_WSPOLNY = 'lukaszdudzinski.github.io';
export const PLIK_BAZY = 'ukis_bodybuild.sqlite3';
export const BAZY_IDB = ['UkiBodyBuildMedia', 'ukis-bodybuild-strefa', 'ukis.bodybuild.baza-zapasowa'];
// Klucze, z których korzystają też inne aplikacje UKIS w domenie github.io.
export const KLUCZE_WSPOLNE = ['userNick', 'uki-avatar', 'uki-custom-wallpaper', 'theme', 'uki_error_logs'];
const PREFIKSY_WLASNE = ['ukis.bodybuild.', 'uki-bodybuild-'];
const PREFIKSY_WSPOLNE = ['kvvfs-'];

export function zaplanujUsuwanie(storage = localStorage) {
    storage.setItem(FLAGA_USUWANIA, new Date().toISOString());
}

export function usuwanieZaplanowane(storage = localStorage) {
    try { return storage.getItem(FLAGA_USUWANIA) !== null; } catch (e) { return false; }
}

// Klucze do usunięcia z danego magazynu (localStorage albo sessionStorage).
export function kluczeDoUsuniecia(storage, hostname) {
    const wlasnyAdres = hostname !== HOST_WSPOLNY;
    const znane = new Set([...SETTINGS_KEYS, ...LOCAL_KEYS, ...Object.keys(SKIPPED_KEYS)]);
    const wynik = [];
    for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key === null) continue;
        const wspolny = KLUCZE_WSPOLNE.includes(key) || PREFIKSY_WSPOLNE.some(p => key.startsWith(p));
        if (wspolny) {
            if (wlasnyAdres) wynik.push(key);
            continue;
        }
        if (znane.has(key) || PREFIKSY_WLASNE.some(p => key.startsWith(p))) wynik.push(key);
    }
    return wynik;
}

function usunBazeIdb(idb, name) {
    return new Promise((resolve) => {
        let req;
        try { req = idb.deleteDatabase(name); } catch (e) { resolve(false); return; }
        req.onsuccess = () => resolve(true);
        req.onerror = () => resolve(false);
        // Zablokowana (otwarte połączenie w innej karcie): usunie się po jej zamknięciu, nie czekamy w nieskończoność.
        req.onblocked = () => setTimeout(() => resolve(false), 1500);
    });
}

async function usunPlikiBazy(storageManager) {
    if (!storageManager || typeof storageManager.getDirectory !== 'function') return [];
    const usuniete = [];
    try {
        const root = await storageManager.getDirectory();
        const nazwy = [];
        for await (const name of root.keys()) {
            if (name.startsWith(PLIK_BAZY)) nazwy.push(name);
        }
        for (const name of nazwy) {
            try { await root.removeEntry(name, { recursive: true }); usuniete.push(name); } catch (e) { /* kolejny plik */ }
        }
    } catch (e) { /* OPFS niedostępny (np. tryb prywatny Safari) */ }
    return usuniete;
}

// Wykonuje zaplanowane usuwanie. Zwraca true, gdy coś zostało usunięte (wtedy strona przeładuje się na czysto).
export async function wykonajZaplanowaneUsuwanie({
    storage = localStorage,
    session = typeof sessionStorage !== 'undefined' ? sessionStorage : null,
    hostname = location.hostname,
    idb = typeof indexedDB !== 'undefined' ? indexedDB : null,
    storageManager = typeof navigator !== 'undefined' ? navigator.storage : null,
} = {}) {
    if (!usuwanieZaplanowane(storage)) return false;
    await usunPlikiBazy(storageManager);
    if (idb) {
        for (const name of BAZY_IDB) await usunBazeIdb(idb, name);
    }
    for (const s of [storage, session]) {
        if (!s) continue;
        for (const key of kluczeDoUsuniecia(s, hostname)) {
            try { s.removeItem(key); } catch (e) { /* kolejny klucz */ }
        }
    }
    // Flaga ma prefiks ukis.bodybuild., więc zniknęła razem z resztą; na wszelki wypadek jeszcze raz.
    try { storage.removeItem(FLAGA_USUWANIA); } catch (e) { /* brak */ }
    return true;
}
