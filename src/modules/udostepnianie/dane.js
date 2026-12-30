// Dane na obrazki do udostępnienia (zgłoszenie 99): zwykłe obiekty z gotowymi napisami, bez DOM.
// Tylko to, co jest w historii. Bez masy ciała, zdrowia i kalorii. Superseria to osobne ćwiczenia, jak w rekordach.
import { czasSamegoCardio, formatCzas, rozpiszSuperserie, sekundyCardio } from '../cardio/cardio.js';
import { canonicalExerciseName, exerciseMuscleGroup } from '../../data/ExerciseCatalog.js';
import { estimateOneRm, isAssisted, liftedKg } from '../../data/exerciseTraits.js';
import { czesciDaty, dzienTygodnia, numerDnia } from '../../utils/dzien.js';

const MIESIACE = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'];
const MIESIACA = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const DNI = ['poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota', 'niedziela'];
const NBSP = '\u00a0';

// ---------- napisy ----------

// Odmiana po liczbie: 1 trening, 2 treningi, 5 treningów.
export function odmien(n, [jeden, kilka, wiele]) {
    if (n === 1) return jeden;
    const d = n % 10, s = n % 100;
    return d >= 2 && d <= 4 && (s < 12 || s > 14) ? kilka : wiele;
}

// 8040 → „8 040”, 102.5 → „102,5”, -20 → „−20”.
export function liczba(n) {
    const [c, u] = String(Math.round(Math.abs(n) * 100) / 100).split('.');
    return (n < 0 ? '−' : '') + c.replace(/\B(?=(\d{3})+$)/g, NBSP) + (u ? `,${u}` : '');
}

const kg = (n) => `${liczba(n)}${NBSP}kg`;
const SERIE = ['seria', 'serie', 'serii'];
const CWICZENIA = ['ćwiczenie', 'ćwiczenia', 'ćwiczeń'];
const TRENINGI = ['trening', 'treningi', 'treningów'];
const POWTORZENIA = ['powtórzenie', 'powtórzenia', 'powtórzeń'];
const DNI_TRENINGOWE = ['dzień treningowy', 'dni treningowe', 'dni treningowych'];
const zLiczba = (n, formy) => `${liczba(n)}${NBSP}${odmien(n, formy)}`;

function czasSlownie(sek) {
    const min = Math.round(sek / 60);
    if (min < 60) return `${min}${NBSP}min`;
    return `${Math.floor(min / 60)}${NBSP}h${min % 60 ? `${NBSP}${min % 60}${NBSP}min` : ''}`;
}

// „29 grudnia”, a w innym roku niż dziś „29 grudnia 2025”.
function dzienSlownie([r, m, d], dzis, zRokiem = false) {
    return `${d}${NBSP}${MIESIACA[m - 1]}${zRokiem || r !== czesciDaty(dzis)[0] ? ` ${r}` : ''}`;
}

// ---------- serie ----------

const n0 = (v) => Number(v) || 0;
const serieCwiczenia = (ex) => (Array.isArray(ex?.sets) ? ex.sets.filter(Boolean) : []);

// Minus przy ciężarze to odciążenie (np. podciąganie z gumą): nie jest podniesionym ciężarem i niczego nie odejmuje.
// Tak samo kilogramy na maszynie z odciążeniem (liftedKg).
const objetosc = (nazwa, serie) => serie.reduce((suma, s) => suma + Math.max(0, liftedKg(nazwa, s.weight)) * n0(s.reps), 0);

function opisSerii(s, odciazenie = false) {
    const w = n0(s.weight), r = n0(s.reps);
    if (!w && !r) return null;
    const wynik = !w ? `${r}${NBSP}powt.` : !r ? kg(w) : `${r}${NBSP}×${NBSP}${kg(w)}`;
    const opis = odciazenie && w ? `${wynik} odciążenia` : wynik;
    return s.type === 'dropset' ? `drop${NBSP}${opis}` : opis;
}

