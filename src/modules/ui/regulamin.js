// wyglad: zar
// Akceptacja regulaminu (decyzja właściciela 2026-12-22): pierwsze okno po uruchomieniu zainstalowanej aplikacji, przed
// powitaniem Edwarda i „Co nowego?”. Nie da się go zamknąć inaczej niż przyciskiem. Pozostałe okna startowe czekają
// (UkiAppStart.whenWelcomeClosed w app-start.js). Zmiana treści regulaminu, która wymaga ponownej akceptacji:
// podnieś REGULAMIN_WERSJA i datę w regulamin.html.
export const REGULAMIN_KEY = 'ukis.bodybuild.regulamin';
export const REGULAMIN_WERSJA = 1;
export const REGULAMIN_ID = 'regulamin-okno';
export const REGULAMIN_ZAAKCEPTOWANY = 'regulaminZaakceptowany';

export const REGULAMIN_TYTUL = 'Zanim zaczniesz';
export const REGULAMIN_WSTEP = 'Aby korzystać z aplikacji, zaakceptuj regulamin. Najważniejsze:';
export const REGULAMIN_PUNKTY = [
    'Masz ukończone 18 lat albo zgodę rodzica lub opiekuna.',
    'Aplikacja nie zastępuje lekarza, dietetyka ani trenera. Przy chorobie, urazie lub ciąży najpierw skonsultuj się z lekarzem.',
    'Twoje dane są zapisane na tym telefonie. Kopię zapasową robisz samodzielnie.',
    'To wersja testowa. Mogą zdarzyć się błędy i przerwy w działaniu.'
];
export const REGULAMIN_ODMOWA = 'Jeśli nie akceptujesz regulaminu, zamknij aplikację. Zapisane dane zostaną na telefonie.';
export const REGULAMIN_PRZYCISK = 'Akceptuję regulamin';

let wTejSesji = false; // prywatne okno bez localStorage: pytamy raz na uruchomienie

const trybAplikacji = () => {
    try { return !window.UkiAppStart || window.UkiAppStart.isAppMode(); } catch (e) { return true; }
};

export function regulaminZaakceptowany(storage = localStorage) {
    if (wTejSesji) return true;
    try {
        const zapis = JSON.parse(storage.getItem(REGULAMIN_KEY));
        return !!zapis && zapis.wersja >= REGULAMIN_WERSJA;
    } catch (e) {
        return false;
    }
}

function zapiszAkceptacje(storage) {
    wTejSesji = true;
    try {
        storage.setItem(REGULAMIN_KEY, JSON.stringify({ wersja: REGULAMIN_WERSJA, data: new Date().toISOString() }));
    } catch (e) { /* prywatne okno: zapytamy przy następnym uruchomieniu */ }
}

// Wołane w main.js przed AppUI.init (kolejka okien startowych). Zwraca true, gdy okno się pokazało.
export function pokazRegulaminJesliTrzeba(storage = localStorage) {
    if (!trybAplikacji() || regulaminZaakceptowany(storage) || document.getElementById(REGULAMIN_ID)) return false;
    if (window.UkiAppStart) window.UkiAppStart.czekaNaRegulamin = true;

    const el = (tag, klasa, tekst) => {
        const e = document.createElement(tag);
        if (klasa) e.className = klasa;
        if (tekst) e.textContent = tekst;
        return e;
    };
    const scrim = el('div', 'z-dialog-scrim regulamin-scrim');
    scrim.id = REGULAMIN_ID;
    const okno = el('div', 'z-dialog regulamin-okno');
    okno.setAttribute('role', 'dialog');
    okno.setAttribute('aria-modal', 'true');
    okno.setAttribute('aria-labelledby', `${REGULAMIN_ID}-tytul`);
    okno.setAttribute('aria-describedby', `${REGULAMIN_ID}-tresc`);
    okno.tabIndex = -1;

    const tytul = el('h2', 'z-hd komunikat-tytul', REGULAMIN_TYTUL);
    tytul.id = `${REGULAMIN_ID}-tytul`;
    const tresc = el('div', 'komunikat-tresc');
    tresc.id = `${REGULAMIN_ID}-tresc`;
    const lista = el('ul', 'regulamin-lista');
    lista.append(...REGULAMIN_PUNKTY.map((p) => el('li', '', p)));
    tresc.append(el('p', '', REGULAMIN_WSTEP), lista);

    const linki = el('p', 'regulamin-linki');
    for (const [href, tekst] of [['regulamin.html', 'Regulamin'], ['polityka-prywatnosci.html', 'Polityka prywatności']]) {
        const a = el('a', '', tekst);
        a.href = href;
        a.target = '_blank';
        a.rel = 'noopener';
        linki.append(a);
    }
    const akcje = el('div', 'z-dialog-actions');
    const ok = el('button', 'z-btn', REGULAMIN_PRZYCISK);
    ok.type = 'button';
    akcje.append(ok);
    okno.append(tytul, tresc, linki, akcje, el('p', 'z-mut regulamin-odmowa', REGULAMIN_ODMOWA));
    scrim.append(okno);

    ok.addEventListener('click', () => {
        zapiszAkceptacje(storage);
        scrim.remove();
        if (window.UkiAppStart) window.UkiAppStart.czekaNaRegulamin = false;
        document.dispatchEvent(new Event(REGULAMIN_ZAAKCEPTOWANY));
    });
    // Fokus zostaje w oknie (aria-modal). Escape celowo nic nie robi: bez akceptacji nie ma dalej.
    scrim.addEventListener('keydown', (e) => {
        if (e.key !== 'Tab') return;
        const cele = [...linki.querySelectorAll('a'), ok];
        const i = cele.indexOf(document.activeElement);
        e.preventDefault();
        cele[(i + (e.shiftKey ? -1 : 1) + cele.length + (i < 0 && e.shiftKey ? 1 : 0)) % cele.length].focus();
    });

    document.body.append(scrim);
    okno.focus({ preventScroll: true });
    return true;
}
