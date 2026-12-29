import { readBodyProfile, normalizeDietGoal } from '../diet/kcalGoal.js';
import { celeDiety, splaszcz, opisSerii } from './edwardDane.js';
import { assertAiConsent } from './aiConsent.js';
import { assertAiDostepne, wylaczoneZOdpowiedzi } from './aiWylaczone.js';
import { AI_LIMIT_WYCZERPANY, naglowkiAi, limitTelefonuZOdpowiedzi } from './aiBezplatne.js';
import { porownajWTle } from './porownanie.js';
import { aiBodyContext, sortNewestFirst } from '../body/bodyMetrics.js';
import { zrodloSkladu } from '../body/skladCiala.js';
import { canonicalExerciseName } from '../../data/ExerciseCatalog.js';
import { isAssisted } from '../../data/exerciseTraits.js';
import { localDateStr } from '../notebook/notebookModel.js'; // „dziś” = data lokalna telefonu, nie UTC

// Zastrzeżenie pod raportem i w pliku TXT (uwaga właściciela 22.12.2026). Stały tekst aplikacji, nie zależy od AI.
export const ANALIZA_ZASTRZEZENIE = 'Proponowany plan to podpowiedź. Zanim zaczniesz, skonsultuj go z profesjonalnym trenerem. '
    + 'Trafność analizy zależy od tego, czy regularnie i dokładnie zapisujesz w aplikacji treningi, posiłki i pomiary.';

// Okres analizy: dokładnie `days` dni kalendarzowych razem z dzisiejszym (data lokalna telefonu).
export function zakresAnalizy(days, now = new Date()) {
    const start = new Date(now.getTime());
    start.setDate(start.getDate() - (Math.max(1, days) - 1));
    return { startStr: localDateStr(start), endStr: localDateStr(now) };
}

// Ćwiczenia treningu do polecenia. Superseria trzyma ćwiczenia w środku: rozkładamy ją i numerujemy, żeby AI widziało
// nazwy i serie, a nie puste „Ćwiczenie”. Cardio nie ma serii, więc idzie z czasem w minutach.
export function cwiczeniaDoAnalizy(exercises) {
    let nr = 0;
    return (Array.isArray(exercises) ? exercises : []).filter(Boolean).flatMap((pozycja) => {
        const superseria = Array.isArray(pozycja.exercises) ? ++nr : null;
        return splaszcz([pozycja]).map((e) => {
            const serie = Array.isArray(e.sets) ? e.sets.filter(Boolean) : [];
            const minuty = Math.round((Number(e.cardioSeconds) || 0) / 60) || Number(e.duration_minutes) || 0;
            const odciazenie = isAssisted(e.name); // kilogramy pomagają, więc AI dostaje opis jak Edward
            return {
                nazwa: canonicalExerciseName(e.name) || 'Ćwiczenie', // dawna nazwa z katalogu jako nowa: jedno ćwiczenie w analizie
                ...(superseria ? { superseria } : {}),
                serie: serie.map(s => (odciazenie ? opisSerii({ reps: s.reps || 0, weight: Number(s.weight) || 0, odciazenie }) : `${s.reps || 0} × ${s.weight || 0} kg`)),
                dropsety: serie.filter(s => s.type === 'dropset' || s.isDropset).length,
                ...(minuty > 0 ? { czas_min: minuty } : {})
            };
        });
    });
}

