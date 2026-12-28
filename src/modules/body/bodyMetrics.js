// Analiza sylwetki: BF% (US Navy), FFMI, WHR i ich normy. Czyste funkcje, bez DOM i bez pamięci.
import { normalizeHeightCm, normalizeWeightKg, normalizeDietGoal, sortNewestFirst } from '../diet/kcalGoal.js';
import { normalizeSklad, zrodloSkladu } from './skladCiala.js';

const positive = (v) => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
};

// Od najnowszego: wspólna z celem kcal (kcalGoal.js), eksportowana dalej dla dotychczasowych odbiorców.
export { sortNewestFirst };

// Własny wynik BF% z badania (kaliper, bioimpedancja): liczba od 2 do 60 albo null.
export function normalizeBfPercent(v) {
    const n = positive(v);
    return n !== null && n >= 2 && n <= 60 ? n : null;
}

// Obwody do wzoru US Navy i WHR (cm): talia 40–200, biodra 50–200, szyja 20–70. Wartość 10× za duża (wpisana
// w milimetrach) jest dzielona przez 10, jak wzrost w normalizeHeightCm; inna spoza zakresu (np. w calach) → null.
export const CIRCUMFERENCE_RANGES = {
    waist: { min: 40, max: 200, label: 'Talia' },
    hips: { min: 50, max: 200, label: 'Biodra' },
    neck: { min: 20, max: 70, label: 'Szyja' }
};

export function normalizeCircumferenceCm(key, v) {
    const r = CIRCUMFERENCE_RANGES[key];
    const n = positive(v);
    if (!r || n === null) return null;
    if (n >= r.min && n <= r.max) return n;
    const cm = Math.round(n) / 10; // mm → cm z dokładnością do 1 mm
    return cm >= r.min && cm <= r.max ? cm : null;
}

// Pole formularza Pomiarów (tekst, przecinek dziesiętny dozwolony): { value, error }. Puste → { null, null }.
export function checkCircumference(key, raw) {
    const s = String(raw ?? '').trim().replace(',', '.');
    if (!s) return { value: null, error: null };
    const value = normalizeCircumferenceCm(key, Number(s));
    if (value !== null) return { value, error: null };
    const r = CIRCUMFERENCE_RANGES[key];
    return { value: null, error: `${r.label}: wpisz obwód w centymetrach (${r.min}–${r.max} cm).` };
}

// Najnowsza wartość każdego pola osobno: wpis z samą wagą nie ukrywa wzrostu, talii, szyi ani bioder.
export function latestBodyFields(measurements) {
    const out = { weight: null, height: null, waist: null, neck: null, hips: null, bfMeasured: null };
    for (const m of sortNewestFirst(measurements)) {
        if (out.weight === null) {
            out.weight = normalizeWeightKg(m.weight); // 25–350 kg, jak przy celu kalorycznym
        }
        if (out.height === null) out.height = normalizeHeightCm(m.height);
        for (const k of ['waist', 'neck', 'hips']) {
            if (out[k] === null) out[k] = normalizeCircumferenceCm(k, m[k]); // mm → cm, spoza zakresu: wcześniejszy wpis
        }
        if (out.bfMeasured === null) out.bfMeasured = normalizeBfPercent(m.bf_measured);
    }
    return out;
}

// US Navy (obwody w cm). Talia nie większa niż szyja = błędne dane → null (bez NaN).
// Wynik spoza 2–60% to błąd danych (np. obwody w calach), nie skrajna sylwetka: null zamiast przycinania.
// Biodra bez żadnych korekt: wzór jest skalibrowany na zwykłym pomiarze.
export function navyBodyFat({ sex, height, waist, neck, hips }) {
    if ((sex !== 'male' && sex !== 'female') || !height || !waist || !neck || waist <= neck) return null;
    let bf;
    if (sex === 'male') {
        bf = 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(height)) - 450;
    } else {
        if (!hips) return null;
        bf = 495 / (1.29579 - 0.35004 * Math.log10(waist + hips - neck) + 0.22100 * Math.log10(height)) - 450;
    }
    return Number.isFinite(bf) && bf >= 2 && bf <= 60 ? bf : null;
}

