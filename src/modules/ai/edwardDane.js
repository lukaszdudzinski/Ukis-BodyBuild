// Podsumowanie danych dla czatu z Edwardem (zlecenie 53, 2026-12-17): Edward odpowiada na podstawie danych z aplikacji.
// Krótki tekst (do EDWARD_DANE_LIMIT znaków) idzie razem z pytaniem w polu `dataSummary`, tylko po zgodzie na AI
// (aiConsent.js), tak jak dane audytu. Bez nicku i imienia. Ciało i profil liczy aiBodyContext (ten sam co audyt AI),
// nazwy ćwiczeń canonicalExerciseName (jak audyt), cele diety kcalGoal.js i macroTargets.js (jak ekran Diety).
import { hasAiConsent } from './aiConsent.js';
import { aiBodyContext, sortNewestFirst } from '../body/bodyMetrics.js';
import { normalizeSklad, zrodloSkladu, zmianaSkladu } from '../body/skladCiala.js';
import { readBodyProfile, normalizeDietGoal, computeKcalTarget, loadKcalGoal, isAdvancedExperience } from '../diet/kcalGoal.js';
import { computeMacroTargets } from '../diet/macroTargets.js';
import { canonicalExerciseName } from '../../data/ExerciseCatalog.js';
import { isAssisted } from '../../data/exerciseTraits.js';
import { formatCzas, opisCzasu, sekundyCardio } from '../cardio/cardio.js';
import { localDateStr } from '../notebook/notebookModel.js'; // „dziś” = data lokalna telefonu, nie UTC

export const EDWARD_DANE_LIMIT = 2500;
export const EDWARD_DNI_TRENINGI = 28;
export const EDWARD_DNI_DIETA = 7;
const MAX_CWICZEN = 6;
const MAX_NAZWA = 60;
const MAX_ANALIZA = 300;

const iso = (d) => localDateStr(d);
const dzienPrzed = (now, dni) => {
    const d = new Date(now.getTime());
    d.setDate(d.getDate() - dni);
    return iso(d);
};
const dniMiedzy = (od, doDnia) => Math.round((Date.parse(doDnia) - Date.parse(od)) / 86400000);
const liczba = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
const zeZnakiem = (v) => (v > 0 ? '+' : v < 0 ? '−' : '±') + liczba(Math.abs(v));
const przytnij = (t, max) => {
    const s = String(t ?? '').replace(/\s+/g, ' ').trim();
    return s.length > max ? s.slice(0, max - 1) + '…' : s;
};
const czytaj = (storage, klucz) => {
    try { return storage.getItem(klucz); } catch (e) { return null; }
};

// Ćwiczenia treningu bez superserii (superseria trzyma ćwiczenia w `exercises`).
export function splaszcz(exercises) {
    const wynik = [];
    for (const ex of Array.isArray(exercises) ? exercises : []) {
        if (!ex) continue;
        if (Array.isArray(ex.exercises)) wynik.push(...splaszcz(ex.exercises));
        else wynik.push(ex);
    }
    return wynik;
}

// Najlepsza seria sesji: najwyższy szacowany 1RM (Epley), przy ciężarze ciała najwięcej powtórzeń.
// Maszyna z odciążeniem: najlepsza jest seria z najmniejszą pomocą, a seria bez wpisanych kilogramów jest ostatnia.
function najlepszaSeria(sets, odciazenie = false) {
    let best = null;
    for (const s of Array.isArray(sets) ? sets : []) {
        const reps = Number(s && s.reps);
        const weight = Number(s && s.weight) || 0;
        if (!Number.isFinite(reps) || reps <= 0) continue;
        const wynik = weight > 0 ? (odciazenie ? -weight : weight * (1 + reps / 30)) : odciazenie ? -Infinity : 0;
        if (!best || wynik > best.wynik || (wynik === best.wynik && reps > best.reps)) best = { weight, reps, wynik, ...(odciazenie ? { odciazenie } : {}) };
    }
    return best;
}
export const opisSerii = (s) => (s.odciazenie && s.weight > 0 ? `${s.reps} powt. z odciążeniem ${liczba(s.weight)} kg (mniej = lepiej)` : s.weight > 0 ? `${s.reps} × ${liczba(s.weight)} kg` : `${s.reps} powt. (${s.odciazenie ? 'odciążenia nie wpisano' : 'ciężar ciała'})`);

