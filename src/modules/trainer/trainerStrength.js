// Kreator treningu siłowego (UBB-100): z odpowiedzi trenera i wywiadu układa propozycję planu klienta, a potem rekord `plan`.
// Czysta logika bez DOM i bez zapisu. Reguły i ich źródła: docs/superpowers/specs/2026-12-28-bodybuild-kreator-silowy-design.md.
// Propozycja = { workouts: [{ type, extra, start, items: [{ move, role, name, sets, link? }], mobility: [id] }] }.

import { DAYS, newPlan, newWorkout, newExercise, setWeekValues, planSettings, SESSION_MINUTES } from './trainerPlan.js';
import { goalLabel } from './trainerModel.js';
import { ExerciseEntries } from '../../data/ExerciseCatalog.js';
import { isAssisted } from '../../data/exerciseTraits.js';
import { pickMobility, warmupText } from './trainerMobility.js';

export const LEVELS = { 1: 'Początkujący', 2: 'Średni', 3: 'Zaawansowany' };
export const EQUIPMENT = { silownia: 'Siłownia', hantle: 'Hantle i ławka' };
export const PRIORITIES = { nogi: 'Pośladki i nogi', plecy: 'Plecy', barki: 'Barki', klatka: 'Klatka', rece: 'Ręce', brzuch: 'Brzuch' };
export const FINISHERS = { rece: 'Ręce', lydki: 'Łydki', brzuch: 'Brzuch' };
export const WEEK_CHOICES = [4, 8, 12];
export const TIMES = [2, 3, 4, 5];
export const MAX_PRIORITIES = 3;
export const GOAL_NOTE_MAX = 1000;
const WARMUP_MIN = 10;
export const TIME_SLACK = 5; // szacunek jest przybliżony: do 5 minut ponad wybrany czas nie skracamy treningu

// ---------- Cele ----------
// reps/rest: ćwiczenia główne; sup: wspomagające; iso: izolacje. sets i week (serie w tygodniu na partię) według poziomu 1–3.
const HIPERTROFIA = {
    reps: '8–12', rest: 120, sup: ['10–12', 90], iso: ['12–15', 60], rir: [2, 2, 1],
    sets: [[2, 3], [3, 4], [3, 5]], week: [[5, 9], [10, 20], [10, 20]],
};
const WYTRZYMALOSC = {
    reps: '15–20', rest: 60, sup: ['15–20', 45], iso: ['15–20', 45], rir: [3, 2, 1],
    sets: [[2, 2], [2, 3], [2, 4]], week: [[6, 12], [6, 12], [6, 12]],
};
const GOALS = {
    sila: { reps: '3–5', rest: 180, sup: ['6–8', 120], iso: ['8–12', 90], rir: [3, 2, 1], sets: [[2, 3], [3, 5], [3, 6]], week: [[6, 12], [6, 12], [6, 12]] },
    moc: { reps: '3–5', rest: 180, sup: ['6–8', 120], iso: ['8–12', 90], rir: [4, 3, 3], sets: [[2, 3], [2, 4], [2, 5]], week: [[4, 8], [4, 8], [4, 8]] },
    hipertrofia: HIPERTROFIA,
    redukcja: { ...HIPERTROFIA, reps: '10–15', rir: [3, 2, 2] },
    wytrzymalosc: WYTRZYMALOSC,
    wydolnosc: WYTRZYMALOSC,
    zdrowie: { reps: '10–15', rest: 90, sup: ['10–15', 75], iso: ['12–15', 60], rir: [3, 3, 3], sets: [[2, 3], [2, 3], [2, 3]], week: [[5, 9], [5, 9], [5, 9]] },
    sportowy: { reps: '5–8', rest: 150, sup: ['8–10', 90], iso: ['10–12', 60], rir: [3, 2, 1], sets: [[2, 3], [3, 4], [3, 5]], week: [[6, 12], [6, 12], [6, 12]] },
};
export const goalParams = (goal) => GOALS[goal] || GOALS.zdrowie;

export function goalSummary(goal, level) {
    const g = goalParams(goal);
    const [lo, hi] = g.sets[level - 1];
    const [a, b] = g.week[level - 1];
    return { reps: g.reps, sets: lo === hi ? String(lo) : `${lo}–${hi}`, rest: g.rest, rir: g.rir[level - 1], week: `${a}–${b}` };
}

