// Skład ciała z wagi (Tanita, 4FIZJO): pola, zakresy i zgodność liczb. Czyste funkcje, bez DOM i bez pamięci.
import { sortNewestFirst } from '../diet/kcalGoal.js';

// Kolejność jak na wydruku Tanity.
export const SKLAD_POLA = [
    { id: 'fat_kg', label: 'Tkanka tłuszczowa', unit: 'kg', min: 0.5, max: 250, dec: 1 },
    { id: 'ffm_kg', label: 'Masa beztłuszczowa (FFM)', unit: 'kg', min: 15, max: 200, dec: 1 },
    { id: 'muscle_kg', label: 'Masa mięśniowa', unit: 'kg', min: 10, max: 150, dec: 1 },
    { id: 'water_kg', label: 'Woda', unit: 'kg', min: 10, max: 150, dec: 1 },
    { id: 'water_pct', label: 'Woda', unit: '%', min: 30, max: 80, dec: 1 },
    { id: 'bone_kg', label: 'Masa kostna', unit: 'kg', min: 0.5, max: 10, dec: 1 },
    { id: 'bmr_kcal', label: 'Przemiana materii (BMR)', unit: 'kcal', min: 600, max: 5000, dec: 0 },
    { id: 'visceral', label: 'Tłuszcz trzewny', unit: 'poziom', min: 1, max: 59, dec: 0 }
];

// Pola spoza sekcji składu, które też przychodzą z odczytu. BF% w tych samych granicach co normalizeBfPercent.
const POLA_PODSTAWOWE = [
    { id: 'weight', label: 'Waga', unit: 'kg', min: 25, max: 350 },
    { id: 'fat_pct', label: 'Tkanka tłuszczowa', unit: '%', min: 2, max: 60 },
    { id: 'height', label: 'Wzrost', unit: 'cm', min: 100, max: 250 }
];

const WSZYSTKIE_POLA = [...SKLAD_POLA, ...POLA_PODSTAWOWE];

// Liczba z tekstu modelu albo z ręcznej poprawki: „74,2”, „74.2kg”, „1780 kcal”, „1 780”. Bez liczby → null (nigdy 0).
export function parseSkladNumber(raw) {
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
    if (typeof raw !== 'string') return null;
    // Spacje między cyframi to separator tysięcy („1 780”, także twarda spacja); kropka na końcu to koniec zdania.
    const s = raw.trim().replace(/(\d)[\s\u00a0\u202f]+(?=\d{3}\b)/g, '$1').replace(',', '.').replace(/\.$/, '');
    const m = s.match(/^(-?\d+(?:\.\d+)?)\s*(?:%|[a-z]+)?$/i);
    return m ? Number(m[1]) : null;
}

const wZakresie = (n, pole) => n !== null && n >= pole.min && n <= pole.max;

function normalizuj(definicje, pola) {
    const values = {};
    const bledy = {};
    for (const pole of definicje) {
        const raw = pola?.[pole.id];
        const n = parseSkladNumber(raw);
        const puste = raw === null || raw === undefined || String(raw).trim() === '';
        values[pole.id] = wZakresie(n, pole) ? n : null;
        if (!puste && values[pole.id] === null) bledy[pole.id] = `${pole.label}: ${pole.min}–${pole.max} ${pole.unit}`;
    }
    return { values, bledy };
}

// { values, bledy }: każde pole z SKLAD_POLA oraz weight, fat_pct, height. Puste → null bez błędu;
// wpisane, ale nieczytelne albo spoza zakresu → null i komunikat.
export const normalizeSklad = (pola) => normalizuj(WSZYSTKIE_POLA, pola);

// Pięć części ciała na ekranach 4FIZJO; pole odczytu to np. `fat_tulow_kg` albo `muscle_lewa_noga_kg`.
const NAZWY_CZESCI = { lewa_reka: 'Lewa ręka', prawa_reka: 'Prawa ręka', tulow: 'Tułów', lewa_noga: 'Lewa noga', prawa_noga: 'Prawa noga' };
export const CZESCI_FIZJO = Object.keys(NAZWY_CZESCI);

// Pola ekranów 4FIZJO, których nie ma w formularzu pomiaru.
export const POLA_FIZJO = [
    { id: 'muscle_pct', label: 'Mięśnie', unit: '%', min: 1, max: 100 },
    ...['fat', 'muscle'].flatMap((rodzaj) => CZESCI_FIZJO.map((c) => (
        { id: `${rodzaj}_${c}_kg`, label: NAZWY_CZESCI[c], unit: 'kg', min: 0, max: 100 })))
];