function treningi(trainings, now) {
    const od = dzienPrzed(now, EDWARD_DNI_TRENINGI - 1);
    const dzis = iso(now);
    const okres = (Array.isArray(trainings) ? trainings : [])
        .filter(t => t && typeof t.date === 'string' && t.date >= od && t.date <= dzis)
        .sort((a, b) => a.date.localeCompare(b.date));
    if (!okres.length) return { linie: [`Treningi (ostatnie ${EDWARD_DNI_TRENINGI} dni): brak zapisanych treningów.`], cwiczenia: [], brak: true };

    // Cardio bez serii idzie z czasem, w osobnej pozycji: dawne serie tego samego ćwiczenia liczą się jak dotąd.
    const mapa = new Map();
    for (const t of okres) {
        for (const ex of splaszcz(t.exercises)) {
            const best = najlepszaSeria(ex.sets, isAssisted(ex.name));
            const czas = !best && opisCzasu(ex) ? formatCzas(sekundyCardio(ex)) : null;
            if (!best && !czas) continue;
            const nazwa = przytnij(canonicalExerciseName(ex.name) || 'Ćwiczenie', MAX_NAZWA);
            const klucz = `${czas ? 'czas' : 'serie'}|${nazwa}`;
            if (!mapa.has(klucz)) mapa.set(klucz, { nazwa, sesje: [] });
            mapa.get(klucz).sesje.push({ date: t.date, best, czas });
        }
    }
    const tygodniowo = liczba(okres.length / (EDWARD_DNI_TRENINGI / 7));
    const linie = [`Treningi (ostatnie ${EDWARD_DNI_TRENINGI} dni): ${okres.length}, średnio ${tygodniowo} w tygodniu; ostatni ${okres[okres.length - 1].date}.`];
    const glowne = [...mapa.values()]
        .sort((a, b) => b.sesje.length - a.sesje.length || b.sesje[b.sesje.length - 1].date.localeCompare(a.sesje[a.sesje.length - 1].date))
        .slice(0, MAX_CWICZEN);
    const cwiczenia = glowne.map(({ nazwa, sesje }) => {
        const pierwsza = sesje[0];
        const ostatnia = sesje[sesje.length - 1];
        const poczatek = `- ${nazwa}: ${sesje.length} ${sesje.length === 1 ? 'sesja' : sesje.length < 5 ? 'sesje' : 'sesji'}`;
        if (ostatnia.czas) {
            return `${poczatek}, czas ${sesje.length > 1 ? `${pierwsza.czas} (${pierwsza.date}) → ` : ''}${ostatnia.czas} (${ostatnia.date})`;
        }
        const najlepsza = sesje.reduce((a, s) => (s.best.wynik > a.best.wynik || (s.best.wynik === a.best.wynik && s.best.reps > a.best.reps) ? s : a));
        const przebieg = sesje.length > 1
            ? `najlepsza seria ${opisSerii(pierwsza.best)} (${pierwsza.date}) → ${opisSerii(ostatnia.best)} (${ostatnia.date})`
            : `najlepsza seria ${opisSerii(ostatnia.best)} (${ostatnia.date})`;
        const rekord = najlepsza !== pierwsza && najlepsza !== ostatnia && najlepsza.best.wynik > 0 ? `; najlepszy wynik w okresie ${opisSerii(najlepsza.best)}` : '';
        return `${poczatek}, ${przebieg}${rekord}`;
    });
    if (cwiczenia.length) linie.push('Główne ćwiczenia:');
    return { linie, cwiczenia, brak: false };
}

const POLA_CIALA = [
    ['weight', 'waga', 'kg'], ['waist', 'talia', 'cm'], ['hips', 'biodra', 'cm'], ['chest', 'klatka', 'cm'],
    ['thigh', 'udo', 'cm'], ['biceps', 'biceps', 'cm'], ['neck', 'szyja', 'cm']
];