// Suma dnia albo okresu: serie, kilogramy, powtórzenia, czas cardio.
function podlicz(cwiczenia) {
    const serie = cwiczenia.flatMap(serieCwiczenia);
    return {
        serie: serie.length,
        kg: Math.round(cwiczenia.reduce((suma, ex) => suma + objetosc(ex.name, serieCwiczenia(ex)), 0)),
        powtorzenia: serie.reduce((suma, s) => suma + n0(s.reps), 0),
        sekCardio: cwiczenia.reduce((suma, ex) => suma + (ex.type === 'cardio' ? sekundyCardio(ex) : 0), 0),
    };
}

// ---------- rekord ----------

// Serie liczone do rekordów (do 10 powtórzeń, z ciężarem) od najstarszej: [{ nazwa, w, r, dzien, data }].
function serieRekordowe(trainings) {
    const wynik = [];
    for (const t of trainings || []) {
        const data = czesciDaty(t?.date);
        if (!data) continue;
        for (const ex of rozpiszSuperserie(t.exercises)) {
            const nazwa = ex.name && canonicalExerciseName(ex.name);
            if (!nazwa || isAssisted(nazwa)) continue; // odciążenie to nie rekord
            for (const s of serieCwiczenia(ex)) {
                if (estimateOneRm(s.weight, s.reps) !== null) wynik.push({ nazwa, w: Number(s.weight), r: Number(s.reps), dzien: numerDnia(t.date), data });
            }
        }
    }
    return wynik.sort((a, b) => a.dzien - b.dzien);
}

const lepsza = (a, b) => a.w > b.w || (a.w === b.w && a.r > b.r);

// „+10 kg od października”: najlepszy ciężar z najdawniejszego miesiąca z ostatnich 12 przed rekordem.
function przyrost(rekord, wczesniejsze) {
    const miesiac = ([r, m]) => r * 12 + m;
    const wRoku = wczesniejsze.filter((s) => miesiac(s.data) < miesiac(rekord.data) && miesiac(rekord.data) - miesiac(s.data) < 12);
    if (!wRoku.length) return null;
    const start = miesiac(wRoku[0].data);
    const roznica = rekord.w - Math.max(...wRoku.filter((s) => miesiac(s.data) === start).map((s) => s.w));
    return roznica > 0 ? `+${kg(roznica)} od${NBSP}${MIESIACA[wRoku[0].data[1] - 1]}` : null;
}

// Rekordy ćwiczeń, od największego ciężaru. „Nowy rekord” tylko, gdy przedtem był wynik do pobicia.
export function daneRekordow(trainings, dzis) {
    const wg = new Map();
    for (const s of serieRekordowe(trainings)) wg.set(s.nazwa, [...(wg.get(s.nazwa) || []), s]);
    return [...wg.values()].map((serie) => {
        const rekord = serie.reduce((naj, s) => (lepsza(s, naj) ? s : naj));
        const wczesniejsze = serie.filter((s) => s.dzien < rekord.dzien);
        return { rekord, wczesniejsze };
    }).sort((a, b) => b.rekord.w - a.rekord.w || b.rekord.r - a.rekord.r).map(({ rekord, wczesniejsze }) => ({
        typ: 'rekord',
        cwiczenie: rekord.nazwa,
        ciezar: liczba(rekord.w),
        powtorzenia: rekord.r,
        powtorzeniaSlownie: zLiczba(rekord.r, POWTORZENIA),
        naglowek: wczesniejsze.length ? 'Nowy rekord' : 'Mój rekord',
        data: dzienSlownie(rekord.data, dzis),
        dataPelna: dzienSlownie(rekord.data, dzis, true),
        przyrost: przyrost(rekord, wczesniejsze),
    }));
}

// ---------- trening ----------