// ---------- Ćwiczenia ----------
// [nazwa z katalogu, najniższy poziom, wymaga siłowni]; `alt` tylko pod „Zamień”.
const G = true;
const POOLS = {
    biodro: { auto: [['Wznosy bioder ze sztangą w oparciu o ławkę', 1, G], ['Rumuński martwy ciąg', 1], ['Martwy ciąg', 2, G], ['Martwy ciąg sumo', 2, G]], alt: ['Martwy ciąg na jednej nodze', 'Wznosy bioder w oparciu o ławkę jednonóż', 'Mostki biodrowe'] },
    kolano: { auto: [['Przysiad z hantlą', 1], ['Suwnica', 1, G], ['Przysiad ze sztangą z tyłu', 2, G], ['Przysiad ze sztangą z przodu', 2, G], ['Przysiad bułgarski', 2]], alt: ['Suwnica Smitha', 'Zakroki', 'Wejście na box/step', 'Wykroki'] },
    przyciaganie: { auto: [['Przyciąganie linki wyciągu górnego do klatki piersiowej', 1, G], ['Wiosłowanie hantlami na ławce skośnej', 1], ['Przyciąganie linki wyciągu do brzucha, siedząc', 1, G], ['Wiosłowanie hantlą jednorącz', 1], ['Wiosłowanie sztangą', 2, G], ['Podciąganie', 3, G], ['Podciąganie w podchwycie', 3, G]], alt: ['Podciąganie na maszynie z odciążeniem', 'Wiosłowanie hantlami w opadzie tułowia', 'Podciąganie w podchwycie', 'Podciąganie'] },
    pchanie: { auto: [['Wyciskanie hantli na ławce płaskiej', 1], ['Wyciskanie hantli na ławce skośnej', 1], ['Wyciskanie sztangi na ławce płaskiej', 2, G], ['Wyciskanie sztangi na ławce skośnej', 2, G]], alt: ['Pompki', 'Pompki na poręczach'] },
    barki: { auto: [['Wyciskanie siłowe hantlami nad głowę, siedząc', 1], ['Wyciskanie siłowe hantlami nad głowę', 1], ['Wyciskanie siłowe nad głowę', 2, G]], alt: ['Wznosy hantli bokiem', 'Przyciąganie linki wyciągu do czoła na sznurku z rotacją zewnętrzną'] },
    kolano_jednonoz: { auto: [['Wykroki', 1], ['Zakroki', 1], ['Wejście na box/step', 1], ['Przysiad bułgarski', 2]], alt: ['Wykroki chodzone', 'Prostowanie nóg na maszynie'] },
    biodro_lekko: { auto: [['Mostki biodrowe', 1], ['Uginanie nóg na maszynie', 1, G], ['Martwy ciąg na jednej nodze', 2], ['Wznosy bioder w oparciu o ławkę jednonóż', 2]], alt: ['Wyprosty tułowia na ławce rzymskiej', 'Rumuński martwy ciąg'] },
    posladki_izolacja: { auto: [['Odwodzenie nóg na maszynie', 1, G], ['Wykopy na lince wyciągu', 1, G], ['Uginanie nóg na maszynie', 1, G], ['Mostki biodrowe', 1], ['Wejście na box/step', 1]], alt: ['Przywodzenie nóg na maszynie', 'Prostowanie nóg na maszynie', 'Wznosy bioder w oparciu o ławkę jednonóż'] },
    plecy_izolacja: { auto: [['Przyciąganie linki wyciągu do brzucha, siedząc', 1, G], ['Wiosłowanie hantlą jednorącz', 1], ['Wyprosty tułowia na ławce rzymskiej', 1, G]], alt: ['Wiosłowanie hantlami na ławce skośnej'] },
    barki_izolacja: { auto: [['Wznosy hantli bokiem', 1], ['Odwrotne rozpiętki, siedząc na maszynie', 1, G], ['Odwrotne rozpiętki hantlami w opadzie tułowia', 1], ['Przyciąganie linki wyciągu do czoła na sznurku z rotacją zewnętrzną', 1, G]], alt: ['Odwodzenie ramienia na lince wyciągu dolnego, stojąc', 'Wznosy hantli przodem'] },
    klatka_izolacja: { auto: [['Rozpiętki na lince wyciągu', 1, G], ['Rozpiętki', 1], ['Pompki', 1]], alt: ['Rozpiętki na ławce skośnej'] },
    biceps: { auto: [['Uginanie przedramion z hantlami', 1], ['Uginanie przedramion hantlami w uchwycie młotkowym', 1], ['Uginanie przedramion na lince wyciągu dolnego', 1, G], ['Uginanie przedramion na sztandze', 2, G]], alt: ['Uginanie przedramion, leżąc na ławce skośnej'] },
    triceps: { auto: [['Prostowanie przedramion na lince wyciągu górnego', 1, G], ['Wyciskanie francuskie, leżąc, hantlami', 1], ['Wyciskanie francuskie, siedząc', 1], ['Prostowanie przedramion, leżąc na gryfie łamanym', 2, G]], alt: ['Prostowanie przedramion z hantlami w opadzie tułowia', 'Wyciskanie, leżąc na ławce płaskiej w wąskim chwycie'] },
    lydki: { auto: [['Wspięcia na palce', 1], ['Wspięcia na palce, siedząc', 1, G]], alt: [] },
    brzuch: { auto: [['Brzuch - Wznosy nóg - W leżeniu na płasko', 1], ['Brzuch - Allahy - Spięcia na wyciągu górnym', 1, G], ['Brzuch - Kółko (Ab Roller) - Z kolan', 2], ['Brzuch - Scyzoryki', 2], ['Brzuch - Wznosy nóg - W zwisie na drążku', 3, G]], alt: ['Brzuch - Plank (Deska) - Masa ciała', 'Brzuch - Ławka skośna'] },
};
const GYM_ONLY = new Set(Object.values(POOLS).flatMap((p) => p.auto.filter((x) => x[2]).map((x) => x[0])).concat([
    'Suwnica Smitha', 'Podciąganie na maszynie z odciążeniem', 'Podciąganie', 'Podciąganie w podchwycie', 'Pompki na poręczach', 'Prostowanie nóg na maszynie', 'Przywodzenie nóg na maszynie',
    'Odwodzenie ramienia na lince wyciągu dolnego, stojąc', 'Wyciskanie, leżąc na ławce płaskiej w wąskim chwycie',
]));
const ONE_SIDE = new Set(['Martwy ciąg na jednej nodze', 'Wznosy bioder w oparciu o ławkę jednonóż', 'Przysiad bułgarski', 'Zakroki', 'Wejście na box/step', 'Wykroki', 'Wykroki chodzone', 'Wykopy na lince wyciągu', 'Wiosłowanie hantlą jednorącz', 'Odwodzenie ramienia na lince wyciągu dolnego, stojąc']);
const TIMED = new Set(['Brzuch - Plank (Deska) - Masa ciała', 'Brzuch - Plank (Deska) - Z obciążeniem']);
const HIP_THRUST = new Set(['Wznosy bioder ze sztangą w oparciu o ławkę', 'Wznosy bioder w oparciu o ławkę jednonóż', 'Mostki biodrowe']);

