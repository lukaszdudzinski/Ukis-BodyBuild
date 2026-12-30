// Stan wyzwań miesięcznych: cele ustalone na początku miesiąca i zdobyte medale. Zaliczone wyzwanie zostaje na zawsze.
import { celeMiesiaca, maWynik, maszynaMiesiaca, MASZYNY, miesiacDaty, postepMiesiaca } from './wyzwaniaModel.js';

const KLUCZ = 'ukis.bodybuild.wyzwania';
export const START = '2027-01'; // pierwszy miesiąc wyzwań
const NAZWY = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'];

export const nazwaMiesiaca = (miesiac) => `${NAZWY[Number(miesiac.slice(5)) - 1]} ${miesiac.slice(0, 4)}`;

// Rysunek medalu miesiąca: maszyna, srebrna albo złota ramka i nazwa miesiąca na tabliczce.
export const medalMiesiaca = (miesiac, w) => ({ plik: w.maszyna, ramka: w.stopien === 'srebro' ? 'srebro' : 'zloto', tabliczka: NAZWY[Number(miesiac.slice(5)) - 1] });

const poprawny = (w) => Number.isInteger(w?.treningi) && Number.isInteger(w?.minuty) && Object.hasOwn(MASZYNY, w?.maszyna)
    && (w.zaliczone === undefined || Array.isArray(w.zaliczone));

export function czytajWyzwania() {
    try {
        const dane = JSON.parse(localStorage.getItem(KLUCZ) || '{}');
        return Object.fromEntries(Object.entries(dane || {}).filter(([m, w]) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m) && poprawny(w)));
    } catch {
        return {};
    }
}

function zapisz(stan) {
    try {
        localStorage.setItem(KLUCZ, JSON.stringify(stan));
    } catch (e) {
        console.warn('Wyzwania: nie udało się zapisać', e);
    }
}

// Wpis miesiąca; cele liczymy raz, żeby nie uciekały w trakcie miesiąca. Przed startem to tylko zapowiedź, bez zapisu.
// Z pustej historii cel jest wstępny: po wczytaniu kopii na nowym telefonie liczymy go jeszcze raz.
export function biezacyMiesiac(trainings, dzis) {
    const stan = czytajWyzwania();
    const teraz = miesiacDaty(dzis);
    const miesiac = teraz < START ? START : teraz;
    if (!stan[miesiac] || stan[miesiac].wstepny) {
        stan[miesiac] = {
            maszyna: maszynaMiesiaca(Number(miesiac.slice(5))), zaliczone: [], stopien: null, data: null,
            ...stan[miesiac], ...celeMiesiaca(trainings, miesiac), wstepny: !trainings.some(maWynik),
        };
        if (teraz >= START) zapisz(stan);
    }
    return { miesiac, zapowiedz: teraz < START, ...stan[miesiac] };
}

// Postęp do pokazania: zaliczone wyzwanie jest pełne, nawet gdy trening zniknął z historii.
export function postepWpisu(trainings, miesiac, wpis, dzis) {
    const p = postepMiesiaca(trainings, miesiac, wpis, dzis);
    for (const w of wpis.zaliczone || []) if (p[w]) p[w].ile = p[w].cel;
    return p;
}

// Nowo zdobyte medale: bieżący miesiąc i wszystkie wcześniejsze zapisane, bo ostatni trening bywa dopisany po końcu
// miesiąca albo aplikacja była długo zamknięta.
export function sprawdzWyzwania(trainings, dzis) {
    const { miesiac, zapowiedz } = biezacyMiesiac(trainings, dzis);
    if (zapowiedz) return [];
    const stan = czytajWyzwania();
    const nowe = [];
    for (const m of Object.keys(stan).filter((x) => x <= miesiac).sort()) {
        const w = stan[m];
        if (w.stopien === 'zloto') continue;
        const p = postepWpisu(trainings, m, w, dzis);
        w.zaliczone = ['treningi', 'maszyna'].filter((k) => p[k].ile >= p[k].cel);
        const stopien = [null, 'srebro', 'zloto'][w.zaliczone.length];
        if (stopien && stopien !== w.stopien) {
            Object.assign(w, { stopien, data: dzis });
            nowe.push({ miesiac: m, stopien, maszyna: w.maszyna });
        }
    }
    zapisz(stan);
    return nowe;
}

// Maszynę można zmienić, dopóki jej wyzwanie nie jest zaliczone.
export function zmienMaszyne(miesiac, id) {
    const stan = czytajWyzwania();
    if (!stan[miesiac] || !Object.hasOwn(MASZYNY, id) || stan[miesiac].zaliczone?.includes('maszyna')) return false;
    stan[miesiac].maszyna = id;
    zapisz(stan);
    return true;
}