export function daneTreningu(rec, dzis) {
    const cwiczenia = rozpiszSuperserie(rec.exercises);
    const suma = podlicz(cwiczenia);
    const data = czesciDaty(rec.date);
    const sek = n0(rec.duration_seconds);
    const czas = sek >= 60 ? czasSlownie(sek) : null;
    const nazwa = String(rec.name || '').trim();
    const samoCardio = czasSamegoCardio(rec.exercises);

    const pozycje = cwiczenia.map((ex, i) => {
        const wyniki = serieCwiczenia(ex).map((s) => opisSerii(s, isAssisted(ex.name))).filter(Boolean);
        const cardio = ex.type === 'cardio' ? sekundyCardio(ex) : 0;
        if (cardio) wyniki.push(`Czas ${formatCzas(cardio)}`);
        return { nr: i + 1, nazwa: String(ex.name || '').trim() || 'Ćwiczenie', wyniki };
    });

    const liczby = [];
    if (samoCardio) liczby.push([formatCzas(samoCardio), 'cardio']);
    if (suma.serie) liczby.push([liczba(suma.serie), odmien(suma.serie, SERIE)]);
    if (suma.kg) liczby.push([liczba(suma.kg), 'kg razem']);
    else if (suma.powtorzenia) liczby.push([liczba(suma.powtorzenia), odmien(suma.powtorzenia, POWTORZENIA)]);
    if (cwiczenia.length) liczby.push([liczba(cwiczenia.length), odmien(cwiczenia.length, CWICZENIA)]);

    // Jedna duża liczba na Polaroidzie: kilogramy, a bez nich czas albo powtórzenia. Reszta idzie do pigułki.
    const glowny = suma.kg ? kg(suma.kg)
        : samoCardio ? formatCzas(samoCardio)
            : suma.powtorzenia ? zLiczba(suma.powtorzenia, ['powt.', 'powt.', 'powt.'])
                : czas || (suma.sekCardio ? formatCzas(suma.sekCardio) : cwiczenia.length ? zLiczba(cwiczenia.length, CWICZENIA) : 'Zrobione');
    const reszta = [suma.serie ? zLiczba(suma.serie, SERIE) : null, cwiczenia.length ? zLiczba(cwiczenia.length, CWICZENIA) : null, czas]
        .filter((t) => t && t !== glowny);

    return {
        typ: 'trening',
        // „Zeszyt” to nazwa kartki w aplikacji, a nie treningu.
        tytul: nazwa && rec.source !== 'zeszyt' ? nazwa : 'Mój trening',
        podtytul: [data && `${DNI[dzienTygodnia(numerDnia(rec.date))]}, ${dzienSlownie(data, dzis)}`, czas].filter(Boolean).join(' · '),
        data: data ? dzienSlownie(data, dzis) : null,
        pozycje,
        liczby,
        glowny,
        dodatek: reszta.join(' · ') || null,
    };
}

// „i jeszcze 1 ćwiczenie / 3 ćwiczenia / 5 ćwiczeń”.
export const iJeszcze = (n) => `i${NBSP}jeszcze ${zLiczba(n, CWICZENIA)}`;

// ---------- podsumowanie okresu ----------

// Okres: { rodzaj, rok, nr } (nr od 1: miesiąc 1–12, kwartał 1–4, półrocze 1–2, rok 1).
export const OKRESY = [
    { rodzaj: 'miesiac', etykieta: 'Miesiąc', mies: 1 },
    { rodzaj: 'kwartal', etykieta: 'Kwartał', mies: 3 },
    { rodzaj: 'polrocze', etykieta: 'Półrocze', mies: 6 },
    { rodzaj: 'rok', etykieta: 'Rok', mies: 12 },
];
const dlugosc = (rodzaj) => OKRESY.find((o) => o.rodzaj === rodzaj).mies;

export function okresZDaty(rodzaj, date) {
    const [rok, m] = czesciDaty(date);
    return { rodzaj, rok, nr: Math.floor((m - 1) / dlugosc(rodzaj)) + 1 };
}

const indeks = (o) => o.rok * (12 / dlugosc(o.rodzaj)) + o.nr - 1;

export function przesunOkres(o, ile) {
    const wRoku = 12 / dlugosc(o.rodzaj);
    const i = indeks(o) + ile;
    return { rodzaj: o.rodzaj, rok: Math.floor(i / wRoku), nr: (i % wRoku) + 1 };
}

const poczatek = (o) => (o.nr - 1) * dlugosc(o.rodzaj) + 1; // pierwszy miesiąc okresu

