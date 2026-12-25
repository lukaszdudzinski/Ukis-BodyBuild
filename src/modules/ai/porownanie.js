// Dziennik porównań Gemmy z Gemini (UBB-89), tylko dla właściciela. Na ekranie jest zawsze odpowiedź Gemmy; po niej
// to samo zapytanie idzie w tle do Gemini, a obie odpowiedzi trafiają do dziennika na tym telefonie.
// O tym, czyj kod może porównywać, decyduje serwer (403 dla każdego innego). Nic tutaj nie zmienia wyników.
// Projekt: docs/superpowers/specs/2026-12-25-bodybuild-porownanie-ai-design.md
import { kodAi, NAGLOWEK_KODU } from './aiWylaczone.js';
import { identyfikatorUrzadzenia, NAGLOWEK_URZADZENIA } from './aiBezplatne.js';
import { hasAiConsent } from './aiConsent.js';
import { localDateStr } from '../notebook/notebookModel.js';

export const DZIENNIK_KEY = 'ukis.bodybuild.ai.porownanie';
export const WLACZONE_KEY = 'ukis.bodybuild.ai.porownanie.wlaczone';
export const DOSTEP_KEY = 'ukis.bodybuild.ai.porownanie.dostep'; // ostatnia odpowiedź serwera: ten kod może porównywać
export const POROWNANIE_ZMIANA = 'ukis-porownanie-zmiana'; // zdarzenie na document po każdej zmianie dziennika

export const MAX_WPISOW = 200;
export const MAX_ZNAKOW = 500000;
const MAX_PYTANIE = 20000;
const MAX_ODPOWIEDZ = 15000;
const LIMIT_MS = 90000; // serwer sam przerywa Gemini po ok. minucie; to zapas na wysłanie zdjęć

export const RODZAJE = { posilek: 'Posiłek', czat: 'Czat', analiza: 'Analiza AI' };
export const MAKRO = [
    { klucz: 'kcal', nazwa: 'Kalorie', skrot: '', jednostka: 'kcal', pole: 'calories' },
    { klucz: 'bialko', nazwa: 'Białko', skrot: 'B ', jednostka: 'g', pole: 'protein' },
    { klucz: 'wegle', nazwa: 'Węgle', skrot: 'W ', jednostka: 'g', pole: 'carbs' },
    { klucz: 'tluszcz', nazwa: 'Tłuszcz', skrot: 'T ', jednostka: 'g', pole: 'fat' }
];

const czytaj = (storage, klucz) => { try { return storage.getItem(klucz); } catch (e) { return null; } };
const usun = (storage, klucz) => { try { storage.removeItem(klucz); } catch (e) { /* prywatne okno */ } };
const zapisz = (storage, klucz, wartosc) => {
    try { storage.setItem(klucz, wartosc); return true; } catch (e) { return false; } // brak miejsca albo prywatne okno
};
const oglosZmiane = () => { if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent(POROWNANIE_ZMIANA)); };
const utnij = (tekst, limit) => { const t = String(tekst ?? ''); return t.length > limit ? `${t.slice(0, limit)}…` : t; };
const zaokr = (x, miejsca = 0) => Math.sign(x) * Math.round(Math.abs(x) * 10 ** miejsca) / 10 ** miejsca || 0;

// ---------- Liczby i różnice ----------

// Modele zwracają czasem „420 kcal” albo „12,5 g”, a w pole można wpisać „1 200”. Brak liczby = null, nigdy 0.
// Dokładnie trzy cyfry po kropce lub przecinku to tysiące („1.200”): kcal i gramów nikt nie podaje z trzema miejscami.
export function liczba(x) {
    if (typeof x === 'number') return Number.isFinite(x) ? x : null;
    if (typeof x !== 'string') return null;
    const n = parseFloat(x.trim().replace(/(\d)\s+(?=\d{3}(?!\d))/g, '$1').replace(/^([1-9]\d{0,2})[.,](\d{3})(?!\d)/, '$1$2').replace(',', '.'));
    return Number.isFinite(n) ? n : null;
}

export function wartosci(posilek) {
    return Object.fromEntries(MAKRO.map(({ klucz, pole }) => [klucz, liczba(posilek?.[pole])]));
}