// Normy BF% według płci i wieku: Gallagher D. i in., „Healthy percentage body fat ranges: an approach for
// developing guidelines based on body mass index”, Am J Clin Nutr 2000;72:694–701 (tabela dla osób białych).
// Pasma Gallagher → pięć warstw piramidy (decyzja właściciela 2026-12-03):
//   poniżej zdrowego minimum („underfat”) → Niezbędny albo Atletyczna, zdrowy („healthy”) → Fitness,
//   nadwaga („overweight”) → Podwyższony, otyłość („obese”) → Wysoki.
// Gallagher nie dzieli pasma „underfat”, więc granica Niezbędny/Atletyczna pochodzi z ACE (American Council on
// Exercise): tłuszcz niezbędny to u kobiet 10–13%, u mężczyzn 2–5%, więc „Niezbędny” = poniżej 14% (k) i 6% (m),
// a „Atletyczna” = od tej granicy do zdrowego minimum Gallagher dla grupy wieku.
// Progi „od” (dolna granica włącznie): [Atletyczna, Fitness, Podwyższony, Wysoki].
//   kobiety 20–39: 14, 21, 33, 39   40–59: 14, 23, 34, 40   60–79: 14, 24, 36, 42
//   mężczyźni 20–39: 6, 8, 20, 25   40–59: 6, 11, 22, 28   60–79: 6, 13, 25, 30
// Gallagher obejmuje 20–79 lat: młodszym pokazujemy normę 20–39, starszym 60–79; bez wieku 20–39 z podpowiedzią.
const BF_THRESHOLDS = {
    female: { '20–39': [14, 21, 33, 39], '40–59': [14, 23, 34, 40], '60–79': [14, 24, 36, 42] },
    male: { '20–39': [6, 8, 20, 25], '40–59': [6, 11, 22, 28], '60–79': [6, 13, 25, 30] }
};
export const BF_CATEGORIES = [
    { key: 'essential', text: 'Niezbędny (minimum do życia)', short: 'Niezbędny',
      desc: 'Najmniej tłuszczu, jaki organizm potrzebuje do życia. Dłuższe utrzymywanie tak niskiego poziomu może szkodzić zdrowiu.' },
    { key: 'athletes', text: 'Atletyczna', short: 'Atletyczna',
      desc: 'Mniej niż zdrowy zakres dla Twojego wieku. Typowe dla sportowców; sylwetka jest wyraźnie zarysowana.' },
    { key: 'fitness', text: 'Fitness (zdrowy zakres)', short: 'Fitness',
      desc: 'Zdrowy poziom tłuszczu dla Twojej płci i wieku.' },
    { key: 'elevated', text: 'Podwyższony', short: 'Podwyższony',
      desc: 'Tkanki tłuszczowej jest więcej, niż zalecają normy. Warto zadbać o ruch i dietę.' },
    { key: 'high', text: 'Wysoki', short: 'Wysoki',
      desc: 'Wysoki poziom zwiększa ryzyko zdrowotne. Warto porozmawiać ze specjalistą.' }
];

// Grupa wieku normy BF%. `note`: 'no-age' (wiek nieznany), 'under-20', 'over-79' albo null.
export function bfAgeGroup(age) {
    const a = Number.isFinite(age) ? age : null;
    if (a === null) return { label: '20–39', note: 'no-age' };
    if (a < 20) return { label: '20–39', note: 'under-20' };
    if (a < 40) return { label: '20–39', note: null };
    if (a < 60) return { label: '40–59', note: null };
    return { label: '60–79', note: a > 79 ? 'over-79' : null };
}

const bfThresholds = (sex, age) => (BF_THRESHOLDS[sex] ? BF_THRESHOLDS[sex][bfAgeGroup(age).label] : null);

// Liczba z przecinkiem dziesiętnym (zakresy słowami w piramidach).
const plNum = (v, dec = 0) => v.toFixed(dec).replace('.', ',');

// Zakresy słowami z progów „od”: „poniżej a”, „a – poniżej b”, …, „z i więcej”.
const rangeWords = (thresholds, dec = 0, unit = '') => [
    `poniżej ${plNum(thresholds[0], dec)}${unit}`,
    ...thresholds.slice(1).map((t, i) => `${plNum(thresholds[i], dec)} – poniżej ${plNum(t, dec)}${unit}`),
    `${plNum(thresholds[thresholds.length - 1], dec)}${unit} i więcej`
];

// Piramida BF%: pięć warstw od najmniejszej ilości tłuszczu (góra), z zakresem słowami z tych samych progów
// co kategoria (płeć i grupa wieku). `pas` = numer koloru warstwy. Bez znanej płci: null.
export function bfPyramid(sex, age = null) {
    const t = bfThresholds(sex, age);
    if (!t) return null;
    const ranges = rangeWords(t, 0, '%');
    return BF_CATEGORIES.map((c, i) => ({ key: c.key, name: c.short, desc: c.desc, range: ranges[i], pas: i }));
}