// Partia, do której liczą się serie. Pośladki z tyłem uda i przód uda osobno, bo mają osobne ćwiczenia w każdym treningu.
const BIG = new Set(['posladki', 'uda', 'plecy', 'klatka', 'barki']);
export const GROUPS = { posladki: 'pośladki i tył uda', uda: 'przód uda', plecy: 'plecy', klatka: 'klatka', barki: 'barki', biceps: 'biceps', triceps: 'triceps', lydki: 'łydki', brzuch: 'brzuch' };
const MOVE_GROUP = {
    biodro: 'posladki', biodro_lekko: 'posladki', posladki_izolacja: 'posladki', kolano: 'uda', kolano_jednonoz: 'uda',
    przyciaganie: 'plecy', plecy_izolacja: 'plecy', pchanie: 'klatka', klatka_izolacja: 'klatka', barki: 'barki', barki_izolacja: 'barki',
    biceps: 'biceps', triceps: 'triceps', lydki: 'lydki', brzuch: 'brzuch',
};
const PRIORITY_GROUPS = { nogi: ['posladki', 'uda'], plecy: ['plecy'], barki: ['barki'], klatka: ['klatka'], rece: ['biceps', 'triceps'], brzuch: ['brzuch'] };
const MOVE_PRIORITY = { biodro: 'nogi', kolano: 'nogi', przyciaganie: 'plecy', pchanie: 'klatka', barki: 'barki' };
const START_MOVE = { posladki: 'biodro', uda: 'kolano', plecy: 'przyciaganie', klatka: 'pchanie', barki: 'barki' };
const CATEGORY = new Map(ExerciseEntries.map((e) => [e.name, e.category]));
const CATEGORY_GROUP = { Klatka: 'klatka', Plecy: 'plecy', Barki: 'barki', Biceps: 'biceps', Triceps: 'triceps', Brzuch: 'brzuch' };

export function itemGroup(item) {
    if (item.move !== 'wlasne') return MOVE_GROUP[item.move];
    for (const [move, pool] of Object.entries(POOLS)) if (pool.auto.some(([n]) => n === item.name) || pool.alt.includes(item.name)) return MOVE_GROUP[move];
    return CATEGORY_GROUP[CATEGORY.get(item.name)] || null;
}

// ---------- Podział tygodnia ----------
export const DAY_TYPES = { fbw: 'całe ciało', gora: 'góra', dol: 'dół', pchanie: 'pchanie', przyciaganie: 'przyciąganie', slabe: 'słabsze partie' };
const SPLITS = {
    3: [['gora', 'dol', 'fbw'], ['fbw', 'pchanie', 'przyciaganie']],
    4: [['gora', 'dol', 'gora', 'dol'], ['gora', 'dol', 'pchanie', 'przyciaganie']],
    5: [['gora', 'dol', 'pchanie', 'przyciaganie', 'dol'], ['gora', 'dol', 'gora', 'dol', 'slabe']],
};
export const splitVariants = (times) => (SPLITS[times] || []).map((types) => ({ types, label: types.map((t) => DAY_TYPES[t]).join(' / ').replace(/^./, (c) => c.toUpperCase()) }));
export const recommendedSplit = (level, times) => (times >= 4 && level > 1 ? 'split' : 'fbw');

const dayTypes = (f) => (f.split === 'split' && SPLITS[f.times] ? SPLITS[f.times][f.variant] || SPLITS[f.times][0] : Array(f.times).fill('fbw'));

