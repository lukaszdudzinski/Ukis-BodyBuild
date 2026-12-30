// Wyzwania miesięczne i rekordy cardio (UBB-109), czyste funkcje liczone z historii treningów.
// Co miesiąc: liczba treningów dopasowana do osoby i maszyna miesiąca przez 6 dni. Jedno wyzwanie = srebro, oba = złoto.
import { exerciseKey } from '../../data/ExerciseCatalog.js';
import { jestCardio, rozpiszSuperserie, sekundyCardio } from '../cardio/cardio.js';
import { czesciDaty, numerDnia } from '../../utils/dzien.js';

export const DNI_MASZYNY = 6;
const MIN_TRENINGOW = 8;
const MAX_TRENINGOW = 20;
const REKORD_OD_SEK = 10 * 60;
const KROTKIE = ['skierg', 'schody']; // tu 10 minut to już dużo

export const MASZYNY = {
    orbitrek: { nazwa: 'Orbitrek', wzor: /orbitrek/ },
    ergometr: { nazwa: 'Ergometr', wzor: /ergometr|wioślar/ },
    skierg: { nazwa: 'SkiErg', wzor: /ski ?-?erg/ },
    bieznia: { nazwa: 'Bieżnia', wzor: /bieżni/ },
    rowerek: { nazwa: 'Rowerek', wzor: /rower/ },
    schody: { nazwa: 'Schody', wzor: /schod|stairmaster/ },
    cardio: { nazwa: 'Dowolne cardio', wzor: null },
};
const KOLEJNOSC = ['orbitrek', 'ergometr', 'skierg', 'bieznia', 'rowerek', 'schody', 'orbitrek', 'bieznia', 'ergometr', 'skierg', 'rowerek', 'cardio'];

export const maszynaMiesiaca = (m) => KOLEJNOSC[m - 1];
export const minutyMaszyny = (id, minuty) => (KROTKIE.includes(id) ? 10 : minuty);

const dwie = (n) => String(n).padStart(2, '0');
export const miesiacDaty = (date) => {
    const d = czesciDaty(date);
    return d && `${d[0]}-${dwie(d[1])}`;
};
export function przesunMiesiac(miesiac, o) {
    const [r, m] = miesiac.split('-').map(Number);
    const n = r * 12 + m - 1 + o;
    return `${Math.floor(n / 12)}-${dwie((n % 12) + 1)}`;
}

// Id maszyny, 'inne' dla pozostałego cardio, null dla ćwiczenia, które nie jest cardio.
export function maszynaCwiczenia(ex) {
    if (!ex || !(ex.type === 'cardio' || jestCardio(ex.name))) return null;
    const nazwa = exerciseKey(ex.name);
    if (nazwa.startsWith('zajęcia')) return 'inne'; // zajęcia na rowerach to nie rowerek na siłowni
    return Object.keys(MASZYNY).find((id) => MASZYNY[id].wzor?.test(nazwa)) || 'inne';
}

const sesjeCardio = (t) => rozpiszSuperserie(t?.exercises)
    .map((ex) => ({ maszyna: maszynaCwiczenia(ex), sek: sekundyCardio(ex) })).filter((s) => s.maszyna && s.sek > 0);

// Trening z wynikiem: seria z powtórzeniami albo cardio z czasem. Pusta kartka i przepisany plan jeszcze nim nie są.
export function maWynik(t) {
    return sesjeCardio(t).length > 0
        || rozpiszSuperserie(t?.exercises).some((ex) => Array.isArray(ex.sets) && ex.sets.some((s) => parseInt(s?.reps) > 0));
}

const zMiesiaca = (trainings, miesiac) => (trainings || []).filter((t) => t && miesiacDaty(t.date) === miesiac && maWynik(t));

function mediana(liczby) {
    const l = [...liczby].sort((a, b) => a - b);
    const s = l.length >> 1;
    return l.length % 2 ? l[s] : (l[s - 1] + l[s]) / 2;
}

export function celeMiesiaca(trainings, miesiac) {
    const poprzednie = [-3, -2, -1].map((o) => zMiesiaca(trainings, przesunMiesiac(miesiac, o)));
    const wczesniej = (trainings || []).some((t) => t && maWynik(t) && miesiacDaty(t.date) && miesiacDaty(t.date) < przesunMiesiac(miesiac, -3));
    const pierwszy = wczesniej ? 0 : poprzednie.findIndex((l) => l.length > 0);
    const okres = pierwszy < 0 ? [] : poprzednie.slice(pierwszy);
    const srednia = okres.length ? okres.reduce((s, l) => s + l.length, 0) / okres.length : 0;
    const treningi = Math.min(MAX_TRENINGOW, Math.max(MIN_TRENINGOW, Math.ceil(srednia * 1.1 - 1e-9)));
    const minuty = okres.flat().flatMap(sesjeCardio).map((s) => s.sek / 60);
    const m = minuty.length ? mediana(minuty) : 0;
    return { treningi, minuty: m >= 20 ? 20 : m >= 15 ? 15 : 10 };
}

export function postepMiesiaca(trainings, miesiac, cel, dzis) {
    const teraz = numerDnia(dzis);
    const lista = zMiesiaca(trainings, miesiac).filter((t) => numerDnia(t.date) <= teraz);
    const potrzeba = minutyMaszyny(cel.maszyna, cel.minuty) * 60;
    const czasDnia = new Map();
    for (const t of lista) {
        const sek = sesjeCardio(t).filter((s) => cel.maszyna === 'cardio' || s.maszyna === cel.maszyna).reduce((s, x) => s + x.sek, 0);
        if (sek) czasDnia.set(numerDnia(t.date), (czasDnia.get(numerDnia(t.date)) || 0) + sek);
    }
    const treningi = { ile: Math.min(lista.length, cel.treningi), cel: cel.treningi };
    const maszyna = { ile: Math.min([...czasDnia.values()].filter((s) => s >= potrzeba).length, DNI_MASZYNY), cel: DNI_MASZYNY };
    const zrobione = [treningi, maszyna].filter((p) => p.ile >= p.cel).length;
    return { treningi, maszyna, stopien: [null, 'srebro', 'zloto'][zrobione] };
}

// Najdłuższa pojedyncza sesja na każdej maszynie; przy remisie zostaje data pierwszej.
export function rekordyCardio(trainings, dzis = null) {
    const wynik = {};
    const teraz = dzis ? numerDnia(dzis) : Infinity;
    const poDacie = (trainings || []).filter((t) => numerDnia(t?.date) !== null && numerDnia(t.date) <= teraz).sort((a, b) => numerDnia(a.date) - numerDnia(b.date));
    for (const t of poDacie) {
        for (const { maszyna, sek } of sesjeCardio(t)) {
            if (maszyna !== 'inne' && sek >= REKORD_OD_SEK && sek > (wynik[maszyna]?.sek || 0)) wynik[maszyna] = { sek, data: `${miesiacDaty(t.date)}-${dwie(czesciDaty(t.date)[2])}` };
        }
    }
    return wynik;
}