export function nazwaOkresu({ rodzaj, rok, nr }) {
    if (rodzaj === 'miesiac') return `${MIESIACE[nr - 1]} ${rok}`;
    if (rodzaj === 'kwartal') return `${nr}. kwartał ${rok}`;
    if (rodzaj === 'polrocze') return `${nr}. półrocze ${rok}`;
    return `rok ${rok}`;
}

// Rok w tytule tylko, gdy bez niego nie wiadomo, o który miesiąc chodzi (ponad 11 miesięcy temu).
function tytulOkresu(o, dzis) {
    if (o.rodzaj === 'rok') return `Mój rok ${o.rok}`;
    const [r, m] = czesciDaty(dzis);
    const nazwa = nazwaOkresu(o);
    const bezRoku = (r * 12 + m) - (o.rok * 12 + poczatek(o)) < 12 ? nazwa.replace(/ \d{4}$/, '') : nazwa;
    return `${o.rodzaj === 'polrocze' ? 'Moje' : 'Mój'} ${bezRoku}`;
}

const wOkresie = (o, data) => !!data && data[0] === o.rok && Math.floor((data[1] - 1) / dlugosc(o.rodzaj)) + 1 === o.nr;

// Okresy, między którymi da się chodzić strzałkami: od pierwszego treningu do dziś.
export function granice(trainings, rodzaj, dzis) {
    const dzisiaj = okresZDaty(rodzaj, dzis);
    const daty = (trainings || []).filter((t) => numerDnia(t?.date) !== null).map((t) => okresZDaty(rodzaj, t.date));
    const od = daty.reduce((naj, o) => (indeks(o) < indeks(naj) ? o : naj), dzisiaj);
    return { od, do: dzisiaj };
}

export const rownyOkres = (a, b) => a.rodzaj === b.rodzaj && indeks(a) === indeks(b);

// Ostatni okres z treningami (1 stycznia zwykle chodzi o grudzień i miniony rok); bez treningów: bieżący.
export function ostatniOkres(trainings, rodzaj, dzis) {
    const dzisiaj = okresZDaty(rodzaj, dzis);
    const zTreningami = (trainings || []).filter((t) => numerDnia(t?.date) !== null).map((t) => okresZDaty(rodzaj, t.date))
        .filter((o) => indeks(o) <= indeks(dzisiaj));
    return zTreningami.reduce((naj, o) => (!naj || indeks(o) > indeks(naj) ? o : naj), null) || dzisiaj;
}

// Ile ćwiczeń ma w okresie pobity rekord. Pierwszy wynik ćwiczenia jest punktem startu, nie rekordem.
function noweRekordy(trainings, okres) {
    const naj = new Map();
    const pobite = new Set();
    const wg = new Map();
    for (const s of serieRekordowe(trainings)) {
        const klucz = `${s.dzien}|${s.nazwa}`;
        const dotad = wg.get(klucz);
        if (!dotad || lepsza(s, dotad)) wg.set(klucz, s);
    }
    for (const s of wg.values()) {
        const dotad = naj.get(s.nazwa);
        if (dotad && lepsza(s, dotad) && wOkresie(okres, s.data)) pobite.add(s.nazwa);
        if (!dotad || lepsza(s, dotad)) naj.set(s.nazwa, s);
    }
    return pobite.size;
}

// Dwie najczęściej trenowane partie (według liczby serii), do podpisów pod zdjęciami.
function partie(cwiczenia) {
    const ile = new Map();
    for (const ex of cwiczenia) {
        const p = ex.name && exerciseMuscleGroup(ex.name);
        if (p && serieCwiczenia(ex).length) ile.set(p, (ile.get(p) || 0) + serieCwiczenia(ex).length);
    }
    return [...ile].sort((a, b) => b[1] - a[1]).map(([p]) => p).slice(0, 2);
}