// Od których partii może zaczynać się trening danego rodzaju.
export const START_LABELS = { posladki: 'Pośladki', uda: 'Nogi', plecy: 'Plecy', klatka: 'Klatka', barki: 'Barki' };
const STARTS = {
    fbw: ['posladki', 'uda', 'plecy', 'klatka', 'barki'], gora: ['plecy', 'klatka', 'barki'], dol: ['uda', 'posladki'],
    pchanie: ['uda', 'klatka', 'barki'], przyciaganie: ['posladki', 'plecy'], slabe: [], dodatkowy: [],
};
export const startOptions = (type) => STARTS[type] || [];

const DAY = {
    gora: { main: ['przyciaganie', 'pchanie'], support: ['barki', 'przyciaganie'], fin: ['rece', 'brzuch'] },
    dol: { main: ['kolano', 'biodro'], support: ['kolano_jednonoz', 'biodro_lekko'], fin: ['lydki', 'brzuch'] },
    pchanie: { main: ['kolano', 'pchanie'], support: ['barki', 'kolano_jednonoz'], fin: ['triceps', 'lydki'] },
    przyciaganie: { main: ['biodro', 'przyciaganie'], support: ['przyciaganie', 'biodro_lekko'], fin: ['biceps', 'brzuch'] },
};
const FBW_MOVES = ['biodro', 'kolano', 'przyciaganie', 'pchanie'];
const LIGHT = { biodro: 'biodro_lekko', kolano: 'kolano_jednonoz' };
const ISOLATION = { nogi: 'posladki_izolacja', plecy: 'plecy_izolacja', barki: 'barki_izolacja', klatka: 'klatka_izolacja' };

// Trzy ruchy główne i jeden wspomagający, a po nich barki (projekt: „FBW w godzinę: 3 główne, potem barki”).
// Wspomagający jest ruch bez priorytetu; bez priorytetów zmienia się co trening.
function fbwMoves(f, i) {
    const has = (m) => f.priorities.includes(MOVE_PRIORITY[m]);
    const free = ['pchanie', 'biodro', 'kolano', 'przyciaganie'].filter((m) => !has(m));
    const light = free.length ? free[i % free.length] : FBW_MOVES[i % 4];
    const main = FBW_MOVES.filter((m) => m !== light);
    let support = [LIGHT[light] || light];
    // Priorytet barków przy lekkim pchaniu: klatka, wznosy i wyciskanie nad głowę na zmianę (układ właściciela 28.12).
    if (light === 'pchanie' && f.priorities.includes('barki')) support = [['pchanie', 'barki_izolacja', 'barki'][i % 3]];
    else support.push(i % 2 ? 'barki_izolacja' : 'barki');
    if (f.minutes >= 75 && support.length < 2) support.push(support[0].startsWith('barki') ? 'pchanie' : 'barki');
    return { main, support, fin: ['rece', 'lydki', 'brzuch'] };
}

// Drugie ćwiczenie wspomagające góry idzie na partię z priorytetem.
function splitMoves(f, type) {
    const day = DAY[type];
    if (type !== 'gora' || f.priorities.includes('plecy')) return day;
    if (f.priorities.includes('klatka')) return { ...day, support: ['barki', 'pchanie'] };
    return f.priorities.includes('barki') ? { ...day, support: ['barki', 'barki_izolacja'] } : day;
}

function defaultStart(f, type, i) {
    const allowed = startOptions(type);
    if (!allowed.length) return null;
    if (type === 'dol') return allowed[i >= 3 ? 1 : 0]; // drugi „dół” tygodnia od pośladków
    // „Pośladki i nogi” to dwa początki: jeden trening od pośladków, następny od nóg (układ właściciela 28.12).
    const wanted = f.priorities.flatMap((p) => (p === 'nogi' ? ['posladki', 'uda'] : [p])).filter((p) => allowed.includes(p));
    if (wanted.length) return wanted[i % wanted.length];
    return allowed[i % Math.min(allowed.length, 3)];
}

// ---------- Dobór ćwiczeń ----------
const allowedName = (f, name) => !(f.equipment === 'hantle' && GYM_ONLY.has(name)) && !f.skip.includes(name);

function pickName(f, move, used, inWorkout) {
    const pool = POOLS[move];
    let list = pool.auto.filter(([n, lvl]) => lvl <= f.level && allowedName(f, n));
    if (f.level > 1) list = list.slice().sort((a, b) => b[1] - a[1]);
    let names = list.map((x) => x[0]).filter((n) => !inWorkout.has(n));
    if (!names.length) names = pool.auto.map((x) => x[0]).concat(pool.alt).filter((n) => allowedName(f, n) && !inWorkout.has(n));
    if (!names.length) return null;
    return names.reduce((best, n) => ((used.get(n) || 0) < (used.get(best) || 0) ? n : best), names[0]);
}

// Zamienniki o tym samym ruchu, bez ćwiczeń już obecnych w treningu.
export function swapOptions(proposal, f, wi, ii) {
    const w = proposal.workouts[wi];
    const item = w.items[ii];
    const pool = POOLS[item.move];
    if (!pool) return [];
    const here = new Set(w.items.map((x) => x.name));
    return [...new Set(pool.auto.map((x) => x[0]).concat(pool.alt))].filter((n) => !here.has(n) && allowedName(f, n));
}

