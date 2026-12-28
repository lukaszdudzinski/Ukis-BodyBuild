// wyglad: zar
import { ensureAiConsent, AI_DOPISEK } from '../ai/aiConsent.js';
import { notkaAiHtml, AI_DANE_DIETA, AI_GRAMATURA } from '../ai/aiBezplatne.js';
import { aiDostepne, wymagajAi, AI_WYLACZONE_DIETA } from '../ai/aiWylaczone.js';
import { DatabaseManager } from '../db/DatabaseManager.js';
import { DietAIEngine } from '../diet/DietAIEngine.js';
import { MediaManager } from '../db/MediaManager.js';
import { ikona } from '../wyglad/ikony.js';
import { computeKcalTarget, isAdvancedExperience, normalizeDietGoal, readBodyProfile, ageFromBirthYear, saveBirthYear, profileHint, latestHeightCm, BIRTH_YEAR_ERROR, NO_DATA_HINT, resolveKcalGoal, loadKcalGoal, saveKcalGoal, useComputedKcalGoal, parseKcalInput, isPlausibleKcal, reportKcalIncident, setKcalSourceIcon, KCAL_MIN, KCAL_MAX } from '../diet/kcalGoal.js';
import { computeMacroTargets, computeRemaining, GOAL_WHY, MACRO_MESSAGES } from '../diet/macroTargets.js';
import { localDateStr, shiftDate } from '../notebook/notebookModel.js'; // „dziś” = data lokalna telefonu, nie UTC

// Dane użytkownika w innerHTML zawsze przez esc() (także w atrybutach w cudzysłowie).
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const liczba = (v) => Number(v) || 0;

// Arkusz dolny z-sheet (role="dialog", aria-modal): fokus zostaje w środku (Tab krąży), Escape i stuknięcie w zasłonę
// zamykają przez `zamknij`, a fokus wraca tam, skąd arkusz otwarto (w Safari kliknięty przycisk nie dostaje fokusu,
// więc `wroc` podaje element zastępczy).
const FOKUS = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const podepnijArkusz = (zaslona, zamknij, { zasloneZamyka = true } = {}) => {
    // Klawisze na całym dokumencie, nie tylko w arkuszu: Safari nie daje fokusu klikniętemu przyciskowi, więc po stuknięciu
    // fokus ląduje na <body>, a Escape i Tab muszą dalej należeć do otwartego arkusza (najwyżej leżącego).
    const klawisz = (e) => {
        if (!zaslona.isConnected) { document.removeEventListener('keydown', klawisz); return; }
        if (zaslona.style.display === 'none') return;
        const otwarte = [...document.querySelectorAll('.diet-okno-scrim')].filter((z) => z.style.display !== 'none');
        if (otwarte[otwarte.length - 1] !== zaslona) return;
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            zamknij();
            return;
        }
        if (e.key !== 'Tab') return;
        const el = [...zaslona.querySelectorAll(FOKUS)].filter((x) => x.getClientRects().length);
        if (!el.length) return;
        e.preventDefault();
        const i = el.indexOf(document.activeElement);
        el[i < 0 ? (e.shiftKey ? el.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + el.length) % el.length].focus();
    };
    document.addEventListener('keydown', klawisz);
    if (zasloneZamyka) zaslona.addEventListener('click', (e) => { if (e.target === zaslona) zamknij(); });
};
// Oddaje fokus elementowi, który otwierał arkusz (o ile jeszcze jest na stronie), albo zastępczemu.
const oddajFokus = (el, zapas) => {
    const cel = el && el.isConnected && el !== document.body ? el : (typeof zapas === 'function' ? zapas() : zapas);
    if (cel && cel.focus) cel.focus();
};
// Szerokość/wysokość w procentach z jednym miejscem po przecinku, najwyżej 100 %.
const procent = (czesc, calosc) => `${calosc > 0 ? Math.min(100, Math.round((czesc / calosc) * 1000) / 10) : 0}%`;

// AI ogląda do 3 zdjęć posiłku. Przy posiłku zapisuje się jedno, więc bez AI można dodać jedno.
const maxZdjec = () => (aiDostepne() ? 3 : 1);

// Pola ręcznego posiłku: liczba nieujemna (przecinek albo kropka), puste = 0, błędna = null. Zapis w pełnych jednostkach.
const POLA_POSILKU = [
    { id: 'kcal', nazwa: 'Kalorie', max: 10000 },
    { id: 'bialko', nazwa: 'Białko', max: 1000 },
    { id: 'wegle', nazwa: 'Węgle', max: 1000 },
    { id: 'tluszcze', nazwa: 'Tłuszcze', max: 1000 }
];
const liczbaPosilku = (tekst, max) => {
    const t = String(tekst || '').trim().replace(',', '.');
    if (!t) return 0;
    if (!/^\d+(\.\d+)?$/.test(t)) return null;
    const n = Math.round(Number(t));
    return n <= max ? n : null;
};