// WHR według WHO (Waist circumference and waist-hip ratio, 2008). WHO podaje próg „znacznie zwiększonego ryzyka
// powikłań metabolicznych”: mężczyźni ≥0,90, kobiety ≥0,85. Trzy pasma (decyzja właściciela 2026-12-03):
//   kobiety: niskie <0,80, umiarkowane 0,80–0,849, wysokie ≥0,85 (próg WHO);
//   mężczyźni: niskie <0,90, zwiększone 0,90–0,999 (to już próg WHO, więc nazwa mówi wprost o zwiększonym
//   ryzyku), wysokie ≥1,00.
// Ocena na wartości niezaokrąglonej: 0,846 to jeszcze „umiarkowane”, choć po zaokrągleniu wygląda na 0,85.
const WHR_THRESHOLDS = { female: [0.80, 0.85], male: [0.90, 1.00] };
const WHR_CATEGORIES = {
    female: [
        { key: 'low', text: 'Niskie ryzyko', short: 'Niskie ryzyko',
          desc: 'Tłuszcz nie gromadzi się nadmiernie w okolicy brzucha.' },
        { key: 'moderate', text: 'Umiarkowane ryzyko', short: 'Umiarkowane ryzyko',
          desc: 'Blisko progu WHO. Warto pilnować obwodu talii.' },
        { key: 'high', text: 'Wysokie ryzyko (próg WHO)', short: 'Wysokie ryzyko',
          desc: 'Od 0,85 WHO wskazuje znacznie zwiększone ryzyko chorób serca i cukrzycy typu 2.' }
    ],
    male: [
        { key: 'low', text: 'Niskie ryzyko', short: 'Niskie ryzyko',
          desc: 'Tłuszcz nie gromadzi się nadmiernie w okolicy brzucha.' },
        { key: 'increased', text: 'Zwiększone ryzyko (próg WHO)', short: 'Zwiększone ryzyko',
          desc: 'Od 0,90 WHO wskazuje znacznie zwiększone ryzyko chorób serca i cukrzycy typu 2.' },
        { key: 'high', text: 'Wysokie ryzyko', short: 'Wysokie ryzyko',
          desc: 'Wyraźnie powyżej progu WHO. Warto porozmawiać ze specjalistą.' }
    ]
};
const WHR_PAS = [2, 0, 4];

// FFMI (znormalizowany do 1,8 m): pasma jak dotąd na karcie; u kobiet „Genetyczna elita” od 22
// (decyzja właściciela 2026-12-03). Progi „od”: [Przeciętna, Dobra, Doskonała, Elita].
const FFMI_THRESHOLDS = { male: [18, 20, 22, 25], female: [15, 17, 19, 22] };
const FFMI_CATEGORIES = {
    male: [
        { key: 'below', text: 'Poniżej przeciętnej', short: 'Poniżej przeciętnej', desc: 'Mało masy mięśniowej jak na wzrost. Trening siłowy i białko w diecie pomogą ją zbudować.' },
        { key: 'average', text: 'Przeciętna muskulatura', short: 'Przeciętna', desc: 'Typowa masa mięśniowa osoby, która nie trenuje regularnie siłowo.' },
        { key: 'good', text: 'Dobra muskulatura (Wysportowany)', short: 'Dobra', desc: 'Wyraźnie wysportowana sylwetka po regularnym treningu.' },
        { key: 'excellent', text: 'Doskonała muskulatura', short: 'Doskonała', desc: 'Bardzo dużo mięśni, efekt lat konsekwentnego treningu.' },
        { key: 'elite', text: 'Genetyczna elita (lub doping)', short: 'Genetyczna elita', desc: 'Granica tego, co zwykle da się osiągnąć naturalnie.' }
    ],
    female: [
        { key: 'below', text: 'Poniżej przeciętnej', short: 'Poniżej przeciętnej', desc: 'Mało masy mięśniowej jak na wzrost. Trening siłowy i białko w diecie pomogą ją zbudować.' },
        { key: 'average', text: 'Przeciętna muskulatura', short: 'Przeciętna', desc: 'Typowa masa mięśniowa osoby, która nie trenuje regularnie siłowo.' },
        { key: 'good', text: 'Dobra muskulatura (Wysportowana)', short: 'Dobra', desc: 'Wyraźnie wysportowana sylwetka po regularnym treningu.' },
        { key: 'excellent', text: 'Doskonała muskulatura', short: 'Doskonała', desc: 'Bardzo dużo mięśni, efekt lat konsekwentnego treningu.' },
        { key: 'elite', text: 'Genetyczna elita', short: 'Genetyczna elita', desc: 'Granica tego, co zwykle da się osiągnąć naturalnie.' }
    ]
};