function buildWorkout(f, type, i, used, start) {
    const extra = type === 'dodatkowy';
    const items = [];
    const inWorkout = new Set();
    const add = (move, role, link = false) => {
        const name = pickName(f, move, used, inWorkout);
        if (!name) return null;
        inWorkout.add(name);
        used.set(name, (used.get(name) || 0) + 1);
        const item = { move, role, name, sets: 0 };
        if (link) item.link = true;
        items.push(item);
        return item;
    };
    const finish = (list) => {
        for (const x of list) {
            if (x === 'rece' && f.finishers.includes('rece')) {
                const first = add('biceps', 'iso', true);
                if (!add('triceps', 'iso') && first) delete first.link;
            } else if ((x === 'biceps' || x === 'triceps') && f.finishers.includes('rece')) add(x, 'iso');
            else if ((x === 'lydki' || x === 'brzuch') && f.finishers.includes(x)) add(x, 'iso');
        }
    };
    if (extra || type === 'slabe') {
        if (extra) { // małe partie, które w treningach głównych mają najmniej miejsca (decyzja właściciela 28.12)
            ['lydki', 'barki_izolacja', 'barki_izolacja'].forEach((m) => add(m, 'iso'));
            const first = add('biceps', 'iso', true);
            if (!add('triceps', 'iso') && first) delete first.link;
            ['brzuch', 'brzuch'].forEach((m) => add(m, 'iso'));
        } else {
            // Najwyżej dwie izolacje na partię: priorytety, potem reszta. Więcej wychodziłoby ponad tygodniowy zakres.
            const list = [...new Set([...f.priorities.filter((p) => ISOLATION[p]), 'nogi', 'plecy', 'barki'])].slice(0, 3);
            for (const a of [...list, ...list].slice(0, 5)) add(ISOLATION[a], 'iso');
            finish(['rece', 'brzuch']);
        }
        return { type, extra, start: null, items };
    }
    const day = type === 'fbw' ? fbwMoves(f, i) : splitMoves(f, type);
    const lead = START_MOVE[start];
    const isStart = (m) => m === lead;
    // Po starcie od góry ciała: najpierw nogi, potem pośladki; po starcie od nóg albo pośladków druga z tych partii.
    const order = start === 'posladki' ? ['biodro', 'kolano', 'przyciaganie', 'pchanie'] : ['kolano', 'biodro', 'przyciaganie', 'pchanie'];
    let main = order.filter((m) => day.main.includes(m));
    main = [...main.filter(isStart), ...main.filter((m) => !isStart(m))];
    let support = day.support.slice();
    // Barki zaczynają trening jako pierwsze wyciskanie.
    if (start === 'barki') {
        support = support.filter((m) => !m.startsWith('barki'));
        add('barki', 'support');
        if (type === 'fbw' && !support.length) support = f.priorities.includes('klatka') ? [] : ['pchanie'];
    } else if (start && !main.some(isStart)) {
        support = support.filter((x) => x !== lead && x !== LIGHT[lead]);
        main = [lead, ...main];
        if (main.length > 3) support.unshift(LIGHT[main[3]] || main[3]);
        main = main.slice(0, 3);
    }
    // Pół godziny: dwa ruchy główne, nogi na zmianę (biodro, przysiad), żeby ruch wspomagający się zmieścił.
    if (type === 'fbw' && f.minutes <= 30 && main.length > 2) {
        const legs = main.includes('biodro') && main.includes('kolano');
        const other = { biodro: 'kolano', kolano: 'biodro' }[lead]; // ruch, od którego trening się zaczyna, zawsze zostaje
        const out = legs ? other || (i % 2 ? 'biodro' : 'kolano') : main[1 + (i % 2)];
        main = main.filter((m) => m !== out);
    }
    // Trening od pleców albo klatki z priorytetem na barki: barki od razu po pierwszym ćwiczeniu, potem nogi.
    if (type === 'fbw' && (start === 'plecy' || start === 'klatka') && f.priorities.includes('barki') && support.some((m) => m.startsWith('barki'))) {
        const b = support.find((m) => m.startsWith('barki'));
        support.splice(support.indexOf(b), 1);
        add(main.shift(), 'main');
        add(b, 'support');
    }
    main.forEach((m) => add(m, 'main'));
    support.forEach((m) => add(m, 'support'));
    finish(day.fin);
    return { type, extra, start, items };
}

// ---------- Serie i czas ----------
const isPriority = (f, group) => f.priorities.some((p) => PRIORITY_GROUPS[p].includes(group));

function assignSets(f, workouts) {
    const g = goalParams(f.goal);
    const [min, max] = g.sets[f.level - 1];
    const [lo, hi] = g.week[f.level - 1];
    const slots = {};
    const counted = (it) => it.role !== 'iso';
    for (const w of workouts) if (!w.extra) for (const it of w.items) if (counted(it)) slots[itemGroup(it)] = (slots[itemGroup(it)] || 0) + 1;
    for (const w of workouts) {
        for (const it of w.items) {
            if (!counted(it)) { it.sets = f.minutes >= 60 && w.type !== 'slabe' ? 3 : 2; continue; } // „2 serie to praktycznie nic” (właściciel, 28.12)
            const group = itemGroup(it);
            const target = f.level === 1 || isPriority(f, group) ? hi : (lo + hi) / 2;
            const cap = it.role === 'support' ? Math.min(3, max) : max;
            it.sets = Math.max(Math.min(min, cap), Math.min(cap, Math.round(target / slots[group])));
            if (f.minutes <= 45) it.sets = Math.min(it.sets, isPriority(f, group) && it.role === 'main' && f.level > 1 ? 3 : 2);
        }
    }
}

