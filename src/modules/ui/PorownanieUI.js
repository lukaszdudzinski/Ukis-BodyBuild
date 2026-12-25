// wyglad: zar
// Profil → Zaawansowane: „Porównanie Gemmy z Gemini” (UBB-89). Sekcja istnieje tylko u właściciela: o tym, czy kod może
// porównywać, decyduje serwer (porownanie.js, sprawdzDostep). Treść wpisów wchodzi wyłącznie przez textContent.
import {
    POROWNANIE_ZMIANA, RODZAJE, MAKRO, BRAK_GEMINI, wczytajDziennik, wyczyscDziennik, ustawWzorzec, stanGemini, porownanieWidoczne,
    wlacznik, ustawWlacznik, roznica, liczba, zeZnakiem, opisRoznicy, opisDaty, opisPytania, eksport
} from '../ai/porownanie.js';

export const POROWNANIE_ZDANIE = 'Gdy porównywanie jest włączone, treść i zdjęcia trafiają także do bezpłatnego Google Gemini, '
    + 'a Google może ich używać do ulepszania swoich modeli.';
const NA_RAZ = 20;

let kontener = null;
let ileWidac = NA_RAZ;
let wlasnyZapis = false; // zapis z pola tej sekcji: lista się nie przerysowuje, bo użytkownik przechodzi do następnego pola

const el = (tag, klasa, ...dzieci) => {
    const e = document.createElement(tag);
    if (klasa) e.className = klasa;
    e.append(...dzieci.filter((d) => d !== null && d !== undefined));
    return e;
};
const przycisk = (tekst, klasa, akcja) => {
    const b = el('button', klasa, tekst);
    b.type = 'button';
    b.addEventListener('click', akcja);
    return b;
};
const napis = (x) => (x === null || x === undefined ? '' : String(x).replace('.', ','));

function pobierz(plik) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(plik);
    a.download = plik.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function udostepnij() {
    const { nazwa, tekst } = eksport(wczytajDziennik());
    const plik = new File([tekst], nazwa, { type: 'text/plain' });
    try {
        if (navigator.share && navigator.canShare && navigator.canShare({ files: [plik] })) {
            await navigator.share({ files: [plik], title: nazwa });
            return;
        }
    } catch (e) {
        if (e && e.name === 'AbortError') return; // zamknięte okno udostępniania
    }
    pobierz(plik);
}

function wyczysc() {
    if (!confirm('Usunąć wszystkie wpisy porównań z tego telefonu? Tego nie da się cofnąć.')) return;
    wyczyscDziennik();
}

function wierszWlacznika() {
    const pole = el('input', 'profil-switch-pole');
    pole.type = 'checkbox';
    pole.id = 'ai-porownanie-wlacznik';
    pole.setAttribute('role', 'switch');
    pole.setAttribute('aria-describedby', 'ai-porownanie-zdanie');
    pole.checked = wlacznik();
    pole.addEventListener('change', () => ustawWlacznik(pole.checked));
    const tor = el('span', 'z-switch-tor');
    tor.setAttribute('aria-hidden', 'true');
    const label = el('label', 'z-switch', el('span', 'profil-switch-txt', 'Porównuj z Google Gemini'), pole, tor);
    label.htmlFor = pole.id;
    return label;
}

function tabelaPosilku(w, jest) {
    const naglowki = ['', 'Gemma', 'Gemini', 'Różnica'].map((t) => {
        const th = el('th', '', t);
        th.scope = 'col';
        return th;
    });
    const r = roznica(w.gemma.wartosci, jest ? w.gemini.wartosci : null);
    const wiersze = MAKRO.map(({ klucz, nazwa }) => {
        const th = el('th', '', nazwa);
        th.scope = 'row';
        const komorka = (x) => el('td', '', liczba(x) === null ? '–' : napis(x));
        return el('tr', '', th, komorka(w.gemma.wartosci?.[klucz]), komorka(jest ? w.gemini.wartosci?.[klucz] : null),
            el('td', '', r[klucz] ? zeZnakiem(r[klucz].o) : '–'));
    });
    return el('table', 'porownanie-tabela', el('thead', '', el('tr', '', ...naglowki)), el('tbody', '', ...wiersze));
}

function odchylenia(w, jest) {
    if (!w.wzorzec) return [];
    const linia = (nazwa, wartosci) => {
        const r = roznica(wartosci, w.wzorzec);
        // Twarde spacje: „B −2 g (−10%)” przechodzi do nowej linii w całości.
        const opis = MAKRO.filter(({ klucz }) => r[klucz])
            .map(({ klucz, skrot, jednostka }) => (skrot + opisRoznicy(r[klucz], jednostka)).replace(/ /g, '\u00a0')).join(', ');
        return opis ? el('p', 'profil-opis', `${nazwa}: ${opis}`) : null;
    };
    const linie = [linia('Gemma', w.gemma.wartosci), jest ? linia('Gemini', w.gemini.wartosci) : null].filter(Boolean);
    return linie.length ? [el('p', 'z-lab', 'Odchylenie od etykiety lub wagi'), ...linie] : [];
}