const category = (thresholds, list, value) => {
    if (!thresholds || !list || value === null || value === undefined) return null;
    const i = thresholds.findIndex(t => value < t);
    return list[i === -1 ? list.length - 1 : i];
};

export const bfCategory = (sex, bf, age = null) => category(bfThresholds(sex, age), BF_CATEGORIES, bf);
export const whrCategory = (sex, whr) => category(WHR_THRESHOLDS[sex], WHR_CATEGORIES[sex], whr);
export const ffmiCategory = (sex, v) => category(FFMI_THRESHOLDS[sex], FFMI_CATEGORIES[sex], v);

// WHR do wyświetlenia: obcięty (nie zaokrąglony) do 2 miejsc. Progi WHO mają 2 miejsca, więc pokazana liczba
// zawsze leży w tym samym paśmie co ocena (0,846 i 0,8498 → „0.84”, „Umiarkowane”). `sex` zostaje dla zgodności.
// eslint-disable-next-line no-unused-vars
export function formatWhr(sex, whr) {
    return (Math.floor(whr * 100 + 1e-9) / 100).toFixed(2);
}

// Piramida WHR: od najlepszej warstwy (niskie ryzyko) u góry. Bez płci: null (prośba o płeć).
export function whrPyramid(sex) {
    const t = WHR_THRESHOLDS[sex];
    if (!t) return null;
    const ranges = rangeWords(t, 2);
    return WHR_CATEGORIES[sex].map((c, i) => ({ key: c.key, name: c.short, desc: c.desc, range: ranges[i], pas: WHR_PAS[i] }));
}

// Piramida FFMI: od najlepszej warstwy (genetyczna elita) u góry; kolory jak na dawnej skali.
export function ffmiPyramid(sex) {
    const t = FFMI_THRESHOLDS[sex];
    if (!t) return null;
    const ranges = rangeWords(t);
    return FFMI_CATEGORIES[sex].map((c, i) => ({ key: c.key, name: c.short, desc: c.desc, range: ranges[i], pas: i })).reverse();
}

// Kolor zmiany „od pierwszego wpisu” według celu diety (`dietGoal`): 'good' | 'bad' | 'neutral'.
//   redukcja: spadek wagi i talii korzystny, wzrost niekorzystny;
//   masa: wzrost wagi korzystny, spadek niekorzystny; obwody mięśni (klatka, udo, biceps) tak samo;
//   utrzymanie albo cel nieznany: neutralnie. Biodra i szyja zawsze neutralnie.
// Skład ciała z wagi: tłuszcz (kg) jak talia; wzrost masy mięśniowej korzystny przy każdym celu, a spadek jak obwody mięśni.
const MUSCLE_KEYS = ['chest', 'thigh', 'biceps', 'muscle_kg'];
export function changeTone(key, delta, goal) {
    if (!delta) return 'neutral';
    const g = goal === null || goal === undefined || goal === '' ? null : normalizeDietGoal(goal);
    const up = delta > 0;
    if (key === 'muscle_kg' && up) return 'good';
    if (g === 'cut' && (key === 'weight' || key === 'waist' || key === 'fat_kg')) return up ? 'bad' : 'good';
    if (g === 'bulk' && (key === 'weight' || MUSCLE_KEYS.includes(key))) return up ? 'good' : 'bad';
    return 'neutral';
}

// FFMI znormalizowany do 1,8 m. Zawsze z wagi i BF% (bez `ffm_kg` z wagi składu ciała), żeby cała historia
// liczyła się jedną metodą.
export function ffmi(weight, height, bf) {
    if (!weight || !height || bf === null || bf === undefined) return null;
    const hm = height / 100;
    return (weight * (1 - bf / 100)) / (hm * hm) + 6.1 * (1.8 - hm);
}

