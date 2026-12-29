// Odznaki liczone z historii treningów (bez DOM): warunki i postęp.
import { dzienTygodnia, numerDnia } from '../../utils/dzien.js';

const CEL_TYGODNIA = 5; // „Żelazna Wola”: treningi od poniedziałku do niedzieli
const CEL_DNI = 3; // „Dyscyplina”: dni treningowe pod rząd

const numeryDni = (trainings) => (trainings || []).map((t) => numerDnia(t?.date)).filter((n) => n !== null);
const poniedzialek = (n) => n - dzienTygodnia(n);

// „Dyscyplina” (3 dni treningowe pod rząd) i „Żelazna Wola” (5 treningów od poniedziałku do niedzieli).
export function odznakiZHistorii(trainings) {
    const dni = numeryDni(trainings);
    const zbior = new Set(dni);
    const tygodnie = new Map();
    for (const n of dni) tygodnie.set(poniedzialek(n), (tygodnie.get(poniedzialek(n)) || 0) + 1);
    const wynik = [];
    if (dni.some((n) => zbior.has(n + 1) && zbior.has(n + 2))) wynik.push('streak_3');
    if ([...tygodnie.values()].some((ile) => ile >= CEL_TYGODNIA)) wynik.push('iron_will');
    return wynik;
}

// Postęp do niezdobytych odznak: treningi z tego tygodnia i trwająca seria dni (dziś albo do wczoraj, bo dziś jeszcze można ćwiczyć).
export function postepOdznak(trainings, dzis) {
    const teraz = numerDnia(dzis);
    const dni = numeryDni(trainings);
    const zbior = new Set(dni);
    const wTygodniu = dni.filter((n) => poniedzialek(n) === poniedzialek(teraz)).length;
    let seria = 0;
    for (let n = zbior.has(teraz) ? teraz : teraz - 1; zbior.has(n); n--) seria++;
    const ile = (jest, cel, slowo) => ({ ile: Math.min(jest, cel), cel, opis: `${Math.min(jest, cel)} z ${cel} ${slowo}` });
    return {
        iron_will: ile(wTygodniu, CEL_TYGODNIA, 'treningów'),
        streak_3: ile(seria, CEL_DNI, 'dni'),
    };
}