// Jak normalizeSklad, razem z POLA_FIZJO. Te same granice mają okno sprawdzenia, przeliczenia i zapis.
export const normalizeFizjo = (pola) => normalizuj([...WSZYSTKIE_POLA, ...POLA_FIZJO], pola);

// Liczby na wydruku wynikają z siebie nawzajem. `pole` to liczba wyliczana: ją oznaczamy przy niezgodności.
const REGULY = [
    { pole: 'fat_kg', z: ['weight', 'fat_pct'], licz: (v) => (v.weight * v.fat_pct) / 100, tolerancja: 0.3 },
    { pole: 'ffm_kg', z: ['weight', 'fat_kg'], licz: (v) => v.weight - v.fat_kg, tolerancja: 0.3 },
    { pole: 'water_pct', z: ['weight', 'water_kg'], licz: (v) => (v.water_kg / v.weight) * 100, tolerancja: 0.5 },
    { pole: 'bmr_kcal', z: ['bmr_kj'], licz: (v) => v.bmr_kj / 4.184, tolerancja: 3 },
    { pole: 'bmi', z: ['weight', 'height'], licz: (v) => v.weight / (v.height / 100) ** 2, tolerancja: 0.3 },
    // U Tanity masa mięśniowa to FFM bez kości.
    { pole: 'muscle_kg', z: ['ffm_kg', 'bone_kg'], licz: (v) => v.ffm_kg - v.bone_kg, tolerancja: 0.3 }
];

// Id pól do sprawdzenia z wydrukiem. Reguła bez którejś liczby jest pomijana.
export function sprawdzZgodnosc(v) {
    const n = {};
    for (const [k, raw] of Object.entries(v ?? {})) n[k] = parseSkladNumber(raw);
    const maLiczbe = (k) => n[k] !== null && n[k] !== undefined;
    return REGULY
        .filter((r) => [r.pole, ...r.z].every(maLiczbe))
        // 1e-9: różnica równa tolerancji nie może wypaść przez zaokrąglenia zmiennoprzecinkowe.
        .filter((r) => Math.abs(n[r.pole] - r.licz(n)) > r.tolerancja + 1e-9)
        .map((r) => r.pole);
}

// Waga różna od wagi z ostatniego pomiaru o więcej niż 5% → ['weight'] (model mógł zmyślić spójne liczby).
export function porownajZPoprzednim(v, poprzedni) {
    const teraz = parseSkladNumber(v?.weight);
    const wczesniej = parseSkladNumber(poprzedni?.weight);
    if (teraz === null || !(wczesniej > 0)) return [];
    return Math.abs(teraz - wczesniej) > wczesniej * 0.05 + 1e-9 ? ['weight'] : [];
}

// 4FIZJO BodyVision pokazuje procenty: kilogramy liczymy z wagi (1 miejsce po przecinku) i wymieniamy
// w `przeliczone`. Bez wagi albo procentu pole zostaje puste.
const PRZELICZENIA_FIZJO = [
    ['fat_kg', 'fat_pct'],
    ['water_kg', 'water_pct'],
    ['muscle_kg', 'muscle_pct']
];

export function przeliczFizjo(pola) {
    const { weight, fat_pct, water_pct, muscle_pct } = normalizeFizjo(pola).values;
    const values = { weight, fat_pct, water_pct, muscle_pct };
    const przeliczone = [];
    for (const [kg, pct] of PRZELICZENIA_FIZJO) {
        const n = values.weight !== null && values[pct] !== null
            ? Math.round((values.weight * values[pct]) / 10) / 10
            : null;
        values[kg] = wZakresie(n, SKLAD_POLA.find((p) => p.id === kg)) ? n : null;
        if (values[kg] !== null) przeliczone.push(kg);
    }
    return { values, przeliczone };
}