// a − b dla każdej wartości: { o, proc }; proc względem b. Brak którejś liczby = null.
export function roznica(a, b) {
    return Object.fromEntries(MAKRO.map(({ klucz }) => {
        const x = liczba(a?.[klucz]);
        const y = liczba(b?.[klucz]);
        if (x === null || y === null) return [klucz, null];
        return [klucz, { o: zaokr(x - y, 1), proc: y ? zaokr((x - y) / y * 100) : null }];
    }));
}

const zbiorczo = (pary) => Object.fromEntries(MAKRO.map(({ klucz }) => {
    const r = pary.map(([a, b]) => roznica(a, b)[klucz]).filter(Boolean).map((x) => x.o);
    if (!r.length) return [klucz, null];
    return [klucz, { n: r.length, srednia: zaokr(r.reduce((s, x) => s + x, 0) / r.length, 1), od: Math.min(...r), do: Math.max(...r) }];
}));

// Średnia różnica i jej rozrzut. O korekcie zdecyduje właściciel po ok. 30 posiłkach, aplikacja niczego nie poprawia.
export function podsumowanie(wpisy) {
    const posilki = wpisy.filter((w) => w.rodzaj === 'posilek');
    const zGemini = posilki.filter((w) => w.gemini.stan === 'jest');
    const zWzorcem = posilki.filter((w) => w.wzorzec);
    return {
        posilki: posilki.length,
        pary: zGemini.length,
        gemmaGemini: zbiorczo(zGemini.map((w) => [w.gemma.wartosci, w.gemini.wartosci])),
        gemmaWzorzec: zbiorczo(zWzorcem.map((w) => [w.gemma.wartosci, w.wzorzec])),
        geminiWzorzec: zbiorczo(zWzorcem.filter((w) => w.gemini.stan === 'jest').map((w) => [w.gemini.wartosci, w.wzorzec]))
    };
}

// ---------- Dziennik (od najnowszego) ----------

const poprawnyWpis = (w) => !!w && typeof w === 'object' && typeof w.id === 'string' && !Number.isNaN(Date.parse(w.data))
    && !!RODZAJE[w.rodzaj] && !!w.gemma && typeof w.gemma === 'object' && !!w.gemini && typeof w.gemini === 'object';

export function wczytajDziennik(storage = localStorage) {
    try {
        const lista = JSON.parse(czytaj(storage, DZIENNIK_KEY) || '[]');
        return Array.isArray(lista) ? lista.filter(poprawnyWpis) : [];
    } catch (e) {
        return []; // uszkodzony zapis
    }
}

// Limit liczby wpisów i łącznego rozmiaru. Najpierw znikają najstarsze czaty i analizy, potem najstarsze posiłki,
// bo na posiłkach opiera się decyzja o korekcie. Najnowszy wpis zostaje.
export function przytnij(lista) {
    const wynik = [...lista];
    const dlugosc = (w) => JSON.stringify(w).length + 1;
    let razem = wynik.reduce((s, w) => s + dlugosc(w), 1);
    while (wynik.length > 1 && (wynik.length > MAX_WPISOW || razem > MAX_ZNAKOW)) {
        let i = wynik.length - 1;
        while (i > 0 && wynik[i].rodzaj === 'posilek') i -= 1;
        if (i === 0) i = wynik.length - 1;
        razem -= dlugosc(wynik.splice(i, 1)[0]);
    }
    return wynik;
}

const zapiszDziennik = (storage, lista) => {
    const ok = zapisz(storage, DZIENNIK_KEY, JSON.stringify(przytnij(lista)));
    if (ok) oglosZmiane();
    return ok;
};

// Zmienia jeden wpis; gdy go już nie ma („Wyczyść” w trakcie), nie robi nic.
const zmienWpis = (storage, id, zmiana) => {
    const lista = wczytajDziennik(storage);
    const i = lista.findIndex((w) => w.id === id);
    if (i === -1) return;
    lista[i] = { ...lista[i], ...zmiana };
    zapiszDziennik(storage, lista);
};

export function wyczyscDziennik(storage = localStorage) {
    usun(storage, DZIENNIK_KEY);
    oglosZmiane();
}