const restOf = (f, it) => {
    const g = goalParams(f.goal);
    return it.role === 'main' ? g.rest : it.role === 'support' ? g.sup[1] : it.move === 'lydki' || it.move === 'brzuch' ? 45 : g.iso[1];
};

// Szacunek w minutach: rozgrzewka 10 (z seriami wstępnymi pierwszego ćwiczenia), praca, przerwy, serie wstępne i zmiana stanowiska.
export function workoutMinutes(f, w) {
    let sec = WARMUP_MIN * 60;
    w.items.forEach((it, i) => {
        const work = ONE_SIDE.has(it.name) ? 75 : 45;
        const linked = !!it.link && i < w.items.length - 1;
        sec += it.sets * work + (linked ? 0 : (it.sets - 1) * restOf(f, it) + 60);
        if (it.role === 'main' && i > 0) sec += 90;
    });
    return Math.round(sec / 60);
}

// Skracanie treningu, który się nie mieści: najpierw łydki, potem serie bez priorytetu, ręce, brzuch, na końcu serie priorytetów.
function fitTime(f, w) {
    const over = () => workoutMinutes(f, w) > f.minutes + TIME_SLACK;
    const drop = (moves) => { if (over()) w.items = w.items.filter((it) => !(it.role === 'iso' && moves.includes(it.move))); };
    const cut = (test, floor) => {
        while (over()) {
            const list = w.items.filter((it) => it.sets > floor && test(it));
            if (!list.length) return;
            list.reduce((a, b) => (b.sets >= a.sets ? b : a)).sets -= 1;
        }
    };
    const prio = (it) => isPriority(f, itemGroup(it));
    cut((it) => it.role === 'iso', 2);
    if (!f.priorities.includes('nogi')) drop(['lydki']);
    cut((it) => !prio(it), 2);
    cut(prio, 3);
    drop(['lydki']);
    if (!f.priorities.includes('rece')) drop(['biceps', 'triceps']);
    cut(prio, 2);
    if (!f.priorities.includes('brzuch')) drop(['brzuch']);
    drop(['biceps', 'triceps', 'brzuch']); // ruch wspomagający ważniejszy niż izolacje, bo bez niego partia wypada z planu
    while (over() && w.items.some((it) => it.role === 'support')) w.items.splice(w.items.findLastIndex((it) => it.role === 'support'), 1);
}

// ---------- Propozycja ----------
const mobilitySet = (it) => {
    if (HIP_THRUST.has(it.name) || it.move === 'posladki_izolacja') return 'biodra';
    return { biodro: 'zawias', biodro_lekko: 'zawias', kolano: 'przysiad', kolano_jednonoz: 'przysiad', przyciaganie: 'wioslowanie', plecy_izolacja: 'wioslowanie', pchanie: 'wyciskanie', klatka_izolacja: 'wyciskanie', barki: 'nad_glowe', barki_izolacja: 'nad_glowe' }[it.move] || null;
};
// Zestawy pod kolejne ruchy treningu (pierwsze dwa trafiają do rozgrzewki).
export const mobilitySets = (w) => [...new Set(w.items.map(mobilitySet).filter(Boolean))];

export function buildProposal(form) {
    const f = form;
    const used = new Map();
    const workouts = dayTypes(f).map((type, i) => buildWorkout(f, type, i, used, defaultStart(f, type, i)));
    if (f.extra) workouts.push(buildWorkout(f, 'dodatkowy', workouts.length, used, null));
    assignSets(f, workouts);
    workouts.forEach((w) => { fitTime(f, w); w.mobility = pickMobility(mobilitySets(w).slice(0, 2)); });
    return { workouts };
}

// „Zaczyna od”: układa ten jeden trening od nowa, pozostałe (i ręczne zamiany w nich) zostają.
export function restartWorkout(proposal, f, wi, start) {
    const next = structuredClone(proposal);
    const used = new Map();
    next.workouts.forEach((w, k) => { if (k !== wi) for (const it of w.items) used.set(it.name, (used.get(it.name) || 0) + 1); });
    next.workouts[wi] = buildWorkout(f, next.workouts[wi].type, wi, used, start);
    const probe = structuredClone(next.workouts);
    assignSets(f, probe);
    const w = next.workouts[wi];
    w.items.forEach((it, k) => { it.sets = probe[wi].items[k].sets; });
    fitTime(f, w);
    w.mobility = pickMobility(mobilitySets(w).slice(0, 2));
    return next;
}

// Zmiana pierwszych ćwiczeń zmienia rozgrzewkę tylko wtedy, gdy trener jej sam nie ustawił.
function refreshMobility(w) {
    if (!w.mobilityOwn) w.mobility = pickMobility(mobilitySets(w).slice(0, 2));
}

