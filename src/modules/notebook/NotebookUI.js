// wyglad: zar
// Zeszyt w dolnym menu („mój dziennik”): kartka z notebook/kartka.js w zakładce #notebook-dashboard,
// zapis do bazy aplikacji (DatabaseManager). Ta sama kartka służy Zeszytowi klienta w Strefie trenera (inne źródło).
import { DatabaseManager } from '../db/DatabaseManager.js';
import { utworzKartke } from './kartka.js';
import { fromExercisesJson, toExercisesJson, setCardio } from './notebookModel.js';

const TAB = 'notebook-dashboard';

// Źródło „mój dziennik”: treningi Zeszytu w bazie aplikacji, z kopią niezapisanych kartek na czas przeładowania.
export const zrodloDziennik = {
    wczytaj: (date) => DatabaseManager.getNotebookTraining(date),
    zapisz: (training) => DatabaseManager.saveNotebookTraining(training),
    usun: (id) => DatabaseManager.deleteTraining(id),
    historia: () => DatabaseManager.getTrainings(),
    kopia: true,
    miejsce: 'zeszyt',
    zapiszCzas: async ({ strona, cwiczenie, sek }) => {
        const training = await DatabaseManager.getNotebookTraining(strona);
        const page = fromExercisesJson(training ? training.exercises : []);
        const ex = page.exercises.find((e) => String(e.id) === cwiczenie);
        if (!ex) return;
        await DatabaseManager.saveNotebookTraining({ id: training.id, date: strona, exercises: toExercisesJson(setCardio(page, ex.id, { sec: sek })) });
    },
};

let kartka = null;
let zdarzenia = null;

export const NotebookUI = {
    init: () => {
        const el = document.getElementById(TAB);
        if (!el) return;
        // Ponowne init (testy): poprzednia kartka odpina nasłuchy i zabiera swoją zasłonę z <body>.
        if (zdarzenia) zdarzenia.abort();
        if (kartka) kartka.zniszcz();
        zdarzenia = new AbortController();
        kartka = utworzKartke(el, zrodloDziennik, { sygnal: zdarzenia.signal });
        kartka.odbierzCzasy();
        let bylZeszyt = false;
        document.addEventListener('tabChanged', (e) => {
            kartka.zamknijUstawienia();
            const zeszyt = !!e.detail && e.detail.tab === TAB;
            if (zeszyt) kartka.wejdz();
            else if (bylZeszyt) kartka.flush().then(() => window.AchievementsSystem?.sprawdzHistorie());
            bylZeszyt = zeszyt;
        }, { signal: zdarzenia.signal });
    },

    openDay: async (date) => {
        if (!kartka) return;
        kartka.otworzDzien(date);
        if (window.switchTab) window.switchTab(TAB);
        else kartka.wejdz();
        await kartka.czekaj();
    },

    // Asystent Mapowania (Serwis): nowe nazwy ćwiczeń w bazie i na kartce w pamięci. Zwraca liczbę zmienionych treningów.
    zmienNazwy: (mapa) => {
        const zapis = () => DatabaseManager.renameExercises(mapa);
        return kartka ? kartka.zmienNazwy(mapa, zapis) : zapis();
    },

    flush: () => (kartka ? kartka.flush() : Promise.resolve()),
};