function polaWzorca(w, jest) {
    const wynik = el('div', 'porownanie-odchylenia', ...odchylenia(w, jest));
    wynik.setAttribute('aria-live', 'polite');
    const pola = {};
    const zapisz = () => {
        wlasnyZapis = true;
        ustawWzorzec(w.id, Object.fromEntries(Object.entries(pola).map(([k, p]) => [k, p.value])));
        wlasnyZapis = false;
        const nowy = wczytajDziennik().find((x) => x.id === w.id);
        if (nowy) wynik.replaceChildren(...odchylenia(nowy, jest));
    };
    const siatka = el('div', 'porownanie-pola', ...MAKRO.map(({ klucz, nazwa, jednostka }) => {
        const pole = el('input', 'z-in');
        pole.type = 'text';
        pole.inputMode = 'decimal';
        pole.autocomplete = 'off';
        pole.maxLength = 8;
        pole.value = napis(w.wzorzec?.[klucz]);
        pole.addEventListener('change', zapisz);
        pola[klucz] = pole;
        return el('label', 'porownanie-pole', el('span', 'z-mut', `${nazwa} (${jednostka})`), pole);
    }));
    return [el('p', 'z-lab', 'Z etykiety lub wagi (cała porcja, nieobowiązkowe)'), siatka, wynik];
}

function trescWpisu(w) {
    const stan = stanGemini(w);
    const jest = stan === 'jest';
    const bezGemini = stan === 'czeka' ? 'Gemini jeszcze odpowiada.' : `${BRAK_GEMINI[0].toUpperCase()}${BRAK_GEMINI.slice(1)}.`;
    if (w.rodzaj === 'posilek') {
        return [tabelaPosilku(w, jest), jest ? null : el('p', 'z-mut profil-opis', bezGemini), ...polaWzorca(w, jest)];
    }
    return [
        el('p', 'z-lab', 'Gemma'), el('p', 'porownanie-tekst', w.gemma.tekst || ''),
        el('p', 'z-lab', 'Gemini'), el('p', jest ? 'porownanie-tekst' : 'z-mut profil-opis', jest ? w.gemini.tekst || '' : bezGemini)
    ];
}

function wpisListy(w, otwarte) {
    const d = el('details', 'porownanie-wpis');
    d.dataset.id = w.id;
    const wypelnij = () => { if (d.childElementCount === 1) d.append(el('div', 'porownanie-tresc', ...trescWpisu(w).filter(Boolean))); };
    d.append(el('summary', '', el('span', 'porownanie-pytanie', opisPytania(w)), el('span', 'z-mut', `${opisDaty(w.data)} · ${RODZAJE[w.rodzaj]}`)));
    // Treść powstaje przy rozwinięciu: analizy bywają długie, a lista ma do 200 wpisów.
    d.addEventListener('toggle', () => { if (d.open) wypelnij(); });
    if (otwarte) { wypelnij(); d.open = true; }
    return d;
}

const opisLiczby = (wpisy) => {
    const posilki = wpisy.filter((w) => w.rodzaj === 'posilek').length;
    return `Wpisy: ${wpisy.length}${posilki ? `, w tym posiłki: ${posilki}` : ''}`;
};

function rysuj() {
    if (!kontener) return;
    kontener.hidden = !porownanieWidoczne();
    if (kontener.hidden) { kontener.replaceChildren(); return; }
    const wpisy = wczytajDziennik();
    const otwarte = new Set([...kontener.querySelectorAll('details[open]')].map((d) => d.dataset.id));
    const zdanie = el('p', 'z-mut profil-opis', POROWNANIE_ZDANIE);
    zdanie.id = 'ai-porownanie-zdanie';
    const licznik = el('p', 'profil-opis porownanie-licznik', opisLiczby(wpisy));
    kontener.className = 'porownanie';
    kontener.replaceChildren(...[
        el('p', 'z-lab', 'Porównanie Gemmy z Gemini'),
        wierszWlacznika(),
        zdanie,
        licznik,
        wpisy.length ? el('div', 'porownanie-akcje', przycisk('Udostępnij', 'z-ghost', udostepnij), przycisk('Wyczyść', 'z-ghost z-danger', wyczysc)) : null,
        wpisy.length ? el('div', 'porownanie-lista', ...wpisy.slice(0, ileWidac).map((w) => wpisListy(w, otwarte.has(w.id)))) : null,
        wpisy.length > ileWidac ? przycisk('Pokaż starsze', 'z-ghost', () => { ileWidac += NA_RAZ; rysuj(); }) : null
    ].filter(Boolean));
}

// Zmiana dziennika w tle. Podczas wpisywania wartości zmienia się tylko licznik, a lista po wyjściu z pola.
function odswiez() {
    if (wlasnyZapis || !kontener || !kontener.isConnected) return;
    const pole = document.activeElement;
    if (kontener.contains(pole) && pole.matches('.porownanie-pole .z-in')) {
        kontener.querySelector('.porownanie-licznik').textContent = opisLiczby(wczytajDziennik());
        // Zwłoka: wyjście z pola bywa początkiem stuknięcia w przycisk, a przerysowanie w tej chwili by je zgubiło.
        pole.addEventListener('blur', () => setTimeout(odswiez, 300), { once: true });
        return;
    }
    rysuj();
}

// Rysuje sekcję w podanym elemencie; ponowne wywołanie odświeża ją (np. po zmianie kodu dostępu).
export function renderPorownanie(element) {
    if (!element) return;
    if (!kontener) document.addEventListener(POROWNANIE_ZMIANA, odswiez);
    kontener = element;
    ileWidac = NA_RAZ;
    rysuj();
}