// Wartości z etykiety albo z wagi za całą porcję. Same puste pola = bez wzorca.
export function ustawWzorzec(id, pola, storage = localStorage) {
    const wzorzec = Object.fromEntries(MAKRO.map(({ klucz }) => [klucz, liczba(pola?.[klucz])]));
    const pusty = Object.values(wzorzec).every((x) => x === null);
    zmienWpis(storage, id, { wzorzec: pusty ? undefined : wzorzec });
}

// „czeka” po dłuższym czasie = aplikację zamknięto przed odpowiedzią.
export function stanGemini(wpis, now = new Date()) {
    const { stan } = wpis.gemini;
    if (stan === 'jest') return 'jest';
    return stan === 'czeka' && now - new Date(wpis.data) < LIMIT_MS + 5000 ? 'czeka' : 'brak';
}

// ---------- Dostęp i włącznik ----------

// Czy pokazać sekcję w Profilu: jest kod, a serwer potwierdził, że może porównywać.
export function porownanieWidoczne(storage = localStorage) {
    return !!kodAi(storage) && czytaj(storage, DOSTEP_KEY) === 'tak';
}

export function wlacznik(storage = localStorage) {
    return czytaj(storage, WLACZONE_KEY) === 'tak';
}

export function ustawWlacznik(wlaczony, storage = localStorage) {
    if (wlaczony) zapisz(storage, WLACZONE_KEY, 'tak');
    else usun(storage, WLACZONE_KEY);
}

export function porownanieWlaczone(storage = localStorage) {
    return porownanieWidoczne(storage) && wlacznik(storage) && hasAiConsent(storage);
}

// Po zmianie kodu: nowy kod nie dziedziczy dostępu, dopóki serwer go nie potwierdzi.
export function zapomnijDostep(storage = localStorage) {
    usun(storage, DOSTEP_KEY);
}

const naglowki = (storage) => ({ 'Content-Type': 'application/json', [NAGLOWEK_KODU]: encodeURIComponent(kodAi(storage)) });

// Adres serwera wpisany w Profilu bywa bez „https://”; Dieta też to uzupełnia.
const pelnyAdres = (url) => {
    const u = String(url || '').trim();
    return u.startsWith('http') ? u : `https://${u}`;
};

// Pyta serwer, czy wpisany kod może porównywać. Bez treści i bez identyfikatora telefonu. Brak sieci albo awaria
// serwera nie zmienia ostatniej odpowiedzi.
export async function sprawdzDostep({ url, storage = localStorage, fetchImpl = fetch }) {
    const kod = kodAi(storage);
    if (!kod) { usun(storage, DOSTEP_KEY); return false; }
    try {
        const r = await fetchImpl(pelnyAdres(url), { method: 'POST', headers: naglowki(storage), body: JSON.stringify({ action: 'dostep' }) });
        const tresc = r.ok ? JSON.parse(await r.text()) : null;
        if (kodAi(storage) === kod) {
            if (tresc?.porownanie === true) zapisz(storage, DOSTEP_KEY, 'tak');
            else if (r.ok || (r.status >= 400 && r.status < 500)) usun(storage, DOSTEP_KEY);
        }
    } catch (e) { /* zostaje ostatnia odpowiedź serwera */ }
    return porownanieWidoczne(storage);
}

// ---------- Zapytanie w tle ----------

const nazwaModelu = (naglowek) => String(naglowek || '').split(';')[0].trim();

const trescOdpowiedzi = (rodzaj, o) => {
    if (rodzaj !== 'posilek') return typeof o === 'string' && o.trim() ? { tekst: utnij(o.trim(), MAX_ODPOWIEDZ) } : null;
    const w = wartosci(o);
    return o?.food_name && w.kcal !== null ? { nazwa: utnij(o.food_name, 300), wartosci: w } : null;
};

const brak = (powod) => ({ stan: 'brak', powod });