// Skład ciała z wagi (UBB-62): pola dla Edwarda w kolejności z projektu i dopisek o źródle.
const POLA_SKLADU = [
    { id: 'fat_kg', nazwa: 'tkanka tłuszczowa', jedn: ' kg' },
    { id: 'muscle_kg', nazwa: 'masa mięśniowa', jedn: ' kg' },
    { id: 'water_pct', nazwa: 'woda', jedn: '%', jednZmiany: ' pkt proc.' },
    { id: 'visceral', nazwa: 'tłuszcz trzewny', jedn: '' },
    { id: 'bmr_kcal', nazwa: 'BMR z wagi', jedn: ' kcal' }
];
const DOPISEK_WAGI = { tanita: 'waga składu ciała Tanita', '4fizjo': 'waga składu ciała 4FIZJO', recznie: 'skład wpisany ręcznie' };
const TA_SAMA_WAGA = { tanita: 'ta sama waga: Tanita', '4fizjo': 'ta sama waga: 4FIZJO', recznie: 'wpisy ręczne' };

const ileTemu = (date, now) => {
    const wiek = date ? dniMiedzy(date, iso(now)) : null;
    return wiek !== null && wiek > EDWARD_DNI_TRENINGI ? `, ${wiek} dni temu` : '';
};

// Najnowszy wpis ze składem (z całej historii, nie tylko z ostatnich pomiarów) i zmiany w obrębie jego wagi.
// Bez składu `wpis` jest null i tekst Edwarda zostaje taki jak bez tej funkcji.
function skladZWagi(measurements) {
    const lista = sortNewestFirst(measurements);
    for (const [i, rec] of lista.entries()) {
        const zrodlo = zrodloSkladu(rec);
        if (!zrodlo) continue;
        const { values } = normalizeSklad(rec);
        const pola = POLA_SKLADU.filter((p) => values[p.id] !== null);
        if (!pola.length) continue;
        const zmiany = zmianaSkladu(measurements, zrodlo);
        const odDaty = new Map();
        for (const p of pola) {
            const z = zmiany[p.id];
            if (z) odDaty.set(z.od, [...(odDaty.get(z.od) || []), `${p.nazwa} ${zeZnakiem(z.wartosc)}${p.jednZmiany ?? p.jedn}`]);
        }
        return {
            date: rec.date,
            najnowszy: i === 0,
            tekst: pola.map((p) => `${p.nazwa} ${liczba(values[p.id])}${p.jedn}`).join(', '),
            dopisek: DOPISEK_WAGI[zrodlo],
            zmiany: [...odDaty].map(([od, z]) => `Zmiana składu od ${od} (${TA_SAMA_WAGA[zrodlo]}): ${z.join(', ')}.`)
        };
    }
    return null;
}

function pomiary(ciało, wpisSkladu, now) {
    const hist = ciało.pomiary_historia;
    if (!hist.length) return { linie: ['Pomiary ciała: brak zapisanych pomiarów.'], brak: true };
    const ost = hist[hist.length - 1];
    const wartosci = POLA_CIALA.filter(([k]) => ost[k] !== undefined).map(([k, n, j]) => `${n} ${liczba(ost[k])} ${j}`);
    if (ost.height !== undefined) wartosci.push(`wzrost ${liczba(ost.height)} cm`);
    const skladOstatniego = wpisSkladu && wpisSkladu.najnowszy ? wpisSkladu : null;
    if (skladOstatniego) wartosci.push(skladOstatniego.tekst);
    const dopisek = skladOstatniego ? ` (${skladOstatniego.dopisek})` : '';
    const linie = [`Ostatni pomiar (${ost.date || 'bez daty'}${ileTemu(ost.date, now)}): ${wartosci.join(', ') || 'bez wartości'}${dopisek}.`];
    if (hist.length > 1) {
        const pierw = hist[0];
        const zmiany = POLA_CIALA.filter(([k]) => ost[k] !== undefined && pierw[k] !== undefined)
            .map(([k, n, j]) => `${n} ${zeZnakiem(ost[k] - pierw[k])} ${j}`);
        if (zmiany.length) linie.push(`Zmiana od ${pierw.date || 'pierwszego z nich'} (${hist.length} ostatnich pomiarów): ${zmiany.join(', ')}.`);
    }
    if (wpisSkladu) {
        if (!wpisSkladu.najnowszy) {
            linie.push(`Ostatni skład ciała (${wpisSkladu.date || 'bez daty'}${ileTemu(wpisSkladu.date, now)}): ${wpisSkladu.tekst} (${wpisSkladu.dopisek}).`);
        }
        linie.push(...wpisSkladu.zmiany);
    }
    return { linie, brak: false };
}

