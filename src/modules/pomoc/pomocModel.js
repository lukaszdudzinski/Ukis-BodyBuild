// Model danych pomocy w aplikacji: rozdziały to zwykłe obiekty, tu są tylko narzędzia do ich sprawdzania i czytania.

import { NAZWY_IKON } from '../wyglad/ikony.js';

export const RODZAJE_RAMEK = ['wskazowka', 'uwaga', 'prywatnosc'];

const TYPY_BLOKOW = ['akapit', 'kroki', 'lista', 'ramka', 'obraz', 'adres'];
const EMOJI = /\p{Extended_Pictographic}/u;

// Dzieli tekst po **…** na zwykłe i pogrubione fragmenty. Niesparowane ** zostaje dosłownie.
export function fragmentyTekstu(tekst) {
    const wynik = [];
    const wzor = /\*\*(.+?)\*\*/g;
    let od = 0;
    let m;
    while ((m = wzor.exec(tekst)) !== null) {
        if (m.index > od) wynik.push({ tekst: tekst.slice(od, m.index), pogrubiony: false });
        wynik.push({ tekst: m[1], pogrubiony: true });
        od = m.index + m[0].length;
    }
    if (od < tekst.length) wynik.push({ tekst: tekst.slice(od), pogrubiony: false });
    return wynik;
}

const niepusty = v => typeof v === 'string' && v.trim() !== '';

function sprawdzObraz(o, gdzie, bledy) {
    if (!o || typeof o !== 'object') { bledy.push(`${gdzie}: brak obrazu`); return; }
    if (!niepusty(o.plik)) bledy.push(`${gdzie}: obraz bez pliku`);
    if (!niepusty(o.opis)) bledy.push(`${gdzie}: obraz bez opisu`);
    if (o.podpis !== undefined && typeof o.podpis !== 'string') bledy.push(`${gdzie}: podpis nie jest tekstem`);
    if (o.szkic !== undefined && typeof o.szkic !== 'boolean') bledy.push(`${gdzie}: szkic nie jest wartością logiczną`);
}

function sprawdzBlok(b, gdzie, bledy) {
    if (!b || !TYPY_BLOKOW.includes(b.typ)) { bledy.push(`${gdzie}: nieznany typ bloku "${b && b.typ}"`); return; }
    switch (b.typ) {
        case 'akapit':
            if (!niepusty(b.tekst)) bledy.push(`${gdzie}: akapit bez tekstu`);
            break;
        case 'kroki':
            if (!Array.isArray(b.kroki) || b.kroki.length === 0) { bledy.push(`${gdzie}: kroki bez pozycji`); break; }
            if (b.od !== undefined && !(Number.isInteger(b.od) && b.od >= 1)) bledy.push(`${gdzie}: numer pierwszego kroku (od) musi być liczbą całkowitą od 1`);
            b.kroki.forEach((k, i) => {
                if (!k || !niepusty(k.tekst)) bledy.push(`${gdzie}: krok ${i + 1} bez tekstu`);
                if (k && k.obraz !== undefined) sprawdzObraz(k.obraz, `${gdzie}, krok ${i + 1}`, bledy);
            });
            break;
        case 'lista':
            if (!Array.isArray(b.punkty) || b.punkty.length === 0 || !b.punkty.every(niepusty)) bledy.push(`${gdzie}: lista bez poprawnych punktów`);
            break;
        case 'ramka':
            if (!RODZAJE_RAMEK.includes(b.rodzaj)) bledy.push(`${gdzie}: nieznany rodzaj ramki "${b.rodzaj}"`);
            if (!niepusty(b.tekst)) bledy.push(`${gdzie}: ramka bez tekstu`);
            break;
        case 'obraz':
            sprawdzObraz(b.obraz, gdzie, bledy);
            break;
        case 'adres':
            if (!niepusty(b.etykieta) || !niepusty(b.tekst)) bledy.push(`${gdzie}: adres bez etykiety lub tekstu`);
            break;
    }
}

function szukajEmoji(wartosc, gdzie, bledy) {
    if (typeof wartosc === 'string') {
        if (EMOJI.test(wartosc)) bledy.push(`${gdzie}: tekst z emoji`);
    } else if (Array.isArray(wartosc)) {
        wartosc.forEach((w, i) => szukajEmoji(w, `${gdzie}[${i}]`, bledy));
    } else if (wartosc && typeof wartosc === 'object') {
        for (const k of Object.keys(wartosc)) szukajEmoji(wartosc[k], `${gdzie}.${k}`, bledy);
    }
}

// Zwraca listę błędów rozdziału (pusta = poprawny).
export function sprawdzRozdzial(r) {
    const bledy = [];
    if (!r || typeof r !== 'object') return ['rozdział nie jest obiektem'];
    if (typeof r.id !== 'string' || !/^[a-z0-9-]+$/.test(r.id)) bledy.push('id: brak lub niepoprawne');
    for (const pole of ['tytul', 'opis', 'ikona', 'sciezka']) {
        if (!niepusty(r[pole])) bledy.push(`${pole}: brak`);
    }
    if (niepusty(r.ikona) && !NAZWY_IKON.has(r.ikona)) bledy.push(`ikona: nieznana "${r.ikona}"`);
    if (r.wstep !== undefined) {
        if (!Array.isArray(r.wstep)) bledy.push('wstep: to nie jest tablica');
        else r.wstep.forEach((b, i) => sprawdzBlok(b, `wstep[${i}]`, bledy));
    }
    if (!Array.isArray(r.sekcje) || r.sekcje.length === 0) {
        bledy.push('sekcje: brak');
    } else {
        const widziane = new Set();
        r.sekcje.forEach((s, i) => {
            const gdzie = `sekcje[${i}]`;
            if (!s || !niepusty(s.id)) bledy.push(`${gdzie}: brak id`);
            else if (s.id === 'pytania') bledy.push(`${gdzie}: id "pytania" jest zarezerwowane`);
            else if (widziane.has(s.id)) bledy.push(`${gdzie}: powtórzone id "${s.id}"`);
            else widziane.add(s.id);
            if (!s || !niepusty(s.tytul)) bledy.push(`${gdzie}: brak tytułu`);
            if (!s || !Array.isArray(s.bloki)) bledy.push(`${gdzie}: brak bloków`);
            else s.bloki.forEach((b, j) => sprawdzBlok(b, `${gdzie}.bloki[${j}]`, bledy));
        });
    }
    if (!Array.isArray(r.pytania)) bledy.push('pytania: brak');
    else r.pytania.forEach((q, i) => {
        if (!q || !niepusty(q.p) || !niepusty(q.o)) bledy.push(`pytania[${i}]: brak pytania lub odpowiedzi`);
    });
    szukajEmoji(r, 'rozdział', bledy);
    return bledy;
}

// Nazwy plików wszystkich obrazów rozdziału (bloki „obraz” i obrazy w krokach), w kolejności występowania.
export function obrazyRozdzialu(r) {
    const pliki = [];
    const zbierz = bloki => {
        for (const b of bloki || []) {
            if (b.typ === 'obraz' && b.obraz) pliki.push(b.obraz.plik);
            if (b.typ === 'kroki') for (const k of b.kroki || []) if (k.obraz) pliki.push(k.obraz.plik);
        }
    };
    zbierz(r.wstep);
    for (const s of r.sekcje || []) zbierz(s.bloki);
    return pliki;
}