export function replaceItem(proposal, wi, ii, name) {
    const next = structuredClone(proposal);
    const w = next.workouts[wi];
    const it = w.items[ii];
    it.name = name;
    const pool = POOLS[it.move];
    if (!pool || !(pool.auto.some(([n]) => n === name) || pool.alt.includes(name))) it.move = 'wlasne';
    refreshMobility(w);
    return next;
}

export function removeItem(proposal, wi, ii) {
    const next = structuredClone(proposal);
    const w = next.workouts[wi];
    if (ii > 0 && w.items[ii - 1].link && !w.items[ii].link) delete w.items[ii - 1].link;
    w.items.splice(ii, 1);
    refreshMobility(w);
    return next;
}

export function addItem(proposal, wi, name) {
    const next = structuredClone(proposal);
    next.workouts[wi].items.push({ move: 'wlasne', role: 'iso', name, sets: 2 });
    return next;
}

export function setMobility(proposal, wi, ids) {
    const next = structuredClone(proposal);
    next.workouts[wi].mobility = ids;
    next.workouts[wi].mobilityOwn = true;
    return next;
}

// Serie w tygodniu na partię, policzone z ćwiczeń propozycji (bez treningu dodatkowego).
export function weeklySets(proposal, f) {
    const [lo, hi] = goalParams(f.goal).week[f.level - 1];
    const out = {};
    for (const w of proposal.workouts) if (!w.extra) for (const it of w.items) { const g = itemGroup(it); if (g) out[g] = (out[g] || 0) + it.sets; }
    // Duża partia bez ani jednej serii też jest na liście (0), żeby trener zobaczył brak.
    return Object.keys(GROUPS).filter((g) => out[g] || BIG.has(g))
        .map((g) => ({ id: g, label: GROUPS[g], sets: out[g] || 0, priority: isPriority(f, g), high: out[g] > hi, low: BIG.has(g) && (out[g] || 0) < lo }));
}

// Co naprawdę podniesie partie, które są poniżej zakresu: sprawdzamy to, układając plan z jedną zmianą.
// [{ text, patch }]; bez patch: zostaje dodanie ćwiczenia (także wtedy, gdy trener sam usunął partię).
export function lowHints(proposal, f) {
    const lows = (p, form) => weeklySets(p, form).filter((s) => s.low).map((s) => s.id);
    const now = lows(proposal, f);
    if (!now.length) return [];
    const base = lows(buildProposal(f), f);
    const out = [];
    if (now.some((g) => base.includes(g))) {
        const helps = (patch) => { const g = { ...f, ...patch }; return lows(buildProposal(g), g).length < base.length; };
        const minutes = SESSION_MINUTES.find((m) => m > f.minutes && helps({ minutes: m }));
        if (minutes) out.push({ text: `dłuższy trening (${minutes} min)`, patch: { minutes } });
        const times = TIMES.find((t) => t > f.times && helps({ times: t, variant: 0 }));
        if (times) out.push({ text: `${times} ${times < 5 ? 'treningi' : 'treningów'} w tygodniu`, patch: { times, variant: 0 } });
    }
    return out.length ? out : [{ text: 'Dodaj ćwiczenie na tę partię.' }];
}

// ---------- Tygodnie ----------
// Etapy planu: od którego tygodnia (od 0) i co. Początkujący zaczyna od 3 tygodni wprowadzenia.
export function phases(weeks, level) {
    const last = weeks - 1;
    if (level === 1) {
        const out = [[0, 'wprowadzenie'], [3, 'cel']];
        if (weeks === 12) out.push([6, 'lzejszy'], [7, 'cel']);
        if (weeks > 4) out.push([last, 'lzejszy']);
        return out.map(([from, kind]) => ({ from, kind }));
    }
    const out = [];
    for (let w = 0; w < weeks; w += 4) out.push([w, w ? 'cel' : 'kalibracja'], ...(w ? [] : [[1, 'cel']]), [w + 3, 'lzejszy']);
    return out.map(([from, kind]) => ({ from, kind }));
}
export const PHASE_LABEL = { wprowadzenie: 'wprowadzenie', kalibracja: 'dobór ciężarów', cel: 'cel główny', lzejszy: 'lżej' };

export function dose(f, it, kind = 'cel') {
    const g = goalParams(f.goal);
    const base = it.role === 'main' ? g.reps : it.role === 'support' ? g.sup[0] : it.move === 'lydki' || it.move === 'brzuch' ? '12–15' : g.iso[0];
    const rir = g.rir[f.level - 1];
    const reps = TIMED.has(it.name) ? '' : kind === 'wprowadzenie' ? '12–15' : base;
    const sets = kind === 'lzejszy' ? Math.min(it.sets, Math.max(2, Math.ceil(it.sets / 2))) : it.sets;
    return { sets, reps, rir: kind === 'cel' ? rir : Math.max(3, rir), rest: restOf(f, it) };
}