// Jedna próba. Zwraca { gemini } do wpisu albo { odmowa: true }, gdy serwer nie pozwala temu kodowi porównywać.
async function zapytajGemini({ rodzaj, url, body, storage, fetchImpl, limitMs }) {
    const stoper = new AbortController();
    const timer = setTimeout(() => stoper.abort(), limitMs);
    try {
        const r = await fetchImpl(url, {
            method: 'POST',
            headers: { ...naglowki(storage), [NAGLOWEK_URZADZENIA]: identyfikatorUrzadzenia(storage) },
            body: JSON.stringify({ ...body, porownanie: true }),
            signal: stoper.signal
        });
        if (r.status === 403) return { odmowa: true };
        if (!r.ok) return { gemini: brak(r.status === 429 ? 'limit' : 'serwer') };
        // Serwer, który nie zna porównań, odpowiedziałby Gemmą: taka odpowiedź nie może udawać Gemini.
        const model = nazwaModelu(r.headers.get('X-Ukis-AI'));
        if (!/^gemini/i.test(model)) return { gemini: brak('inny-model') };
        const tekst = await r.text();
        let dane = null;
        try { dane = JSON.parse(tekst); } catch (e) { /* zła odpowiedź */ }
        const tresc = trescOdpowiedzi(rodzaj, rodzaj === 'posilek' ? dane : dane?.response);
        return { gemini: tresc ? { stan: 'jest', model, ...tresc } : brak('odpowiedz') };
    } catch (e) {
        return { gemini: brak(stoper.signal.aborted ? 'czas' : 'siec') };
    } finally {
        clearTimeout(timer);
    }
}

