// Nowy adres aplikacji: ukibodybuild.pl (decyzja właściciela 2026-12-06, wariant A: oba adresy działają równolegle).
// Na starym adresie (lukaszdudzinski.github.io) Menu pokazuje kartę z instrukcją przeniesienia danych kopią zapasową.
// Telefon traktuje nowy adres jak osobną aplikację, więc dane trzeba przenieść samemu.

export const NOWY_ADRES = 'https://ukibodybuild.pl/';
export const STARY_HOST = 'lukaszdudzinski.github.io';
export const UKRYTE_KEY = 'ukis.bodybuild.nowy-adres.ukryte';
const UKRYJ_NA_DNI = 3;

export function naStarymAdresie(loc = location) {
    return loc.hostname === STARY_HOST;
}

export function czyPokazac({ loc = location, storage = localStorage, teraz = Date.now() } = {}) {
    if (!naStarymAdresie(loc)) return false;
    let ukryte = null;
    try { ukryte = storage.getItem(UKRYTE_KEY); } catch (e) { /* prywatne okno */ }
    const do_ = ukryte ? Date.parse(ukryte) : NaN;
    return !(Number.isFinite(do_) && do_ > teraz);
}

const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
};

// Karta na górze Menu (pod powitaniem). Zwraca true, gdy ją pokazała.
export function pokazKarteNowegoAdresu(opcje = {}) {
    if (typeof document === 'undefined' || !czyPokazac(opcje)) return false;
    const menu = document.querySelector('#welcome-screen .z-menu-witaj');
    if (!menu || document.getElementById('nowy-adres')) return false;
    const karta = el('section', 'z-card nowy-adres');
    karta.id = 'nowy-adres';
    karta.setAttribute('aria-labelledby', 'nowy-adres-tytul');
    const tytul = el('h2', 'z-hd nowy-adres-tytul', 'BodyBuild ma nowy adres: ukibodybuild.pl');
    tytul.id = 'nowy-adres-tytul';
    const opis = el('p', 'z-sub', 'Ta aplikacja dalej działa, ale nowe wersje będą też pod nowym adresem. Telefon traktuje go jak osobną aplikację, więc dane przenieś kopią zapasową:');
    const kroki = el('ol', 'nowy-adres-kroki');
    [
        'Tutaj: Serwis (klucz na dolnym pasku) → Kopia zapasowa → „Utwórz kopię”.',
        'Otwórz ukibodybuild.pl w Safari (Android: w Chrome) i zainstaluj aplikację jak wcześniej.',
        'W nowej aplikacji: Serwis → Kopia zapasowa → „Przywróć z pliku”.',
    ].forEach((t) => kroki.append(el('li', null, t)));
    const akcje = el('div', 'nowy-adres-akcje');
    const otworz = el('a', 'z-btn', 'Otwórz ukibodybuild.pl');
    otworz.href = NOWY_ADRES;
    otworz.target = '_blank';
    otworz.rel = 'noopener';
    const pozniej = el('button', 'z-ghost', 'Przypomnij za 3 dni');
    pozniej.type = 'button';
    pozniej.addEventListener('click', () => {
        try { localStorage.setItem(UKRYTE_KEY, new Date(Date.now() + UKRYJ_NA_DNI * 86400000).toISOString()); } catch (e) { /* prywatne okno */ }
        karta.remove();
    });
    akcje.append(otworz, pozniej);
    karta.append(tytul, opis, kroki, akcje);
    menu.after(karta);
    return true;
}
