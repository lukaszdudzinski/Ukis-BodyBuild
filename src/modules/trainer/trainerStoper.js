// Czas ze stopera cardio w sesji klienta (UBB-46). Stoper zna tylko id ćwiczenia, więc sesji szukamy po nim w całym sejfie.
// Bez DOM. Gdy kartka tej sesji jest otwarta, czas wpisuje kartka: tu zapisany zginąłby przy jej następnym zapisie.
import { jestCardioSesji } from '../cardio/cardio.js';
import { czekajace, dzialajacy, odebrano, porzuc } from '../cardio/stoper.js';

const MIEJSCE = 'klient';
const maId = (ex, exerciseId) => String(ex.id) === String(exerciseId);

// Nowa sesja z czasem ćwiczenia cardio albo null, gdy takiego cardio w niej nie ma.
export function sessionWithCardioTime(session, exerciseId, sec) {
    const next = structuredClone(session);
    const ex = (next.exercises || []).find((e) => maId(e, exerciseId) && jestCardioSesji(e));
    if (!ex) return null;
    ex.cardioSec = Math.round(sec);
    return next;
}

// Zapisuje jeden czas ({ cwiczenie, sek }). Rzuca błąd (czas czeka dalej), gdy sejf jest zablokowany, zapis się nie udał,
// to samo id jest w kilku sesjach (czas mógłby trafić do innego klienta) albo takiego cardio nie ma w żadnej: sejf w pamięci
// nie zna ćwiczeń dodanych w drugiej karcie przeglądarki, a po usuniętych sprząta porzucNieznaneCzasy.
// Sesję czytamy tuż przed zapisem, więc wcześniejsze zmiany w niej zostają.
export async function zapiszCzasKlienta(vault, { cwiczenie, sek }) {
    const sesje = vault.list('session').filter((s) => (s.exercises || []).some((ex) => maId(ex, cwiczenie)));
    if (sesje.length > 1) throw new Error('NIEJEDNOZNACZNE_CWICZENIE');
    const next = sesje.length ? sessionWithCardioTime(sesje[0], cwiczenie, sek) : null;
    if (!next) throw new Error('NIEZNANE_CWICZENIE');
    await vault.put(next);
}

const idCardio = (sesje) => sesje.flatMap((s) => s.exercises || []).filter((ex) => jestCardioSesji(ex) && ex.id != null).map((ex) => String(ex.id));

// Ćwiczenie, którego stoper włączono na kartce → klient tej kartki. Tylko w pamięci: ćwiczenia, którego pierwszy zapis się
// nie udał, nie ma w żadnej sesji, a usunięcie klienta ma zabrać także jego stoper.
const klientCwiczenia = new Map();
export const zapamietajKlienta = (cwiczenie, clientId) => klientCwiczenia.set(String(cwiczenie), clientId);

// Po usunięciu sesji albo klienta (wtedy z `clientId`): stoper i czekające czasy ich ćwiczeń znikają, innych zostają.
export function porzucCzasySesji(usuniete, clientId = null) {
    const zKartki = [...klientCwiczenia].filter(([, klient]) => klient === clientId).map(([cwiczenie]) => cwiczenie);
    for (const id of [...idCardio(usuniete), ...zKartki]) porzuc(MIEJSCE, id);
}

// Czekające czasy ćwiczeń, których nie ma w żadnej sesji (pierwszy zapis się nie udał, sejf zastąpiony kopią): nikt by ich
// nie odebrał. Tylko tuż po odblokowaniu, przed zmianami w tej karcie. Druga karta przeglądarki ma jednak starszą kopię bazy
// i nie zna ćwiczeń dodanych gdzie indziej, więc działającego stopera nie ruszamy. Czekający czas takiego ćwiczenia przepada:
// stąd nie da się go odróżnić od porzuconego.
export function porzucNieznaneCzasy(vault) {
    if (!vault.isUnlocked()) return;
    klientCwiczenia.clear();
    const znane = new Set(idCardio(vault.list('session')));
    const dziala = dzialajacy();
    for (const { cwiczenie } of czekajace(MIEJSCE)) {
        if (!znane.has(cwiczenie) && !(dziala?.miejsce === MIEJSCE && dziala.cwiczenie === cwiczenie)) porzuc(MIEJSCE, cwiczenie);
    }
}

// Odbiory idą po kolei: dwa naraz czytałyby tę samą sesję sprzed zapisu.
let kolejka = Promise.resolve();

// Czekające czasy do sesji klientów. Nigdy nie rzuca: wpis, którego nie udało się zapisać, czeka na następną próbę.
export function odbierzCzasyKlienta(vault) {
    kolejka = kolejka.then(async () => {
        if (!vault.isUnlocked()) return;
        for (const wpis of czekajace(MIEJSCE)) {
            try {
                await zapiszCzasKlienta(vault, wpis);
                odebrano(wpis);
            } catch (e) {
                console.warn('[Strefa trenera] czas cardio niezapisany, czeka na następną próbę:', e && e.message);
            }
        }
    });
    return kolejka;
}