// Zgodność liczb z ekranów 4FIZJO: id pól do sprawdzenia (`bmi`: waga albo wzrost). Brak liczby wyłącza regułę.
export function sprawdzZgodnoscFizjo(pola) {
    const n = (id) => parseSkladNumber(pola?.[id]);
    const sa = (...liczby) => liczby.every((x) => x !== null);
    const [waga, tluszcz, kcal, bmi, wzrost] = ['weight', 'fat_pct', 'bmr_kcal', 'bmi', 'height'].map(n);
    const zle = new Set();
    // Waga liczy kcal z masy beztłuszczowej (wzór Katch-McArdle).
    if (sa(waga, tluszcz, kcal)) {
        const wzor = 370 + 21.6 * waga * (1 - tluszcz / 100);
        if (Math.abs(kcal - wzor) > wzor * 0.02) ['weight', 'fat_pct', 'bmr_kcal'].forEach((id) => zle.add(id));
    }
    if (sa(waga, bmi, wzrost) && wzrost > 0 && Math.abs(bmi - waga / (wzrost / 100) ** 2) > 0.2 + 1e-9) zle.add('bmi');
    // Części nie muszą sumować się do całości (bez głowy), ale nie mogą jej przekroczyć.
    for (const rodzaj of ['fat', 'muscle']) {
        const procent = n(`${rodzaj}_pct`);
        const id = CZESCI_FIZJO.map((c) => `${rodzaj}_${c}_kg`);
        const czesci = id.map(n);
        if (!sa(waga, procent, ...czesci)) continue;
        if (czesci.reduce((a, b) => a + b, 0) > ((waga * procent) / 100) * 1.05 + 1e-9) [`${rodzaj}_pct`, ...id].forEach((x) => zle.add(x));
    }
    return [...zle];
}

// Źródło składu we wpisie: waga ('tanita' | '4fizjo'), 'recznie' albo null (wpis bez żadnego z 8 pól).
// Każda waga liczy inaczej, więc serie i zmiany liczymy zawsze w obrębie jednego źródła.
export function zrodloSkladu(rec) {
    if (!SKLAD_POLA.some((p) => parseSkladNumber(rec?.[p.id]) !== null)) return null;
    let zrodlo = null;
    try {
        const json = typeof rec.sklad_json === 'string' ? JSON.parse(rec.sklad_json) : rec.sklad_json;
        zrodlo = json?.zrodlo;
    } catch {
        // Zepsuty zapis: liczby są w kolumnach, traktujemy je jak wpisane ręcznie.
    }
    return zrodlo === 'tanita' || zrodlo === '4fizjo' ? zrodlo : 'recznie';
}

// Źródła obecne w pomiarach; pierwsze to źródło najnowszego wpisu ze składem.
export function zrodlaSkladu(measurements) {
    return [...new Set(sortNewestFirst(measurements).map(zrodloSkladu).filter(Boolean))];
}

// Wartości jednego pola z jednej wagi, od najstarszej: [{ date, value }].
export function seriaSkladu(measurements, id, zrodlo) {
    return sortNewestFirst(measurements)
        .reverse()
        .filter((m) => zrodloSkladu(m) === zrodlo)
        .map((m) => ({ date: m.date, value: parseSkladNumber(m[id]) }))
        .filter((p) => p.value !== null);
}

// Zmiana od pierwszego do ostatniego pomiaru tej wagi, który ma daną wartość: { [id]: { od, wartosc } }.
// Pole z mniej niż dwoma pomiarami nie ma klucza.
export function zmianaSkladu(measurements, zrodlo) {
    const out = {};
    for (const { id } of SKLAD_POLA) {
        const seria = seriaSkladu(measurements, id, zrodlo);
        if (seria.length < 2) continue;
        // Zaokrąglenie do 0,1: 57.4 − 56 to w liczbach zmiennoprzecinkowych 1.3999…
        out[id] = { od: seria[0].date, wartosc: Math.round((seria[seria.length - 1].value - seria[0].value) * 10) / 10 };
    }
    return out;
}

// Tłuszcz trzewny w skali Tanity: 1–12 prawidłowy, 13–59 wysoki.
export function normaTrzewny(v) {
    const n = parseSkladNumber(v);
    if (n === null || n < 1 || n > 59) return null;
    return n <= 12 ? 'ok' : 'wysoki';
}

// Zakres wody w organizmie (%) według instrukcji wag Tanita.
const NORMY_WODY = { male: [50, 65], female: [45, 60] };

export function normaWody(pct, sex) {
    const n = parseSkladNumber(pct);
    const norma = NORMY_WODY[sex];
    if (n === null || !norma) return null;
    if (n < norma[0]) return 'nisko';
    return n > norma[1] ? 'wysoko' : 'ok';
}