export const DietUI = {
    attachedImages: [],

    init: async () => {
        const dashboard = document.getElementById('diet-dashboard');
        if (!dashboard) return;

        // Inicjalizacja struktury UI (okno ustawień z poprzedniego renderu siedzi w <body>, patrz bindEvents)
        document.getElementById('diet-tdee-modal')?.remove();
        // Ponowne rysowanie (zmiana kodu AI w Profilu) nie gubi opisu ani nie chowa dołączonych zdjęć.
        const opis = document.getElementById('diet-context-input')?.value || '';
        DietUI.renderUI(dashboard);
        const pole = document.getElementById('diet-context-input');
        if (pole) pole.value = opis;
        DietUI.renderImagePreviews();

        // Podpięcie zdarzeń przed wczytaniem danych: okno celu kcal (także z Profilu, DietUI.otworzCelKcal)
        // działa od razu, nawet gdy baza jeszcze się otwiera.
        DietUI.bindEvents();

        // Załadowanie dzisiejszych danych i wyliczenie TDEE
        await DietUI.loadTodayData();
    },

    // Treść ekranu (spec 8.3, plansza Dieta) wpada do #diet-content; nagłówek z „Ustawieniami zapotrzebowania”
    // (#diet-config-btn) stoi w index.html. Okno celu kcal (#diet-tdee-modal) bindEvents przenosi do <body>.
    renderUI: (container) => {
        const tresc = container.querySelector('#diet-content') || container;
        // Wiersz makro: zjedzone gramy i cel (#diet-…-cel, wypełnia renderMakro). Każde makro ma pasek do
        // punktu celu, tłuszcz też linijkę „min. X g”.
        const makro = (klucz, nazwa, dodatek = '') => `
                    <div class="diet-makro" id="diet-makro-${klucz}">
                        <div class="diet-makro-opis"><span class="diet-makro-nazwa">${nazwa}</span><span class="diet-makro-wartosc z-mut"><span id="diet-${klucz}-display">0</span><span id="diet-${klucz}-cel"> g</span></span></div>
                        <div id="diet-${klucz}-pasek" class="z-chart-progress diet-makro-pasek" role="img" hidden><div class="z-chart-fill"></div></div>${dodatek}
                        <div id="diet-${klucz}-zostalo" class="z-mut diet-zostalo" hidden></div>
                    </div>`;
        const minTluszczu = '<div id="diet-fat-min" class="z-mut diet-makro-min" hidden></div>';
        tresc.innerHTML = `
            <div class="diet">
            <!-- Podsumowanie: kcal zjedzone z celu i makro (zjedzone / cel zależny od celu diety) -->
            <section class="z-card diet-summary-card" aria-label="Podsumowanie dnia">
                <div class="diet-summary">
                    <div class="z-chart z-chart-donut" id="diet-kcal-ring" role="img" aria-label="Zjedzono 0 z 0 kcal" style="--z-val: 0%">
                        <div class="z-chart-donut-in" aria-hidden="true">
                            <div class="z-big diet-kcal-zjedzone" id="diet-kcal-consumed">0</div>
                            <div class="z-mut diet-kcal-cel">z <span id="diet-tdee-display">---</span> kcal <span id="diet-kcal-source" class="diet-kcal-zrodlo"></span></div>
                            <div id="diet-kcal-zostalo" class="z-mut diet-zostalo" hidden></div>
                        </div>
                    </div>
                    <div class="diet-makra">${makro('protein', 'Białko')}${makro('carbs', 'Węgle')}${makro('fat', 'Tłuszcze', minTluszczu)}
                    </div>
                </div>
                <div id="diet-przekroczony" class="diet-przekroczony" hidden>${ikona('alert-triangle', 18)}<span></span></div>
                <p id="diet-makro-dlaczego" class="z-mut diet-makro-linia" hidden><span class="diet-makro-pytanie">Dlaczego tyle?</span> <span id="diet-makro-dlaczego-tekst"></span></p>
                <p id="diet-makro-uwaga" class="diet-makro-linia diet-makro-uwaga" hidden></p>
                <p id="diet-makro-podpowiedz" class="z-mut diet-makro-linia" hidden></p>
                <p id="diet-kcal-hint" class="z-mut diet-kcal-hint" hidden></p>
            </section>

            <!-- Co dzisiaj jadłeś? Opis, zdjęcia (do 3) i analiza AI -->
            <section class="z-card diet-dodaj">
                <label class="diet-dodaj-tytul" for="diet-context-input">Co dzisiaj jadłeś?</label>
                <textarea id="diet-context-input" class="z-in" rows="2" placeholder="Napisz lub podyktuj…"${aiDostepne() ? ' aria-describedby="diet-gramatura"' : ''}></textarea>
                ${aiDostepne() ? `<p id="diet-gramatura" class="z-mut diet-gramatura">${AI_GRAMATURA}</p>` : ''}
                <div id="diet-image-preview-container" class="diet-zdjecia" hidden></div>
                <input type="file" id="diet-camera-input" accept="image/*" multiple hidden>
                <div class="diet-dodaj-akcje">
                    <button type="button" id="diet-attach-btn" class="z-ghost">${ikona('camera', 18)}Zdjęcie</button>
                    <button type="button" id="diet-analyze-btn" class="${aiDostepne() ? 'z-btn' : 'z-ghost'}">${ikona('sparkles', 18)}Analizuj z AI</button>
                </div>
                <button type="button" id="diet-manual-btn" class="${aiDostepne() ? 'z-ghost' : 'z-btn'} diet-dodaj-recznie">${ikona('plus', 18)}Dodaj posiłek</button>
                <div id="diet-loading" class="diet-loading z-sub" role="status" hidden>
                    <span class="diet-spinner" aria-hidden="true"></span>
                    <span id="diet-loading-text">Edward analizuje...</span>
                </div>
                ${aiDostepne() ? `${notkaAiHtml('diet-notka-dane', AI_DANE_DIETA)}
                ${notkaAiHtml('diet-notka')}` : ''}
            </section>

            <!-- Dzisiejsze posiłki -->
            <h3 class="diet-sec">Dzisiejsze posiłki</h3>
            <div id="diet-logs-list" class="diet-lista"></div>

            <!-- Historia 30 dni: mini-słupki, dziś akcentem -->
            <section class="z-card diet-historia">
                <div class="diet-historia-gora"><h3 class="diet-historia-tytul">Historia 30 dni</h3><span class="z-mut diet-historia-sr"></span></div>
                <div id="diet-history-chart" class="z-chart z-chart-mini" role="group" aria-label="Historia 30 dni"></div>
                <div class="z-mut diet-historia-daty" aria-hidden="true"></div>
                <div class="z-chart-legend diet-historia-legenda" aria-hidden="true"></div>
            </section>
            </div>

            <!-- Okno celu kcal (arkusz z-sheet; bindEvents przenosi je do <body>) -->
            <div id="diet-tdee-modal" class="z-sheet-scrim diet-okno-scrim" style="display: none;">
                <div class="z-sheet diet-okno" role="dialog" aria-modal="true" aria-labelledby="diet-tdee-tytul">
                    <div class="z-sheet-grip" aria-hidden="true"></div>
                    <div class="z-sheet-head">
                        <h3 id="diet-tdee-tytul" class="z-hd diet-okno-tytul">Cel kaloryczny</h3>
                        <button type="button" id="diet-tdee-close" class="z-ic z-card" aria-label="Zamknij">${ikona('x', 20)}</button>
                    </div>

                    <div class="diet-okno-pole">
                        <label class="z-lab" for="diet-tdee-activity">Aktywność i treningi</label>
                        <select id="diet-tdee-activity" class="z-in">
                            <option value="1.2">Praca siedząca (brak treningów)</option>
                            <option value="1.375">Niska (1-2 treningi)</option>
                            <option value="1.55" selected>Umiarkowana (3-4 treningi)</option>
                            <option value="1.725">Wysoka (5-6 treningów)</option>
                            <option value="1.9">Bardzo wysoka (praca fiz. + treningi)</option>
                        </select>
                    </div>

                    <div class="diet-okno-pole">
                        <label class="z-lab" for="diet-tdee-goal">Obecny cel</label>
                        <select id="diet-tdee-goal" class="z-in">
                            <option value="cut">Redukcja (−20%)</option>
                            <option value="maintenance" selected>Utrzymanie wagi</option>
                            <option value="bulk">Budowa masy (+10%)</option>
                        </select>
                    </div>

                    <div class="diet-okno-pole">
                        <label class="z-lab" for="diet-kcal-birth-year">Rok urodzenia</label>
                        <input type="text" inputmode="numeric" maxlength="4" id="diet-kcal-birth-year" class="z-in" autocomplete="bday-year" placeholder="np. 1990" aria-describedby="diet-kcal-birth-error">
                        <div id="diet-kcal-birth-error" class="diet-okno-blad" role="alert" style="display: none;"></div>
                    </div>

                    <div class="diet-okno-pole">
                        <label class="z-lab diet-okno-etykieta-ikona" for="diet-kcal-manual">Cel kaloryczny (kcal) <span id="diet-kcal-source-modal" class="diet-okno-zrodlo"></span></label>
                        <input type="text" inputmode="numeric" id="diet-kcal-manual" class="z-in" autocomplete="off" aria-describedby="diet-kcal-manual-error">
                        <div id="diet-kcal-manual-error" class="diet-okno-blad" role="alert" style="display: none;"></div>
                        <div class="diet-okno-wyliczony">
                            <span id="diet-kcal-suggested" class="z-mut"></span>
                            <button type="button" id="diet-kcal-restore" class="z-ghost" style="display: none;">Przywróć wyliczony</button>
                        </div>
                        <div id="diet-kcal-profile-hint" class="z-mut diet-okno-podpowiedz" style="display: none;"></div>
                    </div>

                    <p class="z-mut diet-okno-opis">
                        Zapotrzebowanie wyliczane jest ze wzoru Mifflin-St Jeor na podstawie Twojej najnowszej wagi w sekcji Pomiary. Możesz wpisać własny cel; wtedy zmiana wagi czy aktywności go nie nadpisze.
                    </p>

                    <button type="button" id="diet-tdee-save" class="z-btn diet-okno-zapisz">Zapisz ustawienia</button>
                </div>
            </div>
        `;
    },

    bindEvents: () => {
        const cameraInput = document.getElementById('diet-camera-input');
        if (cameraInput) {
            cameraInput.addEventListener('change', DietUI.handleImageAttach);
        }
        // „Zdjęcie” to przycisk (osiągalny z klawiatury), a nie <label>: otwiera ukryte pole wyboru pliku.
        const attachBtn = document.getElementById('diet-attach-btn');
        if (attachBtn && cameraInput) {
            attachBtn.addEventListener('click', () => cameraInput.click());
        }

        const removeImgBtn = document.getElementById('diet-remove-image-btn');
        if (removeImgBtn) {
            removeImgBtn.addEventListener('click', DietUI.removeAttachedImage);
        }

        const analyzeBtn = document.getElementById('diet-analyze-btn');
        if (analyzeBtn) {
            analyzeBtn.addEventListener('click', DietUI.handleAnalyze);
        }

        document.getElementById('diet-manual-btn')?.addEventListener('click', DietUI.otworzRecznyPosilek);

        const configBtn = document.getElementById('diet-config-btn');
        const modal = document.getElementById('diet-tdee-modal');
        // Okno ustawień przenosimy do <body>: w zakładce (osobny kontekst warstw) jego z-index nie przykryłby
        // menu dolnego ani przycisku „Start” (z-index 2000) na telefonie.
        if (modal && modal.parentElement !== document.body) document.body.appendChild(modal);
        // Zamknięcie (przycisk, Escape, zasłona, zapis) oddaje fokus temu, co okno otworzyło: przyciskowi ustawień
        // w nagłówku albo wierszowi „Cel kaloryczny” w Profilu (DietUI.otworzCelKcal), który dostaje też powiadomienie.
        let otwarteZ = null;
        const zamknijTdee = () => {
            if (!modal) return;
            modal.style.display = 'none';
            const z = otwarteZ;
            otwarteZ = null;
            oddajFokus(z ? z.el : configBtn, null);
            if (z && typeof z.poZamknieciu === 'function') z.poZamknieciu();
        };
        if (modal) podepnijArkusz(modal, zamknijTdee);
        const closeBtn = document.getElementById('diet-tdee-close');
        const saveBtn = document.getElementById('diet-tdee-save');

        if (configBtn && modal) {
            // Przycisk stoi w nagłówku w index.html (nie jest renderowany na nowo), więc onclick zamiast
            // addEventListener: ponowne DietUI.init() nie podwoi obsługi.
            configBtn.onclick = () => otworzTdee(null);
        }
        // Okno celu kcal z innego ekranu (Profil → „Cel kaloryczny”): to samo okno i ten sam zapis.
        DietUI.otworzCelKcal = (el, poZamknieciu) => otworzTdee({ el, poZamknieciu });

        async function otworzTdee(z) {
            if (!modal) return;
            otwarteZ = z;
            // Załaduj zapisane ustawienia
            // Etykieta z wywiadu AI (np. „… (Hipertrofia)”) wybiera odpowiadającą opcję; zapis zmienia dopiero „Zapisz”.
            const savedGoal = normalizeDietGoal(localStorage.getItem('dietGoal'));
            const savedActivity = localStorage.getItem('dietActivity') || '1.55';

            document.getElementById('diet-tdee-goal').value = savedGoal;
            document.getElementById('diet-tdee-activity').value = savedActivity;

            modal.style.display = 'flex';
            (document.getElementById('diet-tdee-close') || modal).focus();
            await DietUI.fillKcalGoalForm();
        }

        if (closeBtn && modal) {
            closeBtn.addEventListener('click', zamknijTdee);
        }

        // Zmiana aktywności lub celu w oknie: nowe wyliczenie obok (ręczny cel zostaje bez zmian).
        ['diet-tdee-goal', 'diet-tdee-activity'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('change', () => DietUI.refreshKcalSuggestion());
        });

        const manualInput = document.getElementById('diet-kcal-manual');
        if (manualInput) {
            manualInput.addEventListener('input', () => {
                DietUI.kcalForm.source = manualInput.value.trim() ? 'manual' : 'auto';
                DietUI.kcalForm.edited = true;
                DietUI.showKcalError('');
                DietUI.renderKcalFormState();
            });
        }

        const birthInput = document.getElementById('diet-kcal-birth-year');
        if (birthInput) {
            birthInput.addEventListener('input', () => {
                DietUI.showBirthError('');
                const v = birthInput.value.trim();
                if (!v || /^\d{4}$/.test(v)) DietUI.refreshKcalSuggestion();
            });
        }

        const restoreBtn = document.getElementById('diet-kcal-restore');
        if (restoreBtn) {
            // Tylko w oknie: nic nie zapisuje się przed „Zapisz” (aktywność, rok urodzenia ani cel).
            restoreBtn.addEventListener('click', async () => {
                const { birthYear } = DietUI.readTdeeForm();
                if (birthYear && ageFromBirthYear(birthYear) === null) {
                    DietUI.showBirthError(BIRTH_YEAR_ERROR);
                    return;
                }
                await DietUI.refreshKcalSuggestion();
                if (DietUI.kcalForm.suggested === null) return;
                DietUI.kcalForm.source = 'auto';
                DietUI.kcalForm.edited = false;
                if (manualInput) manualInput.value = DietUI.kcalForm.suggested;
                DietUI.showKcalError('');
                DietUI.renderKcalFormState();
            });
        }

        if (saveBtn && modal) {
            saveBtn.addEventListener('click', async () => {
                const { goal, activity, birthYear } = DietUI.readTdeeForm();

                if (birthYear && ageFromBirthYear(birthYear) === null) {
                    DietUI.showBirthError(BIRTH_YEAR_ERROR);
                    return;
                }

                let manualKcal = null;
                if (DietUI.kcalForm.source === 'manual') {
                    const n = parseKcalInput(manualInput ? manualInput.value : '');
                    if (n === null || !isPlausibleKcal(n)) {
                        DietUI.showKcalError(n === null
                            ? `Wpisz liczbę od ${KCAL_MIN} do ${KCAL_MAX} kcal.`
                            : `${n} kcal to nierealny cel. Wpisz liczbę od ${KCAL_MIN} do ${KCAL_MAX} kcal.`);
                        return;
                    }
                    manualKcal = n;
                }

                localStorage.setItem('dietGoal', goal);
                localStorage.setItem('dietActivity', activity);
                if (birthYear !== undefined) saveBirthYear(birthYear);
                if (manualKcal !== null) saveKcalGoal(manualKcal, 'manual');
                else useComputedKcalGoal(await DietUI.calculateTDEE({ goal, activity, birthYear }));

                zamknijTdee();
                await DietUI.loadTodayData();
            });
        }
    },

    // Stan pola celu w oknie ustawień: źródło (auto/manual) i aktualne wyliczenie.
    kcalForm: { source: 'auto', suggested: null, pending: false, edited: false },

    readTdeeForm: () => {
        const birth = document.getElementById('diet-kcal-birth-year');
        return {
            goal: document.getElementById('diet-tdee-goal')?.value || 'maintenance',
            activity: document.getElementById('diet-tdee-activity')?.value || '1.55',
            birthYear: birth ? birth.value.trim() : undefined
        };
    },

    // Najpierw od razu zapisany cel (pole gotowe do wpisywania), potem wyliczenie z bazy.
    fillKcalGoalForm: async () => {
        const input = document.getElementById('diet-kcal-manual');
        const { goal } = loadKcalGoal();
        const source = goal && goal.source === 'manual' ? 'manual' : 'auto';
        DietUI.kcalForm = { source, suggested: null, pending: true, edited: false, noData: false };
        if (input) input.value = goal ? goal.kcal : '';
        const birth = document.getElementById('diet-kcal-birth-year');
        if (birth) birth.value = readBodyProfile().birthYear ?? '';
        DietUI.showKcalError('');
        DietUI.showBirthError('');
        DietUI.renderKcalFormState();
        await DietUI.refreshKcalSuggestion();
    },

    refreshKcalSuggestion: async () => {
        const { measurements, target } = await DietUI.wyliczCel(DietUI.readTdeeForm());
        const computed = target ? target.kcal : null;
        DietUI.kcalForm.suggested = isPlausibleKcal(computed) ? computed : null;
        DietUI.kcalForm.noData = computed === null;
        DietUI.kcalForm.height = latestHeightCm(measurements); // null → podpowiedź o wzroście (wzór bierze 175 cm)
        DietUI.kcalForm.pending = false;
        const input = document.getElementById('diet-kcal-manual');
        // Wpis użytkownika ma pierwszeństwo: wyliczenie trafia do pola tylko przy celu automatycznym.
        if (input && DietUI.kcalForm.source === 'auto' && !DietUI.kcalForm.edited && DietUI.kcalForm.suggested !== null) {
            input.value = DietUI.kcalForm.suggested;
        }
        DietUI.renderKcalFormState();
    },

    renderKcalFormState: () => {
        const { source, suggested, pending, noData } = DietUI.kcalForm;
        // Bez pomiarów nie ma celu „wyliczonego automatycznie”, więc nie ma też ikony AI.
        setKcalSourceIcon(document.getElementById('diet-kcal-source-modal'), source === 'auto' && (noData || pending) ? null : source);
        const hint = document.getElementById('diet-kcal-suggested');
        if (hint) {
            hint.textContent = pending ? '' : suggested !== null
                ? `Wyliczony: ${suggested} kcal`
                : noData ? NO_DATA_HINT : 'Wyliczenie wygląda na błędne. Sprawdź wagę i wzrost w Pomiarach.';
        }
        const restore = document.getElementById('diet-kcal-restore');
        if (restore) restore.style.display = source === 'manual' && suggested !== null ? 'inline-flex' : 'none';
        const profileBox = document.getElementById('diet-kcal-profile-hint');
        if (profileBox) {
            const birth = document.getElementById('diet-kcal-birth-year');
            const height = DietUI.kcalForm.noData ? undefined : DietUI.kcalForm.height;
            const text = pending ? '' : profileHint({ sex: readBodyProfile().sex, age: ageFromBirthYear(birth ? birth.value : null), height });
            profileBox.textContent = text;
            profileBox.style.display = text ? 'block' : 'none';
        }
    },

    showBirthError: (text) => {
        const box = document.getElementById('diet-kcal-birth-error');
        if (!box) return;
        box.textContent = text;
        box.style.display = text ? 'block' : 'none';
        const input = document.getElementById('diet-kcal-birth-year');
        if (input) {
            if (text) input.setAttribute('aria-invalid', 'true');
            else input.removeAttribute('aria-invalid');
        }
    },

    showKcalError: (text) => {
        const box = document.getElementById('diet-kcal-manual-error');
        if (!box) return;
        box.textContent = text;
        box.style.display = text ? 'block' : 'none';
        const input = document.getElementById('diet-kcal-manual');
        if (input) {
            if (text) input.setAttribute('aria-invalid', 'true');
            else input.removeAttribute('aria-invalid');
        }
    },

    // Wyliczenie z pomiarów (Mifflin-St Jeor × aktywność, cel w procentach TDEE) z płcią, wiekiem i stażem użytkownika.
    // `settings` z okna ustawień; domyślnie zapisane ustawienia. Błędne pomiary (np. wzrost w milimetrach) poprawia
    // lub pomija computeKcalTarget. Zwraca pomiary, opcje i wynik ({ bmr, tdee, kcal, floor } albo null bez wagi).
    wyliczCel: async (settings = {}) => {
        const measurements = await DatabaseManager.getMeasurements();
        const profile = readBodyProfile();
        const opts = {
            activity: parseFloat(settings.activity ?? (localStorage.getItem('dietActivity') || '1.55')),
            goal: normalizeDietGoal(settings.goal ?? localStorage.getItem('dietGoal')),
            sex: profile.sex,
            age: settings.birthYear !== undefined ? ageFromBirthYear(settings.birthYear) : profile.age,
            advanced: isAdvancedExperience(localStorage.getItem('trainingExperience'))
        };
        return { measurements, opts, target: computeKcalTarget(measurements, opts) };
    },

    calculateTDEE: async (settings = {}) => {
        const { target } = await DietUI.wyliczCel(settings);
        return target ? target.kcal : null; // null, gdy brak pomiaru z wagą (cel domyślny wybiera resolveKcalGoal)
    },

    loadTodayData: async () => {
        const today = localDateStr();
        const logs = await DatabaseManager.getDietLogs(today);
        
        let totalKcal = 0;
        let totalP = 0;
        let totalC = 0;
        let totalF = 0;

        const listContainer = document.getElementById('diet-logs-list');
        if (listContainer) {
            listContainer.innerHTML = '';
            
            if (logs.length === 0) {
                listContainer.innerHTML = '<p class="z-mut diet-pusto">Jeszcze nic nie zjadłeś.</p>';
            } else {
                logs.forEach(log => {
                    totalKcal += log.calories || 0;
                    totalP += log.protein || 0;
                    totalC += log.carbs || 0;
                    totalF += log.fat || 0;

                    // Karta posiłku (plansza): nazwa, makro (z-mut), kcal Barlow 18 px; Klonuj i Usuń jako ikony 44 px.
                    const item = document.createElement('div');
                    item.className = 'diet-log-item z-card';
                    item.innerHTML = `
                        ${log.thumbnail ? `<img id="diet-list-thumb-${esc(log.id)}" class="diet-log-foto" alt="">` : ''}
                        <div class="diet-log-tekst">
                            <div class="diet-log-nazwa">${esc(log.food_name)}</div>
                            <div class="diet-log-makro z-mut">B ${liczba(log.protein)} · W ${liczba(log.carbs)} · T ${liczba(log.fat)} g</div>
                        </div>
                        <div class="diet-log-kcal">
                            <div class="z-big">${liczba(log.calories)}</div>
                            <div class="z-mut">kcal</div>
                        </div>
                        <div class="diet-log-akcje">
                            <button type="button" class="z-ic clone-diet-btn" data-log="${esc(JSON.stringify(log))}" aria-label="Klonuj" title="Klonuj">${ikona('copy', 20)}</button>
                            <button type="button" class="z-ic delete-diet-btn" data-id="${esc(log.id)}" aria-label="Usuń" title="Usuń">${ikona('trash', 20)}</button>
                        </div>
                    `;
                    listContainer.appendChild(item);
                    
                    if (log.thumbnail) {
                        MediaManager.getMediaUrl(log.thumbnail).then(url => {
                            if (url) {
                                const img = document.getElementById(`diet-list-thumb-${log.id}`);
                                if (img) img.src = url;
                            }
                        });
                    }
                });


                document.querySelectorAll('.delete-diet-btn').forEach(btn => {
                    btn.addEventListener('click', async (e) => {
                        if (confirm('Usunąć ten posiłek?')) {
                            const id = e.currentTarget.getAttribute('data-id');
                            await DatabaseManager.deleteDietLog(id);
                            DietUI.loadTodayData();
                        }
                    });
                });
                
                document.querySelectorAll('.clone-diet-btn').forEach(btn => {
                    btn.addEventListener('click', async (e) => {
                        const log = JSON.parse(e.currentTarget.getAttribute('data-log'));
                        try {
                            await DatabaseManager.addDietLog({
                                date: today,
                                meal_type: log.meal_type || 'Inny',
                                food_name: log.food_name || 'Nieznany posiłek',
                                calories: log.calories || 0,
                                protein: log.protein || 0,
                                carbs: log.carbs || 0,
                                fat: log.fat || 0,
                                thumbnail: log.thumbnail || null
                            });
                            DietUI.loadTodayData();
                        } catch(e) {
                            alert("Wystąpił błąd podczas zapisu posiłku. Prawdopodobnie brak miejsca (Disk I/O). Odśwież aplikację.");
                            console.error(e);
                        }
                    });
                });
            }
        }

        // Cel: ręczny albo wyliczony; błędne wartości odrzuca strażnik (wpis w logu + komunikat, raz na zdarzenie).
        const { measurements, opts, target } = await DietUI.wyliczCel();
        const goal = resolveKcalGoal(target ? target.kcal : null);
        goal.incidents.forEach(reportKcalIncident);
        const tdee = goal.kcal;
        const noComputed = goal.source === 'auto' && goal.noData;
        setKcalSourceIcon(document.getElementById('diet-kcal-source'), noComputed ? null : goal.source, 12);
        // Podpowiedź: brak pomiarów albo przybliżona płeć lub wiek (przy ręcznym celu zbędna).
        const kcalHint = document.getElementById('diet-kcal-hint');
        if (kcalHint) {
            const text = goal.source === 'manual' ? '' : noComputed ? NO_DATA_HINT : profileHint({ ...readBodyProfile(), height: latestHeightCm(measurements) });
            kcalHint.textContent = text;
            kcalHint.hidden = !text;
        }
        
        // Aktualizacja interfejsu: wykres kołowy (kcal z celu) i makro: zjedzone gramy oraz cele z celu kcal w użyciu.
        const kcalDisplay = document.getElementById('diet-kcal-consumed');
        if (kcalDisplay) kcalDisplay.textContent = totalKcal;
        
        const tdeeDisplay = document.getElementById('diet-tdee-display');
        if (tdeeDisplay) tdeeDisplay.textContent = tdee;

        const cele = computeMacroTargets(measurements, {
            kcal: tdee, goal: opts.goal, sex: opts.sex, age: opts.age,
            manual: goal.source === 'manual', floor: target ? target.floor : null
        });
        // Bez wagi prośbę o pomiar pokazuje już podpowiedź celu kcal; przy ręcznym celu prosimy o wagę tutaj.
        DietUI.renderMakro(cele, { protein: totalP, carbs: totalC, fat: totalF }, opts.goal, !noComputed);

        const zostalo = computeRemaining(cele, { kcal: totalKcal, protein: totalP, carbs: totalC, fat: totalF }, tdee);
        DietUI.renderZostalo(zostalo);

        const ring = document.getElementById('diet-kcal-ring');
        if (ring) {
            ring.style.setProperty('--z-val', procent(totalKcal, tdee));
            // Źródło celu (ręczny/wyliczony) jest w środku koła pod aria-hidden: dopisujemy je do etykiety koła.
            const zrodloCelu = document.getElementById('diet-kcal-source')?.getAttribute('aria-label');
            const { stan, ile } = zostalo.kcal;
            const reszta = { brakuje: `Zostało ${ile} kcal.`, 'w-celu': 'Cel osiągnięty.', 'za-duzo': `Cel przekroczony o ${ile} kcal.` }[stan];
            ring.setAttribute('aria-label', `Zjedzono ${totalKcal} z ${tdee} kcal. ${reszta}${zrodloCelu ? ` ${zrodloCelu}` : ''}`);
            
            // Render wykresu po załadowaniu dzisiejszych danych
            DietUI.loadHistoryChart(tdee);
        }
    },

    // Wiersze makro na karcie podsumowania. `cele` z computeMacroTargets (null = bez celów, tylko zjedzone gramy).
    // Na dole karty: „Dlaczego tyle?”, najważniejsza uwaga (błąd > ostrzeżenie > informacja) i do dwóch podpowiedzi.
    // Uwaga dla nastolatków zasłonięta przez ostrzeżenie trafia na początek podpowiedzi, żeby nie zniknęła.
    renderMakro: (cele, zjedzone, celDiety, prosOWage) => {
        const ustaw = (id, tekst) => {
            const el = document.getElementById(id);
            if (!el) return null;
            el.textContent = tekst;
            el.hidden = !tekst;
            return el;
        };
        const cel = {
            protein: cele ? ` / ${cele.protein.low}–${cele.protein.high} g` : ' g',
            carbs: cele && cele.carbs !== null ? ` / ok. ${cele.carbs} g` : ' g',
            fat: cele ? ` / ok. ${cele.fat.target} g` : ' g'
        };
        Object.keys(cel).forEach((klucz) => {
            const display = document.getElementById(`diet-${klucz}-display`);
            if (display) display.textContent = zjedzone[klucz];
            const celEl = document.getElementById(`diet-${klucz}-cel`);
            if (celEl) celEl.textContent = cel[klucz];
        });
        ustaw('diet-fat-min', cele ? `min. ${cele.fat.floor} g` : '');

        // Pasek każdego makro do punktu celu. Kolory jak w napisach pod paskami: w celu — sukces, za dużo —
        // błąd. Białko nie ma „za dużo”, więc powyżej widełek pasek zostaje w kolorze sukcesu.
        const wZakresie = !!cele && zjedzone.protein >= cele.protein.low && zjedzone.protein <= cele.protein.high;
        document.getElementById('diet-makro-protein')?.classList.toggle('diet-w-zakresie', wZakresie);
        const stany = computeRemaining(cele, zjedzone, null);
        const opisStanu = { 'w-celu': ', w celu', 'za-duzo': ', za dużo' };
        // Białko do punktu po ewentualnym obcięciu (nie P_mid): to plan, z którego sumują się kalorie (celowo).
        [
            ['protein', 'Białko', cele?.protein.target, wZakresie ? ', w zakresie' : opisStanu[stany.protein?.stan] ?? ''],
            ['carbs', 'Węgle', cele?.carbs, opisStanu[stany.carbs?.stan] ?? ''],
            ['fat', 'Tłuszcze', cele?.fat.target, opisStanu[stany.fat?.stan] ?? '']
        ].forEach(([klucz, nazwa, punkt, opis]) => {
            const pasek = document.getElementById(`diet-${klucz}-pasek`);
            if (!pasek) return;
            const jestCel = Number.isFinite(punkt);
            pasek.hidden = !jestCel;
            pasek.dataset.stan = stany[klucz]?.stan ?? '';
            if (!jestCel) return;
            pasek.querySelector('.z-chart-fill').style.width = procent(zjedzone[klucz], punkt);
            pasek.setAttribute('aria-label', `${nazwa}: ${zjedzone[klucz]} z ${punkt} g${opis}`);
        });

        const dlaczego = document.getElementById('diet-makro-dlaczego');
        if (dlaczego) {
            dlaczego.hidden = !cele;
            ustaw('diet-makro-dlaczego-tekst', cele ? GOAL_WHY[normalizeDietGoal(celDiety)] : '');
        }
        const uwaga = cele && cele.messages[0];
        const uwagaEl = ustaw('diet-makro-uwaga', uwaga ? uwaga.text : '');
        if (uwagaEl) {
            if (uwaga) uwagaEl.dataset.poziom = uwaga.level;
            else delete uwagaEl.dataset.poziom;
        }
        const nastolatek = cele && cele.messages.find((m, i) => i > 0 && m.text === MACRO_MESSAGES.teenCut);
        const podpowiedzi = cele ? [...(nastolatek ? [nastolatek.text] : []), ...cele.hints].slice(0, 2) : [];
        ustaw('diet-makro-podpowiedz', cele ? podpowiedzi.join(' ') : (prosOWage ? MACRO_MESSAGES.noWeight : ''));
    },

    // Stany celu (computeRemaining): linie w kole kcal i pod wierszami makro (bez celu linii nie ma), przy za dużej
    // liczbie kcal także czerwona liczba w kole i pasek na karcie. Bez role="alert": karta odświeża się przy każdym wejściu.
    renderZostalo: (zostalo) => {
        const tekst = {
            kcal: { brakuje: (n) => `zostało ${n}`, 'za-duzo': (n) => `${n} za dużo` },
            protein: { brakuje: (n) => `brakuje ${n} g` },
            carbs: { brakuje: (n) => `brakuje ok. ${n} g`, 'za-duzo': (n) => `${n} g za dużo` },
            fat: { brakuje: (n) => `brakuje ok. ${n} g`, 'za-duzo': (n) => `${n} g za dużo` }
        };
        Object.keys(tekst).forEach((klucz) => {
            const el = document.getElementById(`diet-${klucz}-zostalo`);
            if (!el) return;
            const cel = zostalo[klucz];
            el.hidden = !cel;
            el.textContent = !cel ? '' : cel.stan === 'w-celu' ? 'cel osiągnięty' : tekst[klucz][cel.stan](cel.ile);
            if (cel) el.dataset.stan = cel.stan;
            else delete el.dataset.stan;
        });
        const zaDuzo = zostalo.kcal?.stan === 'za-duzo';
        document.getElementById('diet-kcal-consumed')?.classList.toggle('diet-za-duzo', zaDuzo);
        const pasek = document.getElementById('diet-przekroczony');
        if (pasek) {
            pasek.hidden = !zaDuzo;
            pasek.querySelector('span').textContent = zaDuzo ? `Cel przekroczony o ${zostalo.kcal.ile} kcal` : '';
        }
    },

    renderImagePreviews: () => {
        const previewContainer = document.getElementById('diet-image-preview-container');
        if (!previewContainer) return;
        
        previewContainer.innerHTML = '';
        if (DietUI.attachedImages.length > 0) {
            previewContainer.hidden = false;
            DietUI.attachedImages.forEach((mediaId, index) => {
                const wrapper = document.createElement('div');
                wrapper.className = 'diet-zdjecie';
                
                const img = document.createElement('img');
                img.className = 'diet-zdjecie-img';
                img.alt = '';
                
                window.MediaManager.getMediaUrl(mediaId).then(url => {
                    if (url) img.src = url;
                });
                
                // Cel dotyku 44 px, widoczne kółko 24 px w rogu miniatury.
                const removeBtn = document.createElement('button');
                removeBtn.type = 'button';
                removeBtn.className = 'z-ic diet-zdjecie-usun';
                removeBtn.setAttribute('aria-label', `Usuń zdjęcie ${index + 1}`);
                removeBtn.innerHTML = `<span class="diet-zdjecie-x">${ikona('x', 14)}</span>`;
                removeBtn.onclick = () => DietUI.removeAttachedImage(index);
                
                wrapper.appendChild(img);
                wrapper.appendChild(removeBtn);
                previewContainer.appendChild(wrapper);
            });
            
            const hint = document.createElement('span');
            hint.className = 'z-mut diet-zdjecia-ile';
            hint.textContent = `Zdjęć: ${DietUI.attachedImages.length}/${maxZdjec()}`;
            previewContainer.appendChild(hint);
        } else {
            previewContainer.hidden = true;
        }
    },

    handleImageAttach: async (e) => {
        const files = Array.from(e.target.files);
        if (!files.length) return;
        
        try {
            for (const file of files) {
                if (DietUI.attachedImages.length >= maxZdjec()) {
                    alert(maxZdjec() === 1 ? 'Do posiłku możesz dodać jedno zdjęcie.' : 'Możesz dodać maksymalnie 3 zdjęcia posiłku na raz.');
                    break;
                }
                const base64 = await DietUI.resizeAndToBase64(file);
                const id = await MediaManager.saveMedia(base64);
                DietUI.attachedImages.push(id);
            }
            DietUI.renderImagePreviews();
        } catch (error) {
            alert('Błąd podczas ładowania zdjęcia: ' + error.message);
        }
        
        const cameraInput = document.getElementById('diet-camera-input');
        if (cameraInput) cameraInput.value = '';
    },

    removeAttachedImage: (index) => {
        const id = DietUI.attachedImages[index];
        MediaManager.deleteMedia(id);
        DietUI.attachedImages.splice(index, 1);
        DietUI.renderImagePreviews();
    },

    // Ręczny posiłek (decyzja właściciela 2026-12-22): nazwa z pola opisu, dołączone zdjęcie, kalorie i makro z klawiatury.
    otworzRecznyPosilek: () => {
        document.getElementById('diet-manual-overlay')?.remove();
        const contextInput = document.getElementById('diet-context-input');
        const skad = document.activeElement;
        const modal = document.createElement('div');
        modal.id = 'diet-manual-overlay';
        modal.className = 'z-sheet-scrim diet-okno-scrim';
        const pole = (id, etykieta) => `
                    <div class="diet-okno-pole">
                        <label class="z-lab" for="diet-manual-${id}">${etykieta}</label>
                        <input type="text" inputmode="decimal" maxlength="7" id="diet-manual-${id}" class="z-in" autocomplete="off" placeholder="0" aria-describedby="diet-manual-blad">
                    </div>`;
        modal.innerHTML = `
            <div class="z-sheet diet-okno" role="dialog" aria-modal="true" aria-labelledby="diet-manual-tytul">
                <div class="z-sheet-grip" aria-hidden="true"></div>
                <div class="z-sheet-head">
                    <h3 id="diet-manual-tytul" class="z-hd diet-okno-tytul">Dodaj posiłek</h3>
                </div>
                <div class="diet-okno-fotki"></div>
                <div class="diet-okno-pole">
                    <label class="z-lab" for="diet-manual-nazwa">Nazwa</label>
                    <input type="text" maxlength="200" id="diet-manual-nazwa" class="z-in" autocomplete="off" placeholder="np. owsianka z bananem" aria-describedby="diet-manual-blad">
                </div>
                ${pole('kcal', 'Kalorie (kcal)')}
                <div class="diet-okno-makra">${pole('bialko', 'Białko (g)')}${pole('wegle', 'Węgle (g)')}${pole('tluszcze', 'Tłuszcze (g)')}
                </div>
                <p class="z-mut diet-okno-opis">Jeśli nie wpiszesz kalorii, policzymy je z makroskładników.</p>
                <div id="diet-manual-blad" class="diet-okno-blad diet-manual-blad" role="alert" hidden></div>
                <div class="diet-okno-akcje">
                    <button type="button" id="diet-manual-cancel" class="z-ghost">Anuluj</button>
                    <button type="button" id="diet-manual-save" class="z-btn">Zapisz posiłek</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        const el = (id) => modal.querySelector(`#diet-manual-${id}`);
        el('nazwa').value = contextInput ? contextInput.value.trim().slice(0, 200) : '';

        const [zdjecie = null, ...nadmiar] = DietUI.attachedImages;
        if (zdjecie) {
            const img = document.createElement('img');
            img.className = 'diet-okno-foto';
            img.alt = 'Zdjęcie posiłku';
            modal.querySelector('.diet-okno-fotki').append(img);
            if (nadmiar.length) {
                const info = document.createElement('p');
                info.className = 'z-mut diet-okno-opis';
                info.textContent = 'Przy posiłku zapisze się tylko pierwsze zdjęcie.';
                modal.querySelector('.diet-okno-fotki').after(info);
            }
            MediaManager.getMediaUrl(zdjecie).then((url) => { if (url) img.src = url; });
        }

        const zamknij = () => {
            modal.remove();
            oddajFokus(skad, () => document.getElementById('diet-manual-btn'));
        };
        // Stuknięcie w tło nie kasuje wpisanych liczb: zamyka Anuluj, Escape albo zapis.
        podepnijArkusz(modal, zamknij, { zasloneZamyka: false });
        el('cancel').addEventListener('click', zamknij);
        el(el('nazwa').value ? 'kcal' : 'nazwa').focus();

        const pokazBlad = (tekst, pole) => {
            el('blad').textContent = tekst;
            el('blad').hidden = !tekst;
            modal.querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid'));
            if (pole) {
                pole.setAttribute('aria-invalid', 'true');
                pole.focus();
            }
        };
        el('save').addEventListener('click', async () => {
            const nazwa = el('nazwa').value.trim();
            if (!nazwa && !zdjecie) {
                pokazBlad('Wpisz nazwę posiłku albo dodaj zdjęcie.', el('nazwa'));
                return;
            }
            const w = {};
            for (const p of POLA_POSILKU) {
                w[p.id] = liczbaPosilku(el(p.id).value, p.max);
                if (w[p.id] === null) {
                    pokazBlad(`${p.nazwa}: wpisz liczbę od 0 do ${p.max}.`, el(p.id));
                    return;
                }
            }
            const kcal = el('kcal').value.trim() ? w.kcal : w.bialko * 4 + w.wegle * 4 + w.tluszcze * 9;
            pokazBlad('');
            el('save').disabled = true;
            try {
                await DatabaseManager.addDietLog({
                    date: localDateStr(),
                    meal_type: 'Inny',
                    food_name: nazwa || 'Posiłek',
                    calories: kcal,
                    protein: w.bialko,
                    carbs: w.wegle,
                    fat: w.tluszcze,
                    thumbnail: zdjecie
                });
            } catch (e) {
                console.error(e);
                el('save').disabled = false;
                pokazBlad('Nie udało się zapisać posiłku. Spróbuj ponownie.');
                return;
            }
            nadmiar.forEach((id) => MediaManager.deleteMedia(id)); // przy posiłku zostaje jedno zdjęcie
            if (contextInput) contextInput.value = '';
            DietUI.attachedImages = [];
            DietUI.renderImagePreviews();
            zamknij();
            DietUI.loadTodayData();
        });
    },

    handleAnalyze: async () => {
        if (!wymagajAi(AI_WYLACZONE_DIETA)) return;
        if (window.PremiumUI && !window.PremiumUI.checkPremium()) {
            window.PremiumUI.showPremiumPaywall();
            return;
        }
        
        const contextInput = document.getElementById('diet-context-input');
        const contextText = contextInput ? contextInput.value.trim() : '';
        
        if (!contextText && DietUI.attachedImages.length === 0) {
            alert('Napisz opis posiłku lub załącz zdjęcie!');
            return;
        }

        // Zgoda na AI przed pierwszym wysłaniem opisu albo zdjęcia (aiConsent.js).
        if (!(await ensureAiConsent())) return;

        const loading = document.getElementById('diet-loading');
        const analyzeBtn = document.getElementById('diet-analyze-btn');
        
        if (loading) {
            loading.hidden = false;
            const loadingText = document.getElementById('diet-loading-text');
            if (loadingText) loadingText.innerText = 'Edward analizuje...';
        }
        if (analyzeBtn) analyzeBtn.hidden = true;

        try {
            // Resolve base64 for AI Engine
            const base64Images = await Promise.all(DietUI.attachedImages.map(id => MediaManager.getBase64(id)));
            const result = await DietAIEngine.analyzeImage(base64Images.filter(Boolean), contextText);
            
            const thumbnails = DietUI.attachedImages.length > 0 ? DietUI.attachedImages.slice() : null;
            DietUI.showResultConfirmation(result, thumbnails, contextInput);

        } catch (error) {
            // error.diag (z DietAIEngine): kod HTTP, model, liczba prób, bezpieczny fragment odpowiedzi
            if (window.ukiLogError) window.ukiLogError('DietAI Error', error.diag ? `${error.toString()} | ${error.diag}` : error.toString());
            alert(error.message);
        } finally {
            if (loading) loading.hidden = true;
            if (analyzeBtn) analyzeBtn.hidden = false;
        }
    },

    showResultConfirmation: (result, thumbnails, contextInput) => {
        let currentKcal = parseInt(result.calories) || 0;
        const thumbnailList = Array.isArray(thumbnails) ? thumbnails : (thumbnails ? [thumbnails] : []);
        const primaryThumbnail = thumbnailList.length > 0 ? thumbnailList[0] : null;
        
        // Fokus wraca tam, skąd otwarto okno (po analizie z AI przycisk „Analizuj z AI”).
        const skad = document.activeElement;
        const modal = document.createElement('div');
        modal.id = 'diet-result-modal-overlay';
        modal.className = 'z-sheet-scrim diet-okno-scrim';
        const gramy = (klucz, nazwa, liczbaG) => `
                        <div class="diet-okno-m diet-okno-m-${klucz}"><span class="z-mut diet-okno-m-nazwa">${nazwa}</span><span class="z-big diet-okno-m-gramy">${esc(liczbaG)} g</span></div>`;

        modal.innerHTML = `
            <div class="z-sheet diet-okno" role="dialog" aria-modal="true" aria-labelledby="diet-result-tytul">
                <div class="z-sheet-grip" aria-hidden="true"></div>
                <div class="z-sheet-head">
                    <h3 id="diet-result-tytul" class="z-hd diet-okno-tytul">Potwierdź posiłek</h3>
                </div>
                <div id="diet-result-thumbnail-container" class="diet-okno-fotki"></div>

                <div class="diet-okno-nazwa">${esc(result.food_name || 'Nieznany posiłek')}</div>

                <div class="z-card diet-okno-kcal">
                    <label class="z-lab" for="diet-result-kcal-display">Kalorie</label>
                    <div class="diet-okno-krok">
                        <button type="button" id="btn-minus-kcal" class="z-ic z-card diet-krok-btn" aria-label="Mniej kalorii">${ikona('minus', 24)}</button>
                        <input type="number" id="diet-result-kcal-display" class="z-in diet-okno-kcal-pole" inputmode="numeric" min="0" value="${currentKcal}">
                        <button type="button" id="btn-plus-kcal" class="z-ic z-card diet-krok-btn" aria-label="Więcej kalorii">${ikona('plus', 24)}</button>
                    </div>
                    <span class="z-mut diet-okno-jednostka">kcal</span>
                </div>

                <div class="diet-okno-makra" role="group" aria-label="Zjedzone makroskładniki">${gramy('bialko', 'Białko', parseInt(result.protein) || 0)}${gramy('wegle', 'Węgle', parseInt(result.carbs) || 0)}${gramy('tluszcze', 'Tłuszcze', parseInt(result.fat) || 0)}
                </div>

                <p class="z-mut diet-okno-dopisek">${AI_DOPISEK}</p>

                <div class="diet-okno-akcje">
                    <button type="button" id="diet-result-cancel" class="z-ghost">Anuluj</button>
                    <button type="button" id="diet-result-save" class="z-btn">Zapisz posiłek</button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        const zamknij = () => {
            modal.remove();
            oddajFokus(skad, () => document.getElementById('diet-analyze-btn'));
        };
        // Wynik AI kosztuje zapytanie (dzienny limit): stuknięcie w zasłonę go nie odrzuca, zamyka Anuluj albo Escape.
        podepnijArkusz(modal, zamknij, { zasloneZamyka: false });
        document.getElementById('diet-result-save').focus();
        if (thumbnailList.length > 0) {
            const container = document.getElementById('diet-result-thumbnail-container');
            if (container) {
                thumbnailList.forEach(thumb => {
                    MediaManager.getMediaUrl(thumb).then(url => {
                        if (url) {
                            const img = document.createElement('img');
                            img.className = 'diet-okno-foto';
                            img.alt = '';
                            img.src = url;
                            container.appendChild(img);
                        }
                    });
                });
            }
        }

        const inputKcal = document.getElementById('diet-result-kcal-display');

        const updateKcalDisplay = () => {
            inputKcal.value = currentKcal;
        };

        inputKcal.addEventListener('change', (e) => {
            currentKcal = Math.max(0, parseInt(e.target.value) || 0);
            updateKcalDisplay();
        });

        document.getElementById('btn-minus-kcal').addEventListener('click', () => {
            currentKcal = Math.max(0, currentKcal - 1);
            updateKcalDisplay();
        });

        document.getElementById('btn-plus-kcal').addEventListener('click', () => {
            currentKcal += 1;
            updateKcalDisplay();
        });

        document.getElementById('diet-result-cancel').addEventListener('click', zamknij);

        document.getElementById('diet-result-save').addEventListener('click', async () => {
            zamknij();
            
            // Adjust macros proportionally if calories changed? 
            // Or just save the manually adjusted calories. Let's just save the calories.
            const today = localDateStr();
            await DatabaseManager.addDietLog({
                date: today,
                meal_type: 'Inny',
                food_name: result.food_name || 'Nieznany posiłek',
                calories: currentKcal,
                protein: parseInt(result.protein) || 0,
                carbs: parseInt(result.carbs) || 0,
                fat: parseInt(result.fat) || 0,
                thumbnail: primaryThumbnail
            });

            if (contextInput) contextInput.value = '';
            DietUI.attachedImages = [];
            DietUI.renderImagePreviews();
            
            DietUI.loadTodayData();
        });
    },

    
    showHistoryMealsModal: async (date) => {
        const logs = await DatabaseManager.getDietLogs(date);
        
        const skad = document.activeElement;
        const modal = document.createElement('div');
        modal.id = 'diet-history-meals-modal';
        modal.className = 'z-sheet-scrim diet-okno-scrim';
        
        let mealsHtml = '';
        if (logs.length === 0) {
            mealsHtml = '<p class="z-mut diet-okno-pusto">Brak posiłków tego dnia.</p>';
        } else {
            logs.forEach(log => {
                mealsHtml += `
                    <div class="z-card diet-okno-posilek">
                        <div class="diet-okno-posilek-tekst">
                            <div class="diet-okno-posilek-nazwa">${esc(log.food_name || 'Posiłek')}</div>
                            <div class="z-mut diet-okno-posilek-makro">B ${esc(log.protein)} · W ${esc(log.carbs)} · T ${esc(log.fat)} g</div>
                        </div>
                        <div class="diet-okno-posilek-kcal">
                            <div class="z-big">${esc(log.calories)}</div>
                            <div class="z-mut">kcal</div>
                        </div>
                        <button type="button" class="z-ic diet-okno-usun" data-id="${esc(Number(log.id))}" aria-label="Usuń ${esc(log.food_name || 'Posiłek')}" title="Usuń">${ikona('trash', 20)}</button>
                    </div>
                `;
            });
        }
        
        modal.innerHTML = `
            <div class="z-sheet diet-okno" role="dialog" aria-modal="true" aria-labelledby="diet-dzien-tytul">
                <div class="z-sheet-grip" aria-hidden="true"></div>
                <div class="z-sheet-head">
                    <h3 id="diet-dzien-tytul" class="z-hd diet-okno-tytul">Posiłki z dnia: ${esc(date)}</h3>
                    <button type="button" class="z-ic z-card diet-dzien-zamknij" aria-label="Zamknij">${ikona('x', 20)}</button>
                </div>
                <div class="diet-okno-lista">
                    ${mealsHtml}
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        const zamknij = () => {
            modal.remove();
            oddajFokus(skad, () => document.querySelector(`#diet-history-chart .diet-dzien[data-date="${CSS.escape(String(date))}"]`));
        };
        podepnijArkusz(modal, zamknij);
        modal.querySelector('.diet-dzien-zamknij').addEventListener('click', zamknij);
        modal.querySelectorAll('.diet-okno-usun').forEach(btn => {
            btn.addEventListener('click', async () => {
                if (!confirm('Usunąć ten posiłek?')) return;
                await DatabaseManager.deleteDietLog(Number(btn.dataset.id));
                zamknij();
                DietUI.loadTodayData();
            });
        });
        modal.querySelector('.diet-dzien-zamknij').focus();
    },

    // „Historia 30 dni” (plansza): 30 mini-słupków i „śr. X kcal” z narysowanych dni z wpisami. Każdy dzień to przycisk
    // na całą wysokość wykresu z etykietą „DD.MM: N kcal” (dzień bez wpisów: wyłączony); klik albo Enter pokazuje
    // posiłki z tego dnia. Dziś akcentem, dni ponad cel kolorem ostrzeżenia, przerywana linia celu, skala dat pod spodem.
    loadHistoryChart: async (tdee) => {
        const historyContainer = document.getElementById('diet-history-chart');
        if (!historyContainer) return;
        const karta = historyContainer.closest('.diet-historia') || document;
        const srednia = karta.querySelector('.diet-historia-sr');
        const daty = karta.querySelector('.diet-historia-daty');
        const legenda = karta.querySelector('.diet-historia-legenda');
        
        const history = await DatabaseManager.getDietLogsHistory(30);
        historyContainer.innerHTML = '';

        // Dni jak „dziś” w loadTodayData (data lokalna), od 29 dni temu do dziś. Baza oddaje 31 dni (>= dziś − 30),
        // więc średnią i skalę liczymy tylko z narysowanych dni.
        const today = localDateStr();
        const dni = Array.from({ length: 30 }, (_, i) => shiftDate(today, -(29 - i)));
        const wszystkie = new Map(history.map(log => [log.date, liczba(log.total_calories)]));
        const kcal = new Map(dni.filter(d => wszystkie.has(d)).map(d => [d, wszystkie.get(d)]));
        const pusto = kcal.size === 0;
        [historyContainer, daty, legenda].forEach(el => { if (el) el.hidden = pusto; });
        if (pusto) {
            if (srednia) srednia.textContent = 'Brak danych. Dodaj posiłki.';
            return;
        }

        const cel = liczba(tdee);
        const skala = Math.max(cel, ...kcal.values());
        const sr = Math.round([...kcal.values()].reduce((a, v) => a + v, 0) / kcal.size);
        const ddmm = (d) => `${d.slice(8, 10)}.${d.slice(5, 7)}`;
        if (srednia) srednia.textContent = `śr. ${sr} kcal`;
        historyContainer.setAttribute('aria-label', `Historia 30 dni: średnio ${sr} kcal, dziś ${kcal.get(today) || 0} kcal`);

        historyContainer.innerHTML = dni.map(d => {
            const v = kcal.get(d) || 0;
            // Ten sam próg co na karcie dnia, żeby dzień z „cel osiągnięty” nie był tu czerwony.
            const ponad = cel > 0 && computeRemaining(null, { kcal: v }, cel).kcal.stan === 'za-duzo';
            const klasy = ['diet-dzien', d === today ? 'z-today' : '', ponad ? 'diet-ponad' : ''].filter(Boolean).join(' ');
            const opis = `${ddmm(d)}: ${v} kcal${ponad ? ', ponad cel' : ''}${d === today ? ', dziś' : ''}`;
            return `<button type="button" class="${klasy}" data-date="${d}" aria-label="${opis}" title="${opis}"${kcal.has(d) ? '' : ' disabled'}><span class="diet-dzien-slupek" style="height: ${procent(v, skala)}"></span></button>`;
        }).join('') + (cel > 0 ? `<div class="diet-historia-cel" aria-hidden="true" style="bottom: ${procent(cel, skala)}"></div>` : '');

        historyContainer.querySelectorAll('.diet-dzien:not([disabled])').forEach(btn => {
            btn.addEventListener('click', () => DietUI.showHistoryMealsModal(btn.dataset.date));
        });
        if (daty) daty.innerHTML = [dni[0], dni[14], dni[29]].map(d => `<span>${ddmm(d)}</span>`).join('');
        if (legenda) {
            legenda.innerHTML = `<span class="z-chart-key diet-klucz-ponad">ponad cel ${cel} kcal</span><span class="z-chart-key diet-klucz-dzis">dziś</span>`;
        }
    },

    resizeAndToBase64: (file) => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = (event) => {
                const img = new Image();
                img.src = event.target.result;
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const MAX_WIDTH = 800; // Mniejsza rozdziałka wystarczy dla modelu AI i przyspiesza upload
                    const MAX_HEIGHT = 800;
                    let width = img.width;
                    let height = img.height;

                    if (width > height) {
                        if (width > MAX_WIDTH) {
                            height *= MAX_WIDTH / width;
                            width = MAX_WIDTH;
                        }
                    } else {
                        if (height > MAX_HEIGHT) {
                            width *= MAX_HEIGHT / height;
                            height = MAX_HEIGHT;
                        }
                    }
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, width, height);
                    resolve(canvas.toDataURL('image/jpeg', 0.8));
                };
            };
            reader.onerror = error => reject(error);
        });
    }
};

window.DietUI = DietUI;