// Wszystko, czego potrzebuje karta Sylwetka i prompt AI. `missing` = nazwy pól do uzupełnienia.
// `age` (lata, z readBodyProfile) wybiera grupę wieku normy BF%; bez wieku norma 20–39 lat.
export function bodySummary(measurements, sex, age = null) {
    const fields = latestBodyFields(measurements);
    const missing = [];
    if (sex !== 'male' && sex !== 'female') missing.push('Płeć');
    // Własny wynik z badania wygrywa z liczeniem z obwodów: wtedy obwodów (poza WHR) nie wymagamy.
    const measured = fields.bfMeasured;
    if (measured === null) {
        if (!fields.height) missing.push('Wzrost');
        if (!fields.waist) missing.push('Talia');
        if (!fields.neck) missing.push('Szyja');
        if (sex === 'female' && !fields.hips) missing.push('Biodra');
        if (!missing.length && fields.waist <= fields.neck) missing.push('Talia (musi być większa niż szyja)');
    }

    const bf = missing.length ? null : (measured !== null ? measured : navyBodyFat({ sex, ...fields }));
    // Komplet obwodów, a US Navy poza 2–60%: to błąd pomiaru, nie wynik — prosimy o sprawdzenie obwodów.
    if (!missing.length && bf === null) missing.push('Obwody (wynik poza 2–60%, sprawdź pomiary)');
    const bfSource = bf === null ? null : (measured !== null ? 'measured' : 'navy');
    const ffmiValue = ffmi(fields.weight, fields.height, bf);
    // WHR bez zaokrąglenia: ocena na dokładnej wartości (formatWhr obcina do 2 miejsc).
    const whr = fields.waist && fields.hips ? fields.waist / fields.hips : null;
    const s = sex === 'male' || sex === 'female' ? sex : null;
    return {
        fields,
        missing,
        bf,
        bfSource,
        bfCategory: bfCategory(s, bf, age),
        bfAgeGroup: bfAgeGroup(age),
        ffmi: ffmiValue,
        ffmiCategory: ffmiCategory(s, ffmiValue),
        whr,
        whrCategory: whrCategory(s, whr)
    };
}

const round1 = (v) => (v === null || v === undefined ? null : Math.round(v * 10) / 10);

// Pola składu w historii dla AI: [kolumna, klucz w prompcie]. Segmenty i reszta sklad_json nie wychodzą.
const SKLAD_DLA_AI = [
    ['fat_kg', 'tluszcz_kg'],
    ['muscle_kg', 'masa_miesniowa_kg'],
    ['water_pct', 'woda_pct'],
    ['visceral', 'tluszcz_trzewny'],
    ['bmr_kcal', 'bmr_z_wagi_kcal']
];
const NAZWY_WAG = { tanita: 'Tanita', '4fizjo': '4FIZJO', recznie: 'wpisane ręcznie' };

// Dane ciała do promptu AI: 5 najnowszych pomiarów w kolejności chronologicznej oraz profil (płeć, wiek, BF%, FFMI, WHR).
export function aiBodyContext(measurements, profile = {}) {
    const keys = ['weight', 'chest', 'waist', 'hips', 'thigh', 'biceps', 'neck'];
    const recent = sortNewestFirst(measurements).slice(0, 5).reverse().map(m => {
        const row = { date: m.date };
        for (const k of keys) {
            // Talia, biodra, szyja: mm → cm, spoza zakresu pomijamy (jak latestBodyFields).
            const v = CIRCUMFERENCE_RANGES[k] ? normalizeCircumferenceCm(k, m[k]) : positive(m[k]);
            if (v !== null) row[k] = v;
        }
        const h = normalizeHeightCm(m.height);
        if (h !== null) row.height = h;
        const sklad = normalizeSklad(m).values;
        for (const [kolumna, klucz] of SKLAD_DLA_AI) {
            if (sklad[kolumna] !== null) row[klucz] = sklad[kolumna];
        }
        const waga = NAZWY_WAG[zrodloSkladu(m)];
        if (waga) row.waga_skladu = waga;
        return row;
    });
    const sex = profile.sex === 'male' || profile.sex === 'female' ? profile.sex : null;
    const age = Number.isFinite(profile.age) ? profile.age : null;
    const s = bodySummary(measurements, sex, age);
    return {
        pomiary_historia: recent,
        profil_ciala: {
            plec: sex === 'female' ? 'kobieta' : sex === 'male' ? 'mężczyzna' : 'nie podano',
            wiek_lat: Number.isFinite(profile.age) ? profile.age : 'nie podano',
            tkanka_tluszczowa_proc: s.bf !== null ? round1(s.bf) : 'brak danych',
            ffmi: s.ffmi !== null ? round1(s.ffmi) : 'brak danych',
            whr: s.whr !== null ? Math.round(s.whr * 100) / 100 : 'brak danych'
        }
    };
}