// Zwraca null, gdy w okresie nie ma treningów.
export function danePodsumowania(trainings, okres, dzis) {
    const lista = (trainings || []).filter((t) => wOkresie(okres, czesciDaty(t?.date)));
    if (!lista.length) return null;
    const cwiczenia = lista.flatMap((t) => rozpiszSuperserie(t.exercises));
    const suma = podlicz(cwiczenia);
    const sekTreningow = lista.reduce((s, t) => s + n0(t.duration_seconds), 0);
    const dni = new Set(lista.map((t) => numerDnia(t.date)));
    const rekordy = noweRekordy(trainings, okres);

    const liczby = [[liczba(lista.length), odmien(lista.length, TRENINGI)]];
    if (suma.kg) liczby.push([kg(suma.kg), 'podniesione razem']);
    else if (suma.sekCardio) liczby.push([czasSlownie(suma.sekCardio), 'cardio razem']);
    else if (sekTreningow >= 60) liczby.push([czasSlownie(sekTreningow), 'w treningu']);
    if (rekordy) liczby.push([liczba(rekordy), odmien(rekordy, ['nowy rekord', 'nowe rekordy', 'nowych rekordów'])]);
    else if (suma.serie) liczby.push([liczba(suma.serie), odmien(suma.serie, SERIE)]);
    else liczby.push([liczba(dni.size), odmien(dni.size, DNI_TRENINGOWE)]);

    const miesiace = Array.from({ length: dlugosc(okres.rodzaj) }, (_, i) => {
        const m = poczatek(okres) + i;
        const pierwszy = Date.UTC(okres.rok, m - 1, 1) / 86400000;
        const ileDni = new Date(Date.UTC(okres.rok, m, 0)).getUTCDate();
        return {
            nazwa: MIESIACE[m - 1],
            przesuniecie: dzienTygodnia(pierwszy), // ile pustych miejsc przed pierwszym dniem (poniedziałek = 0)
            dni: Array.from({ length: ileDni }, (__, d) => dni.has(pierwszy + d)),
        };
    });

    const [lewa, prawa] = partie(cwiczenia);
    const najciezej = Math.max(0, ...cwiczenia.flatMap((ex) => serieCwiczenia(ex).map((s) => (n0(s.reps) > 0 ? liftedKg(ex.name, s.weight) : 0))));
    const zastepczy = suma.sekCardio ? 'cardio' : 'trening';
    return {
        typ: 'podsumowanie',
        tytul: tytulOkresu(okres, dzis),
        miesiace,
        liczby,
        podpisy: [lewa || zastepczy, najciezej ? kg(najciezej) : zLiczba(lista.length, TRENINGI), prawa || 'zrobione'],
    };
}

// ---------- odznaki ----------

// lista: [{ id, title, description, medal?, napisy? }]. Jedna odznaka albo cała kolekcja. `medal` to opis rysunku
// (medaleObrazy.js), bez niego rysunek wynika z id; `napisy` { nad, glowny, dodatek } zastępują domyślne.
export function daneOdznak(lista) {
    const jedna = lista.length === 1;
    return {
        typ: 'odznaki',
        medale: lista.map((o) => o.medal || o.id),
        nad: jedna ? 'Zdobyta odznaka' : 'Moja kolekcja',
        glowny: jedna ? lista[0].title : zLiczba(lista.length, ['odznaka', 'odznaki', 'odznak']),
        dodatek: jedna ? lista[0].description : null,
        nazwy: lista.map((o) => o.title),
        ...(jedna && lista[0].napisy),
    };
}

// ---------- tekst przy obrazku ----------

const ADRES = 'https://lukaszdudzinski.github.io/Ukis-BodyBuild/';

// Bez formy męskiej i żeńskiej.
export function tekstDoUdostepnienia(d) {
    const glowne = {
        rekord: () => `${d.naglowek}: ${d.cwiczenie}, ${d.ciezar} kg × ${d.powtorzenia}`,
        trening: () => [`Trening ukończony: ${d.tytul}`, d.liczby.map((l) => l.join(' ')).join(', ')].filter(Boolean).join('. '),
        podsumowanie: () => `${d.tytul}: ${d.liczby.map((l) => l.join(' ')).join(', ')}`,
        odznaki: () => (d.nazwy.length === 1 ? `Zdobyta odznaka: ${d.nazwy[0]}` : `Moje odznaki (${d.nazwy.length}): ${d.nazwy.join(', ')}`),
    }[d.typ]();
    return `${glowne}. Uki BodyBuild: ${ADRES}`.replaceAll(NBSP, ' ');
}