const ETYKIETY_CELU = { cut: 'redukcja', maintenance: 'utrzymanie', bulk: 'budowa masy' };

// Cele Diety (kcal i makro) dokładnie jak na ekranie Diety, bez zapisu: ręczny cel wygrywa, potem wyliczony,
// potem ostatni zapisany. Wspólne dla czatu Edwarda i Analiz AI, żeby oba mówiły to samo co Dieta.
export function celeDiety(measurements, profil, cel, storage) {
    const { goal: zapisany } = loadKcalGoal(storage);
    const wyliczony = computeKcalTarget(measurements, {
        activity: parseFloat(czytaj(storage, 'dietActivity') || '1.55'),
        goal: cel, sex: profil.sex, age: profil.age,
        advanced: isAdvancedExperience(czytaj(storage, 'trainingExperience'))
    });
    const kcal = zapisany && zapisany.source === 'manual' ? zapisany.kcal : (wyliczony ? wyliczony.kcal : (zapisany ? zapisany.kcal : null));
    const makro = kcal ? computeMacroTargets(measurements, { kcal, goal: cel, sex: profil.sex, age: profil.age }) : null;
    return { kcal, makro };
}

function dieta(dietLogs, measurements, profil, cel, storage) {
    const dni = new Map();
    for (const l of Array.isArray(dietLogs) ? dietLogs : []) {
        if (!l || typeof l.date !== 'string') continue;
        const d = dni.get(l.date) || { kcal: 0, bialko: 0 };
        d.kcal += Number(l.calories) || 0;
        d.bialko += Number(l.protein) || 0;
        dni.set(l.date, d);
    }
    const { kcal: kcalCel, makro } = celeDiety(measurements, profil, cel, storage);
    const celTxt = kcalCel
        ? `Cel: ${kcalCel} kcal${makro ? `, białko ok. ${makro.protein.target} g` : ''} dziennie.`
        : 'Cel kalorii: nieustalony (brak wagi w pomiarach).';
    if (!dni.size) return { linie: [`Dieta (ostatnie ${EDWARD_DNI_DIETA} dni): brak zapisanych posiłków. ${celTxt}`], brak: true };
    const suma = [...dni.values()].reduce((a, d) => ({ kcal: a.kcal + d.kcal, bialko: a.bialko + d.bialko }), { kcal: 0, bialko: 0 });
    const n = dni.size;
    return {
        linie: [`Dieta (ostatnie ${EDWARD_DNI_DIETA} dni): posiłki zapisane w ${n} z ${EDWARD_DNI_DIETA} dni; w tych dniach średnio ${Math.round(suma.kcal / n)} kcal i ${Math.round(suma.bialko / n)} g białka. ${celTxt}`],
        brak: false
    };
}