// Woła się ją po udanej odpowiedzi Gemmy, bez `await`: nigdy nie rzuca wyjątku i nie dotyka ekranu.
// `body` to dokładnie to samo zapytanie, które dostała Gemma. Zdjęcia nie trafiają do dziennika, tylko ich liczba.
export async function porownajWTle({ rodzaj, url, body, gemma, modelGemma, storage = localStorage, fetchImpl = fetch, now = new Date(), limitMs = LIMIT_MS }) {
    try {
        if (!porownanieWlaczone(storage)) return;
        const odGemmy = trescOdpowiedzi(rodzaj, gemma);
        if (!odGemmy) return;
        const id = `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        const wpis = {
            id,
            data: now.toISOString(),
            rodzaj,
            pytanie: utnij(body.contextText, MAX_PYTANIE),
            ...(body.dataSummary ? { dane: utnij(body.dataSummary, MAX_PYTANIE) } : {}),
            zdjecia: Array.isArray(body.images) ? body.images.length : 0,
            gemma: { model: nazwaModelu(modelGemma), ...odGemmy },
            gemini: { stan: 'czeka' }
        };
        if (!zapiszDziennik(storage, [wpis, ...wczytajDziennik(storage)])) return;
        const { gemini, odmowa } = await zapytajGemini({ rodzaj, url, body, storage, fetchImpl, limitMs });
        if (odmowa) {
            usun(storage, DOSTEP_KEY);
            zapiszDziennik(storage, wczytajDziennik(storage).filter((w) => w.id !== id));
            return;
        }
        zmienWpis(storage, id, { gemini });
    } catch (e) {
        console.warn('Porównanie AI:', e && e.message);
    }
}

// ---------- Tekst: lista w Profilu i plik do udostępnienia ----------

const pl = (n) => String(n).replace('.', ',');
export const zeZnakiem = (n) => (n > 0 ? `+${pl(n)}` : n < 0 ? `−${pl(Math.abs(n))}` : '0');

export function opisRoznicy(r, jednostka) {
    if (!r) return '–';
    return `${zeZnakiem(r.o)} ${jednostka}${r.proc === null ? '' : ` (${zeZnakiem(r.proc)}%)`}`;
}

export function opisWartosci(w) {
    return MAKRO.filter(({ klucz }) => liczba(w?.[klucz]) !== null)
        .map(({ klucz, skrot, jednostka }) => `${skrot}${pl(zaokr(w[klucz], 1))} ${jednostka}`).join(', ');
}

const opisRoznic = (a, b) => {
    const r = roznica(a, b);
    return MAKRO.filter(({ klucz }) => r[klucz]).map(({ klucz, skrot, jednostka }) => skrot + opisRoznicy(r[klucz], jednostka)).join(', ');
};

export function opisDaty(iso) {
    const d = new Date(iso);
    const dwa = (n) => String(n).padStart(2, '0');
    return `${dwa(d.getDate())}.${dwa(d.getMonth() + 1)}.${d.getFullYear()}, ${dwa(d.getHours())}:${dwa(d.getMinutes())}`;
}

export function opisPytania(w) {
    const zdjecia = w.zdjecia ? `zdjęcia: ${w.zdjecia}` : '';
    if (w.pytanie) return zdjecia ? `${w.pytanie} (${zdjecia})` : w.pytanie;
    return zdjecia ? `Bez opisu, ${zdjecia}` : 'Bez opisu';
}

const POWODY = { limit: 'wyczerpany limit', serwer: 'błąd serwera', siec: 'brak połączenia', czas: 'za długo bez odpowiedzi', odpowiedz: 'odpowiedź bez danych', 'inny-model': 'odpowiedział inny model' };
export const BRAK_GEMINI = 'brak odpowiedzi Gemini';

const linieWpisu = (w, now) => {
    const jest = stanGemini(w, now) === 'jest';
    const powod = POWODY[w.gemini.powod] ? ` (${POWODY[w.gemini.powod]})` : '';
    const modele = [w.gemma.model, w.gemini.model].filter(Boolean).join(' / ');
    const linie = [`## ${opisDaty(w.data)} · ${RODZAJE[w.rodzaj]}`, `Pytanie: ${opisPytania(w)}`];
    if (w.dane) linie.push(`Wysłane dane: ${w.dane}`);
    if (modele) linie.push(`Modele: ${modele}`);
    if (w.rodzaj === 'posilek') {
        linie.push(`Gemma: ${opisWartosci(w.gemma.wartosci)} [${w.gemma.nazwa}]`);
        linie.push(jest ? `Gemini: ${opisWartosci(w.gemini.wartosci)} [${w.gemini.nazwa}]` : `Gemini: ${BRAK_GEMINI}${powod}`);
        if (jest) linie.push(`Różnica (Gemma − Gemini): ${opisRoznic(w.gemma.wartosci, w.gemini.wartosci)}`);
        if (w.wzorzec) {
            linie.push(`Z etykiety lub wagi: ${opisWartosci(w.wzorzec)}`);
            linie.push(`Gemma − wzorzec: ${opisRoznic(w.gemma.wartosci, w.wzorzec)}`);
            if (jest) linie.push(`Gemini − wzorzec: ${opisRoznic(w.gemini.wartosci, w.wzorzec)}`);
        }
    } else {
        linie.push('', '--- Gemma ---', w.gemma.tekst, '', '--- Gemini ---', jest ? w.gemini.tekst : `${BRAK_GEMINI}${powod}`);
    }
    return linie;
};

const linieZbiorcze = (tytul, z) => {
    const opis = MAKRO.filter(({ klucz }) => z[klucz]).map(({ klucz, nazwa, jednostka }) => {
        const r = z[klucz];
        return `${nazwa}: średnio ${zeZnakiem(r.srednia)} ${jednostka}, od ${zeZnakiem(r.od)} do ${zeZnakiem(r.do)} (n = ${r.n})`;
    });
    return opis.length ? [`${tytul}:`, ...opis.map((o) => `  ${o}`)] : [];
};

export function eksport(wpisy, now = new Date()) {
    const p = podsumowanie(wpisy);
    const tekst = [
        'Uki BodyBuild: porównanie odpowiedzi Gemmy i Gemini',
        `Plik z ${opisDaty(now.toISOString())}. Wpisy: ${wpisy.length}, posiłki z obiema odpowiedziami: ${p.pary}.`,
        '',
        ...linieZbiorcze('Gemma − Gemini', p.gemmaGemini),
        ...linieZbiorcze('Gemma − etykieta lub waga', p.gemmaWzorzec),
        ...linieZbiorcze('Gemini − etykieta lub waga', p.geminiWzorzec),
        ...wpisy.flatMap((w) => ['', ...linieWpisu(w, now)]),
        ''
    ].join('\n');
    return { nazwa: `porownanie-ai-${localDateStr(now)}.txt`, tekst };
}