// Streszczenie poprzedniej analizy: jej podsumowanie (bez listy ćwiczeń), a gdy go nie ma — początek.
export function streszczenieAnalizy(content, max = 500) {
    const tekst = String(content ?? '');
    const od = tekst.search(/podsumowanie i proponowany plan/i);
    const fragment = od === -1 ? tekst : tekst.slice(od).replace(/^.*\n?/, '').split(/^#{1,6}\s.*proponowany plan/im)[0];
    return (fragment.trim() || tekst).slice(0, max).trim();
}

// Lista ćwiczeń z sekcji „Proponowany plan treningowy” raportu → ćwiczenia szablonu. Bez listy zwraca [].
// Szukamy od ostatniej wzmianki o planie wstecz (punkt 7 „Podsumowanie i proponowany plan” ma pod sobą wnioski, nie
// ćwiczenia), aż znajdzie się lista: zdanie „Ten plan treningowy wykonuj…” pod listą nie może jej ukryć.
export function planZAnalizy(content) {
    const linie = String(content ?? '').split('\n').map((l) => l.trim());
    const starty = linie.flatMap((l, i) => (/proponowany plan|plan treningowy/i.test(l) && !/^[-•]\s/.test(l) ? [i] : []));
    for (const od of starty.length ? starty.reverse() : [-1]) {
        const plan = cwiczeniaZListy(linie.slice(od + 1));
        if (plan.length) return plan;
    }
    return [];
}

// Pozycje listy z liczbą serii → ćwiczenia z seriami, powtórzeniami i ciężarem.
function cwiczeniaZListy(linie) {
    const PUNKT = /^(?:[-*•]|\d+[.)])\s+/;
    const SERIE = /(\d+)\s*(?:seri\w*|[x×]\s*\d)/i;
    const wynik = [];
    let nazwaWyzej = '';
    for (const linia of linie) {
        if (wynik.length && /^#{1,6}\s.*(uwag|wskaz|zalece|podsumow)/i.test(linia)) break;
        if (!PUNKT.test(linia)) continue;
        const tekst = linia.replace(PUNKT, '').replace(/\*\*/g, '').trim();
        const serie = SERIE.exec(tekst);
        if (!serie) { nazwaWyzej = tekst.replace(/:$/, '').trim(); continue; }
        // Myślnik w środku nazwy (np. „Pull-up”) nie dzieli: rozdziela dopiero myślnik ze spacjami albo dwukropek.
        const nazwa = tekst.slice(0, serie.index).split(/\s+[-–—]\s*|:/)[0].trim() || nazwaWyzej;
        if (nazwa.length < 3) continue;
        const reszta = tekst.slice(serie.index);
        const powt = /(\d+)\s*(?:[-–]\s*\d+)?\s*(?:powt|reps)/i.exec(reszta) || /[x×]\s*(\d+)/i.exec(reszta);
        const kg = /(\d+(?:[.,]\d+)?)\s*kg/i.exec(reszta);
        const ile = Math.min(10, Math.max(1, parseInt(serie[1], 10)));
        wynik.push({
            name: nazwa,
            sets: Array.from({ length: ile }, () => ({
                weight: kg ? parseFloat(kg[1].replace(',', '.')) : 0,
                reps: powt ? parseInt(powt[1], 10) : 10,
                isCompleted: false
            }))
        });
    }
    return wynik;
}

export const AiAnalyticsEngine = {
    generate: async (days, params = {}) => {
        assertAiDostepne();
        assertAiConsent();
        if (window.PremiumUI && !window.PremiumUI.checkPremium()) {
            window.PremiumUI.showPremiumPaywall();
            throw new Error("Wymagany dostęp premium.");
        }
        
        const workerUrl = localStorage.getItem('dietWorkerUrl') || 'https://uki-dieta.lukasz-dudzinski.workers.dev';
        if (!workerUrl) throw new Error("Brak URL do API AI.");

        const { startStr, endStr } = zakresAnalizy(days);

        // Pobierz dane
        const trainings = await window.DatabaseManager.getTrainings();
        const recentTrainings = (trainings || []).filter(t => t.date >= startStr && t.date <= endStr);
        
        let dietLogs = [];
        try {
            dietLogs = await window.DatabaseManager.getDietLogsByDateRange(startStr, endStr);
        } catch(e) {
            console.warn("Błąd pobierania diet logs:", e);
        }

        const measurements = await window.DatabaseManager.getMeasurements();

        let cel = params.goal || localStorage.getItem('dietGoal') || "Budowa masy mięśniowej";
        let staz = params.experience || localStorage.getItem('trainingExperience') || "1-3 lata (Średniozaawansowany)";
        let sleepData = params.sleepHours;

        // Podsumowanie makroskładników
        let totalKcal = 0;
        let totalProtein = 0;
        let totalCarbs = 0;
        let totalFat = 0;

        const detailedMeals = (dietLogs || []).map(l => {
            totalKcal += (l.calories || 0);
            totalProtein += (l.protein || 0);
            totalCarbs += (l.carbs || 0);
            totalFat += (l.fat || 0);
            return {
                data: l.date,
                posilek: l.food_name || 'Posiłek',
                typ: l.meal_type || 'Inne',
                kalorie_kcal: l.calories || 0,
                bialko_g: l.protein || 0,
                weglowodany_g: l.carbs || 0,
                tluszcz_g: l.fat || 0
            };
        });

        // Średnia z dni, w których coś zapisano: dzień bez wpisów to brak danych, a nie 0 kcal (tak samo liczy czat Edwarda).
        const dniZZapisem = new Set((dietLogs || []).map(l => l.date)).size;
        const srednia = (suma) => (dniZZapisem ? Math.round(suma / dniZZapisem) : 'brak danych');
        const dietSummary = {
            liczba_zalogowanych_posilkow: dietLogs.length,
            dni_z_zapisanymi_posilkami: dniZZapisem,
            dni_w_okresie: days,
            suma_kalorie_kcal: totalKcal,
            srednia_dzienna_kalorie_kcal: srednia(totalKcal),
            suma_bialko_g: Math.round(totalProtein),
            srednia_dzienna_bialko_g: srednia(totalProtein),
            suma_weglowodany_g: Math.round(totalCarbs),
            srednia_dzienna_weglowodany_g: srednia(totalCarbs),
            suma_tluszcz_g: Math.round(totalFat),
            srednia_dzienna_tluszcz_g: srednia(totalFat),
            posilki_szczegoly: detailedMeals
        };

        // Cele z ekranu Dieta: analiza ocenia te same liczby, które użytkownik widzi w Diecie.
        const profil = readBodyProfile();
        const { kcal: celKcal, makro } = celeDiety(measurements, profil, normalizeDietGoal(cel), localStorage);
        const celeDzienne = celKcal && makro ? {
            kalorie_kcal: celKcal,
            bialko_g: `${makro.protein.low}–${makro.protein.high}`,
            weglowodany_g: makro.carbs === null ? 'brak danych' : makro.carbs,
            tluszcz_g: makro.fat.target,
            tluszcz_minimum_g: makro.fat.floor
        } : 'BRAK DANYCH — bez wagi w Pomiarach aplikacja nie wylicza celów kalorii i makroskładników.';

        // Pobierz szablony planów
        let plans = "Brak utworzonych planów.";
        try {
            const tStr = localStorage.getItem('uki_workout_templates');
            if (tStr) {
                const tObj = JSON.parse(tStr);
                if (Array.isArray(tObj) && tObj.length > 0) {
                    plans = tObj.map(p => p.name).join(', ');
                }
            }
        } catch(e) {}

        // Pobierz historię analiz do kontekstu trendu (ostatnie 4)
        const pastAnalyses = await window.DatabaseManager.getAiAnalyses();
        const recentAnalyses = (pastAnalyses || []).slice(0, 4);

        // Złóż prompt
        const userData = {
            okres_dni: days,
            cel_treningowy_uzytkownika: cel,
            staz_treningowy: staz,
            zapisane_plany_treningowe: plans,
            sredni_sen_godziny: sleepData !== null && sleepData !== undefined
                ? `${sleepData} godz. na dobę`
                : 'BRAK DANYCH — poinformuj użytkownika wprost, że do pełnej analizy regeneracji musi wpisywać dane o śnie.',
            treningi: recentTrainings.map(t => ({
                data: t.date,
                nazwa: t.name || 'Trening',
                czas_sekundy: t.duration_seconds || 0,
                cwiczenia: cwiczeniaDoAnalizy(t.exercises)
            })),
            pelne_dane_diety_makroskladniki: dietSummary,
            cele_dzienne_z_ekranu_dieta: celeDzienne,
            // 5 najnowszych pomiarów (od najstarszego z nich) oraz płeć, wiek, BF%, FFMI i WHR.
            // getMeasurements() zwraca od najnowszego, więc dawne .slice(-5) wysyłało 5 najstarszych.
            ...aiBodyContext(measurements, profil)
        };

        // Zdanie o wadze składu ciała (UBB-62) tylko wtedy, gdy wysyłane pomiary (5 najnowszych, jak w aiBodyContext) mają skład.
        const zdanieSkladu = sortNewestFirst(measurements).slice(0, 5).some(zrodloSkladu)
            ? '\n   - W pomiarach są dane z wagi składu ciała: oceń zmianę mięśni i tłuszczu w kg (porównuj tylko pomiary z tej samej wagi) i pamiętaj o ograniczeniach bioimpedancji (nawodnienie, pora dnia).'
            : '';

        // Ton Edwarda (zlecenie 53, 2026-12-17): rzeczowo, uprzejmie, z empatią i wiarą w podopiecznego; bez emoji.
        // Zasady tonu dodaje też serwer (mode: "audit"). Sekcja „Proponowany plan treningowy” zostaje: czyta ją
        // AiAnalyticsUI.saveAsTemplate (linie z myślnikiem po nagłówku z „proponowany plan”).
        const systemPrompt = `Jesteś Edwardem, wirtualnym trenerem personalnym i ekspertem od fizjologii wysiłku, kulturystyki i dietetyki w aplikacji Uki's BodyBuild.
Przygotuj rzetelną, pogłębioną analizę opartą na danych: oceń trendy, wskaż mocne strony i obszary do poprawy oraz podaj konkretne zalecenia. Pisz profesjonalnie, uprzejmie i ze zrozumieniem; okazuj wiarę w możliwości podopiecznego. Bez emoji i bez slangu. Nie wymyślaj liczb, których nie ma w danych; gdy danych brakuje, napisz to wprost.

Oto pełne dane użytkownika z ostatnich ${days} dni w formacie JSON (w tym dokładne rozbicie posiłków, białka, węglowodanów, tłuszczów, stażu i regeneracji):
${JSON.stringify(userData, null, 2)}

Jeśli użytkownik miał poprzednie analizy (historia z ostatnich tygodni), oto ich streszczenie. Odnieś się do nich, aby pokazać, czy kierunek jest właściwy:
${recentAnalyses.map(a => `Data: ${a.date}, podsumowanie: ${streszczenieAnalizy(a.content)}`).join('\n')}

Twoja analiza w formacie Markdown musi obejmować kolejno wszystkie poniższe punkty:
1. **Analiza objętości i tonażu**: Czy objętość i ciężary są dobrane do stażu (${staz})? Czy są oznaki przetrenowania?
2. **Split i dobór ćwiczeń**: Oceń, jak partie mięśniowe są łączone w poszczególne dni.
3. **Regeneracja (odstępy i sen) oraz nawodnienie**: Oceń odstępy między treningami i sen (${userData.sredni_sen_godziny}). Aplikacja nie zapisuje ilości wypijanych płynów: nie oceniaj nawodnienia, podaj tylko jedną ogólną wskazówkę.
4. **Odżywianie i makroskładniki a cel (${cel})**:
   - Przeanalizuj zapisane kalorie oraz białko, węglowodany i tłuszcze (${dniZZapisem ? `posiłki zapisane w ${dniZZapisem} z ${days} dni; w tych dniach średnio ${dietSummary.srednia_dzienna_kalorie_kcal} kcal, B: ${dietSummary.srednia_dzienna_bialko_g} g, W: ${dietSummary.srednia_dzienna_weglowodany_g} g, T: ${dietSummary.srednia_dzienna_tluszcz_g} g` : 'brak zapisanych posiłków w tym okresie'}). Dni bez wpisów to brak danych, a nie dni bez jedzenia.
   - Porównaj średnie z sekcją "cele_dzienne_z_ekranu_dieta" i podaj różnicę dla kalorii, białka, węglowodanów i tłuszczu. Nie proponuj innych celów niż te z aplikacji. Gdy celów brak, poproś o dodanie wagi i wzrostu w Pomiarach.
   - Skomentuj ilość białka na kilogram masy ciała w kontekście celu (${cel}).
   - Zapytaj uprzejmie: "Czy dziennik posiłków był wprowadzany dokładnie, czy część posiłków nie została zapisana?". Wyjaśnij, że dokładność zapisu diety ma kluczowe znaczenie dla oceny.
   - Jeśli liczba zapisanych posiłków jest niska (${dietSummary.liczba_zalogowanych_posilkow}), zaznacz to i zachęć do regularnego zapisywania.
5. **Pomiary ciała w czasie (trend)**:
   - Przeanalizuj sekcję "pomiary_historia" (ostatnie 5 wpisów, od najstarszego do najnowszego).
   - Uwzględnij sekcję "profil_ciala" (płeć, wiek, szacunkowy BF%, FFMI, WHR) przy ocenie sylwetki, kalorii i białka.
   - Przy budowie masy: czy waga i obwody rosną? Przy redukcji: czy waga i obwody spadają? Wskaż konkretne kroki i zwróć uwagę na wahania.${zdanieSkladu}
6. **Kierunek długoterminowy**: Porównaj obecny okres z poprzednimi analizami. Czy zmiany idą we właściwą stronę?
7. **Podsumowanie i proponowany plan treningowy**:
   - Podsumuj najważniejsze wnioski.
   - Na samym końcu analizy zawsze przygotuj sekcję:
### Proponowany plan treningowy od Edwarda
Zaproponuj konkretną jednostkę treningową w czytelnej liście:
- [Nazwa ćwiczenia] - [Liczba serii] serii x [Liczba powtórzeń] powtórzeń (np. 4 serie x 10-12 powtórzeń, ciężar startowy X kg).`;

        // Wyślij do Workera
        const zapytanie = {
            images: [],
            imageBase64: null,
            contextText: systemPrompt,
            action: "chat",
            mode: "audit" // serwer dodaje zasady tonu Analiz AI; stary serwer to pole pomija
        };
        const response = await fetch(workerUrl, {
            method: "POST",
            headers: naglowkiAi(), // z identyfikatorem telefonu do dziennego limitu (zlecenie 63)
            body: JSON.stringify(zapytanie)
        });

        if (!response.ok) {
            const errText = await response.text();
            const wylaczone = wylaczoneZOdpowiedzi(errText);
            if (wylaczone) throw Object.assign(new Error(wylaczone), { dlaUzytkownika: true });
            // Dzienny limit tego telefonu (serwer: 429 limit-telefonu): sam komunikat, bez „Błąd generowania analizy”.
            const limitTelefonu = limitTelefonuZOdpowiedzi(errText);
            if (limitTelefonu) throw Object.assign(new Error(limitTelefonu), { dlaUzytkownika: true });
            if (errText.includes("exceeded your current quota") || errText.includes("Quota exceeded") || response.status === 429) {
                throw new Error(AI_LIMIT_WYCZERPANY);
            }
            throw new Error(`Cloudflare: ${errText}`);
        }

        const data = await response.json();
        const respText = data.response || data.error || "";
        
        if (respText && (respText.includes("exceeded your current quota") || respText.includes("Quota exceeded"))) {
            throw new Error(AI_LIMIT_WYCZERPANY);
        }
        
        // Tylko u właściciela: to samo zapytanie w tle do Gemini, do dziennika porównań. Bez `await`.
        porownajWTle({ rodzaj: 'analiza', url: workerUrl, body: zapytanie, gemma: data.response, modelGemma: response.headers?.get('X-Ukis-AI') });
        return data.response || "Błąd generowania.";
    }
};

window.AiAnalyticsEngine = AiAnalyticsEngine;