export function itemNote(it, first) {
    return [
        first && it.role !== 'iso' ? 'Serie wstępne są w rozgrzewce.' : it.role === 'main' ? 'Przed tym 2 lekkie serie wstępne.' : '',
        ONE_SIDE.has(it.name) ? 'Powtórzenia na stronę.' : '',
        TIMED.has(it.name) ? '20–30 s na serię.' : '',
        isAssisted(it.name) ? 'Większy ciężar na stosie ułatwia: postęp to mniej odciążenia.' : '',
    ].filter(Boolean).join(' ');
}

// ---------- Formularz ----------
const list = (v) => (Array.isArray(v) ? v : []);

export function initialForm({ client = null, interview = null, settings = null } = {}) {
    const a = (interview && interview.answers) || {};
    const val = (id) => (a[id] ? a[id].value : undefined);
    const razy = Number(val('dostepnosc_razy'));
    const times = razy ? Math.min(5, Math.max(2, razy)) : 3;
    const level = val('znajomosc_cwiczen') === 'Dobrze' ? 2 : 1;
    const days = list(val('dostepnosc_stale_dni')).filter((d) => DAYS.some((x) => x.id === d)).slice(0, times);
    const disliked = String(val('nielubiane') || '');
    return {
        times, days, extra: false, split: recommendedSplit(level, times), variant: 0, level,
        minutes: planSettings(settings).sessionMinutes, equipment: 'silownia',
        goal: (interview && interview.goal) || (client && client.goal) || 'zdrowie',
        goalNote: String((interview && interview.goalOwnWords) || '').slice(0, GOAL_NOTE_MAX),
        priorities: [], finishers: Object.keys(FINISHERS), skip: dislikedExercises(disliked), disliked,
        weeks: level === 1 ? 8 : 4, // początkujący: 3 tygodnie wprowadzenia, więc 4 tygodnie to za mało
        // Kreator układa od 2 do 5 treningów: inna odpowiedź z wywiadu (wish) jest pokazana wprost, nie jako „z wywiadu”.
        from: { times: TIMES.includes(razy), wish: razy && !TIMES.includes(razy) ? razy : null, level: !!val('znajomosc_cwiczen'), days: days.length > 0, goal: !!(interview && interview.goal), goalNote: !!(interview && interview.goalOwnWords) },
    };
}

const fold = (s) => String(s || '').toLocaleLowerCase('pl').replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '');
const STEMS = ['wykro', 'zakro', 'przysi', 'martw', 'pompk', 'podci', 'wioslo', 'bulgar', 'suwnic', 'wspiec', 'plank', 'desk', 'wycisk', 'rozpiet', 'uginan', 'francus', 'sumo', 'rumun', 'mostk', 'allah', 'scyzor', 'poreczach'];
const POOL_NAMES = [...new Set(Object.values(POOLS).flatMap((p) => p.auto.map((x) => x[0]).concat(p.alt)))];

// Ćwiczenia, których klient nie lubi, znalezione w tekście wywiadu. Trener widzi listę i może ją zmienić.
export function dislikedExercises(text) {
    const out = new Set();
    for (const part of fold(text).split(/[,;.\n]| i | oraz | ani /)) {
        if (/lubi/.test(part) && !/nie (\S+ )?lubi/.test(part)) continue; // „lubi przysiady” to nie zakaz
        const stems = STEMS.filter((s) => part.includes(s));
        if (/hip[\s-]?thrust/.test(part)) HIP_THRUST.forEach((n) => out.add(n));
        if (stems.length) POOL_NAMES.filter((n) => stems.every((s) => fold(n).includes(s))).forEach((n) => out.add(n));
    }
    return [...out];
}

// ---------- Plan klienta ----------
export function toPlan(proposal, f, { client, settings = null, today } = {}) {
    const plan = newPlan({ client, settings, today });
    plan.goal = f.goal;
    plan.name = `Plan — ${goalLabel(f.goal)}`;
    plan.weeks = f.weeks;
    const note = String(f.goalNote || '').trim().slice(0, GOAL_NOTE_MAX);
    if (note) plan.goalNote = note;
    plan.workouts = [];
    const days = DAYS.map((d) => d.id).filter((d) => f.days.includes(d));
    const effort = (rir) => (plan.intensity === 'rpe' ? 10 - rir : rir);
    proposal.workouts.forEach((w, wi) => {
        const workout = newWorkout(plan);
        workout.days = !w.extra && days[wi] ? [days[wi]] : [];
        workout.warmup = warmupText(w.mobility, w.items[0] && w.items[0].role !== 'iso' ? w.items[0].name : null);
        workout.exercises = w.items.map((it, i) => {
            let ex = newExercise(plan, { name: it.name });
            for (const { from, kind } of phases(f.weeks, f.level)) {
                const d = dose(f, it, kind);
                ex = setWeekValues(ex, from, { sets: d.sets, reps: d.reps, kg: null, effort: effort(d.rir) });
            }
            ex.restSec = restOf(f, it);
            ex.note = itemNote(it, i === 0);
            ex.supersetWithNext = !!it.link && i < w.items.length - 1;
            return ex;
        });
        plan.workouts.push(workout);
    });
    return plan;
}

export { SESSION_MINUTES };