// Czysta funkcja: dane z bazy i pamięci → tekst. `storage` z getItem (localStorage albo atrapa w testach).
export function zbudujPodsumowanie({ trainings = [], measurements = [], dietLogs = [], analyses = [], storage, now = new Date() } = {}) {
    const profil = readBodyProfile(storage, now);
    const pomiaryLista = Array.isArray(measurements) ? measurements : [];
    const cialo = aiBodyContext(pomiaryLista, profil);
    const celSurowy = czytaj(storage, 'dietGoal');
    const cel = normalizeDietGoal(celSurowy);
    const celTxt = !celSurowy ? 'nie podano' : (ETYKIETY_CELU[celSurowy] || przytnij(celSurowy, MAX_NAZWA));
    const staz = czytaj(storage, 'trainingExperience');

    const p = cialo.profil_ciala;
    const profilTxt = [
        `płeć: ${p.plec}`,
        `wiek: ${typeof p.wiek_lat === 'number' ? `${p.wiek_lat} lat` : 'nie podano'}`,
        `cel: ${celTxt}`,
        staz ? `staż: ${przytnij(staz, MAX_NAZWA)}` : null
    ].filter(Boolean).join('; ');
    const sklad = [
        typeof p.tkanka_tluszczowa_proc === 'number' ? `tkanka tłuszczowa ${liczba(p.tkanka_tluszczowa_proc)}%` : null,
        typeof p.ffmi === 'number' ? `FFMI ${liczba(p.ffmi)}` : null,
        typeof p.whr === 'number' ? `WHR ${String(p.whr).replace('.', ',')}` : null
    ].filter(Boolean);

    const tr = treningi(trainings, now);
    const po = pomiary(cialo, skladZWagi(pomiaryLista), now);
    const di = dieta(dietLogs, pomiaryLista, profil, cel, storage);

    const braki = [];
    if (p.plec === 'nie podano') braki.push('płeć (Pomiary ciała)');
    if (typeof p.wiek_lat !== 'number') braki.push('rok urodzenia (Dieta → ustawienia zapotrzebowania)');
    if (!celSurowy) braki.push('cel (Dieta albo wywiad w Analizach AI)');
    if (po.brak) braki.push('pomiary ciała');
    if (tr.brak) braki.push('treningi');
    if (di.brak) braki.push('posiłki w Diecie');

    const ostatnia = Array.isArray(analyses) && analyses.length ? analyses[0] : null;

    const glowa = [
        `Dane z aplikacji na dzień ${iso(now)}.`,
        `Profil: ${profilTxt}.`,
        ...(sklad.length ? [`Skład ciała: ${sklad.join(', ')}.`] : []),
        ...tr.linie
    ];
    const cwiczenia = [...tr.cwiczenia];
    const ogon = [
        ...po.linie,
        ...di.linie,
        ...(braki.length ? [`Brakuje w aplikacji: ${braki.join(', ')}.`] : [])
    ];
    let analiza = ostatnia && ostatnia.content
        ? [`Ostatnia Analiza AI (${ostatnia.date || 'bez daty'}), początek: „${przytnij(ostatnia.content.replace(/[#*>`_]/g, ''), MAX_ANALIZA)}”`]
        : [];

    const zloz = () => [...glowa, ...cwiczenia, ...ogon, ...analiza].join('\n');
    let tekst = zloz();
    // Limit: najpierw znika streszczenie analizy, potem ćwiczenia od najrzadszych, na końcu twarde cięcie.
    if (tekst.length > EDWARD_DANE_LIMIT && analiza.length) { analiza = []; tekst = zloz(); }
    while (tekst.length > EDWARD_DANE_LIMIT && cwiczenia.length) { cwiczenia.pop(); tekst = zloz(); }
    if (tekst.length > EDWARD_DANE_LIMIT) tekst = tekst.slice(0, EDWARD_DANE_LIMIT - 1) + '…';
    return tekst;
}

// Zbiera dane z bazy i buduje podsumowanie. Bez zgody na AI zwraca pusty tekst (nic nie jest czytane ani wysyłane).
export async function zbierzDaneEdwarda({ db = window.DatabaseManager, storage = localStorage, now = new Date() } = {}) {
    if (!hasAiConsent(storage) || !db) return '';
    const bezpiecznie = async (fn) => {
        try { return (await fn()) || []; } catch (e) { return []; }
    };
    const [trainings, measurements, dietLogs, analyses] = await Promise.all([
        bezpiecznie(() => db.getTrainings()),
        bezpiecznie(() => db.getMeasurements()),
        bezpiecznie(() => db.getDietLogsByDateRange(dzienPrzed(now, EDWARD_DNI_DIETA - 1), iso(now))),
        bezpiecznie(() => db.getAiAnalyses())
    ]);
    return zbudujPodsumowanie({ trainings, measurements, dietLogs, analyses, storage, now });
}
