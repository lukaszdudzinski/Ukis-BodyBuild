const CACHE_NAME = 'ukis-bodybuild-v2026.12.30.01'; // deployed: 2026-08-27T00:01
const OWN_CACHE_PREFIXES = ['ukis-bodybuild-', 'uki-bodybuild-']; // własne cache (także historyczne uki-bodybuild-v2026.8.x); cudze cache w domenie zostają
// Core assets that MUST be cached immediately
// Zrzuty pomocy (img/pomoc) celowo NIE są tutaj: pobierane tylko przy wyświetleniu (decyzja właściciela 2026-12-06).
const CORE_ASSETS = [
    './',
    './index.html',
    './app-start.js',
    './ukis-scope.js',
    './pwa-updater.js',
    './style.css',
    './styles/base.css',
    './styles/layout.css',
    './styles/components/forms.css',
    './styles/components/modals.css',
    './styles/components/pwa.css',
    './styles/lightbox.css',
    './classic.html',
    './polityka-prywatnosci.html',
    './regulamin.html',
    './img/logo.png',
    './img/gym_background_bw.jpg',
    './img/landing/logo.webp',
    './img/landing/silownia.webp',
    './img/landing/lukasz.jpg',
    './img/landing/menu.webp',
    './img/landing/trening.webp',
    './img/landing/dieta.webp',
    './img/landing/sila.webp',
    './img/landing/sylwetka.webp',
    './img/medale/bieznia.webp',
    './img/medale/cardio.webp',
    './img/medale/ergometr.webp',
    './img/medale/klub.webp',
    './img/medale/krol.webp',
    './img/medale/orbitrek.webp',
    './img/medale/ramka-braz.webp',
    './img/medale/ramka-srebro.webp',
    './img/medale/ramka-zloto.webp',
    './img/medale/rowerek.webp',
    './img/medale/schody.webp',
    './img/medale/skierg.webp',
    './img/medale/zelazna.webp',
    './manifest.json',
    './src/main.js',
    './src/version_check.js',
    './src/utils/dzien.js',
    './src/modules/udostepnianie/arkusz.js',
    './src/modules/udostepnianie/dane.js',
    './src/modules/udostepnianie/obrazy.js',
    './src/modules/udostepnianie/plotno.js',
    './src/modules/udostepnianie/rysuj.js',
    './src/modules/udostepnianie/szablony/index.js',
    './src/modules/udostepnianie/szablony/kartka.js',
    './src/modules/udostepnianie/szablony/plakat.js',
    './src/modules/udostepnianie/szablony/podsumowanie.js',
    './src/modules/udostepnianie/szablony/polaroid.js',
    './src/data/ExerciseCatalog.js',
    './src/data/movementPatterns.js',
    './src/data/exerciseTraits.js',
    './src/components/TrainingComponent.js',
    './src/components/MeasurementsComponent.js',
    './src/components/NotebookComponent.js',
    './src/modules/notebook/NotebookUI.js',
    './src/modules/notebook/kartka.js',
    './src/modules/notebook/notebookModel.js',
    './src/modules/notebook/notebookSettings.js',
    './src/modules/cardio/cardio.js',
    './src/modules/cardio/stoper.js',
    './src/modules/trainer/trainerCrypto.js',
    './src/modules/trainer/trainerCode.js',
    './src/modules/trainer/trainerAccess.js',
    './src/modules/trainer/trainerVault.js',
    './src/modules/trainer/trainerDeviceKey.js',
    './src/modules/trainer/trainerLock.js',
    './src/modules/trainer/trainerQuestionnaire.js',
    './src/modules/trainer/trainerModel.js',
    './src/modules/trainer/trainerAssessment.js',
    './src/modules/trainer/trainerMeasurements.js',
    './src/modules/trainer/trainerLastResults.js',
    './src/modules/trainer/trainerSections.js',
    './src/modules/wyglad/wygladModel.js',
    './src/modules/wyglad/tapeta.js',
    './src/modules/wyglad/tapety.js',
    './img/tapety/czerwien.webp',
    './img/tapety/sepia.webp',
    './img/tapety/szara.webp',
    './img/tapety/silownia.webp',
    './src/modules/wyglad/tlo.js',
    './src/modules/wyglad/klawiatura.js',
    './src/modules/wyglad/WygladUI.js',
    './src/modules/wyglad/naglowek.js',
    './src/modules/wyglad/ikony.js',
    './src/modules/wyglad/menuTrening.js',
    './src/modules/wyglad/harmonogram.js',
    './src/modules/wyglad/bezpiecznyHtml.js',
    './src/modules/wyglad/komunikatKlasyczny.js',
    './src/modules/trainer/trainerBackup.js',
    './src/modules/trainer/trainerPlan.js',
    './src/modules/trainer/trainerSession.js',
    './src/modules/trainer/trainerZeszyt.js',
    './src/modules/trainer/trainerStoper.js',
    './src/modules/trainer/trainerProgress.js',
    './src/modules/trainer/trainerPlanFile.js',
    './src/modules/trainer/trainerPlanImport.js',
    './src/modules/trainer/trainerAudio.js',
    './src/modules/trainer/trainerPhotos.js',
    './src/modules/trainer/trainerMobility.js',
    './src/modules/trainer/trainerStrength.js',
    './src/modules/trainer/trainerWorkout.js',
    './src/modules/trainer/trainerWorkoutRun.js',
    './src/modules/trainer/trainerWorkoutStore.js',
    './src/modules/trainer/trainerPayments.js',
    './src/modules/trainer/trainerPaymentsSummary.js',
    './src/modules/trainer/trainerPaymentsStore.js',
    './src/modules/trainer/ui/dom.js',
    './src/modules/trainer/ui/gateScreens.js',
    './src/modules/trainer/ui/vaultScreens.js',
    './src/modules/trainer/ui/clientScreens.js',
    './src/modules/trainer/ui/interviewScreen.js',
    './src/modules/trainer/ui/interviewNotes.js',
    './src/modules/trainer/ui/measurementPhotos.js',
    './src/modules/trainer/ui/assessmentScreen.js',
    './src/modules/trainer/ui/measurementsScreen.js',
    './src/modules/trainer/ui/settingsScreen.js',
    './src/modules/trainer/ui/priceListCard.js',
    './src/modules/trainer/ui/billingScreen.js',
    './src/modules/trainer/ui/paymentsScreen.js',
    './src/modules/trainer/ui/paymentsOverviewScreen.js',
    './src/modules/trainer/ui/paymentsSheets.js',
    './src/modules/trainer/ui/paymentsEditSheets.js',
    './src/modules/trainer/ui/reminderSheet.js',
    './src/modules/trainer/ui/sheet.js',
    './src/modules/trainer/ui/issueScreen.js',
    './src/modules/trainer/ui/exercisePicker.js',
    './src/modules/trainer/ui/planImportButton.js',
    './src/modules/trainer/ui/planScreens.js',
    './src/modules/trainer/ui/planEditScreen.js',
    './src/modules/trainer/ui/planExportScreen.js',
    './src/modules/trainer/ui/sessionScreen.js',
    './src/modules/trainer/ui/warmupCard.js',
    './src/modules/trainer/ui/workoutPick.js',
    './src/modules/trainer/ui/zeszytScreen.js',
    './src/modules/trainer/ui/chart.js',
    './src/modules/trainer/ui/progressScreen.js',
    './src/modules/trainer/ui/strengthScreens.js',
    './src/modules/trainer/ui/workoutScreens.js',
    './src/modules/trainer/ui/TrainerUI.js',
    './src/modules/pomoc/PomocUI.js',
    './src/modules/pomoc/pomocModel.js',
    './src/modules/pomoc/rozdzialy/index.js',
    './src/modules/pomoc/rozdzialy/instalacja.js',
    './src/modules/pomoc/rozdzialy/pierwsze-kroki.js',
    './src/modules/pomoc/rozdzialy/trening.js',
    './src/modules/pomoc/rozdzialy/zeszyt.js',
    './src/modules/pomoc/rozdzialy/dieta.js',
    './src/modules/pomoc/rozdzialy/pomiary.js',
    './src/modules/pomoc/rozdzialy/profil.js',
    './src/modules/pomoc/rozdzialy/platnosci.js',
    './src/modules/pomoc/rozdzialy/kreator-silowy.js',
    './styles/trainer.css',
    './styles/zar/tokens.css',
    './styles/zar/fonts.css',
    './styles/zar/base.css',
    './styles/zar/components.css',
    './styles/zar/ekrany/menu.css',
    './styles/zar/ekrany/wyglad.css',
    './styles/zar/ekrany/trening-kalendarz.css',
    './styles/zar/ekrany/trening-sesja.css',
    './styles/zar/ekrany/trening-numpad.css',
    './styles/zar/ekrany/trening-katalog.css',
    './styles/zar/ekrany/trening-szablony.css',
    './styles/zar/ekrany/trening-kreator.css',
    './styles/zar/ekrany/import-planu.css',
    './styles/zar/ekrany/zeszyt.css',
    './styles/zar/ekrany/historia.css',
    './styles/zar/ekrany/pomiary.css',
    './styles/zar/ekrany/odczyt-wagi.css',
    './styles/zar/ekrany/dieta.css',
    './styles/zar/ekrany/analiza.css',
    './styles/zar/ekrany/ai.css',
    './styles/zar/ekrany/edward.css',
    './styles/zar/ekrany/pro.css',
    './styles/zar/ekrany/profil.css',
    './styles/zar/ekrany/odznaki.css',
    './styles/zar/ekrany/pomoc.css',
    './styles/zar/ekrany/serwis.css',
    './styles/zar/ekrany/powitanie.css',
    './styles/zar/ekrany/komunikat.css',
    './styles/zar/ekrany/landing.css',
    './styles/zar/ekrany/platnosci.css',
    './styles/zar/ekrany/udostepnianie.css',
    './libs/fonts/barlow-latin-500-normal.woff2',
    './libs/fonts/barlow-latin-ext-500-normal.woff2',
    './libs/fonts/barlow-latin-600-italic.woff2',
    './libs/fonts/barlow-latin-ext-600-italic.woff2',
    './libs/fonts/barlow-latin-700-italic.woff2',
    './libs/fonts/barlow-latin-ext-700-italic.woff2',
    './libs/fonts/inter-latin-400-normal.woff2',
    './libs/fonts/inter-latin-ext-400-normal.woff2',
    './libs/fonts/inter-latin-500-normal.woff2',
    './libs/fonts/inter-latin-ext-500-normal.woff2',
    './libs/fonts/inter-latin-600-normal.woff2',
    './libs/fonts/inter-latin-ext-600-normal.woff2',
    './src/modules/notebook/exerciseSuggest.js',
    './src/modules/ui/ChangelogUI.js',
    './src/modules/ui/AiAnalyticsUI.js',
    './src/modules/ui/HistoryUI.js',
    './src/modules/ui/DiagnosticsUI.js',
    './src/modules/ui/MeasurementsUI.js',
    './src/modules/ui/OdczytWagiUI.js',
    './src/modules/ui/SettingsUI.js',
    './src/modules/ui/TrainingUI.js',
    './src/modules/ui/PlanImportUI.js',
    './src/modules/ui/DietUI.js',
    './src/modules/ui/AnalyticsUI.js',
    './src/modules/ui/AppUI.js',
    './src/modules/ui/OnboardingUI.js',
    './src/modules/ui/defaultAvatar.js',
    './src/modules/ui/ChatUI.js',
    './src/modules/ui/PremiumUI.js',
    './src/modules/ui/TemplateBuilderUI.js',
    './src/modules/ui/NumpadUI.js',
    './src/modules/ui/odznakiScreen.js',
    './src/modules/ui/BackupUI.js',
    './src/modules/ui/backupPolicy.js',
    './src/modules/gamification/AchievementsSystem.js',
    './src/modules/gamification/medale.js',
    './src/modules/gamification/medaleObrazy.js',
    './src/modules/gamification/Wyzwania.js',
    './src/modules/gamification/wyzwaniaModel.js',
    './src/modules/gamification/odznakiModel.js',
    './src/modules/diet/DietAIEngine.js',
    './src/modules/diet/kcalGoal.js',
    './src/modules/diet/macroTargets.js',
    './src/modules/body/bodyMetrics.js',
    './src/modules/body/skladCiala.js',
    './src/modules/body/kadrowanie.js',
    './src/modules/body/sexConfirm.js',
    './src/modules/ai/AiAnalyticsEngine.js',
    './src/modules/db/DatabaseManager.js',
    './src/modules/db/dbWorker.js',
    './src/modules/db/MediaManager.js',
    './src/modules/db/backupScope.js',
    './src/modules/db/usunWszystkieDane.js',
    './src/modules/ai/aiConsent.js',
    './src/modules/ai/aiBezplatne.js',
    './src/modules/ai/aiWylaczone.js',
    './src/modules/ai/aiKlient.js',
    './src/modules/ai/odczytDokumentu.js',
    './src/modules/ai/edwardDane.js',
    './src/modules/ai/porownanie.js',
    './src/modules/ui/PorownanieUI.js',
    './src/modules/ui/nowyAdres.js',
    './src/modules/ui/wstecz.js',
    './src/modules/ui/regulamin.js',
    './src/modules/data/LogbookDB.js',
    './src/modules/data/CalendarDB.js',
    './libs/marked/marked.esm.js',
    './libs/sqlite/sqlite3.mjs',
    './libs/sqlite/sqlite3-worker1-promiser.js',
    './libs/sqlite/sqlite3-worker1.js',
    './libs/sqlite/sqlite3.js',
    './libs/sqlite/sqlite3.wasm'
];

// Zrzut ekranu z pomocy (img/pomoc). Takie pliki idą tylko z sieci, bez zapisu w pamięci workera
// (decyzja właściciela 2026-12-06: nie zajmują miejsca w telefonie). Offline pomoc pokazuje napis zamiast zrzutu.
function czyObrazPomocy(url) {
    const sciezka = String(url || '').split(/[?#]/)[0];
    return /\/img\/pomoc\/[^/]+\.(webp|png|jpe?g|svg)$/i.test(sciezka);
}

// Zatwierdzona wersja (AGENTS.md, zasada 3). iOS sam włącza czekający worker, gdy aplikacja jest całkiem zamknięta.
// Wtedy nowy worker dalej podaje pliki z cache zatwierdzonej wersji, a strona pokazuje pasek „Zaktualizuj”.
// Znacznik leży w osobnym cache; gdy go nie ma (np. po czyszczeniu cache), obowiązuje bieżąca wersja.
const APPROVED_CACHE = 'ukis-bodybuild-zatwierdzona';
const APPROVED_URL = './__zatwierdzona-wersja';
let approvedName = null;

async function readApproved() {
    if (approvedName) return approvedName;
    try {
        const cache = await caches.open(APPROVED_CACHE);
        const r = await cache.match(APPROVED_URL);
        if (r) approvedName = (await r.text()) || null;
    } catch (e) { /* bez znacznika: bieżąca wersja */ }
    return approvedName;
}

async function writeApproved(name) {
    approvedName = name;
    const cache = await caches.open(APPROVED_CACHE);
    await cache.put(APPROVED_URL, new Response(name));
}

// Cache, z którego worker podaje pliki: zatwierdzona starsza wersja, póki jej cache istnieje, inaczej bieżąca.
async function servingCache() {
    const approved = await readApproved();
    if (approved && approved !== CACHE_NAME && await caches.has(approved)) return approved;
    return CACHE_NAME;
}

// Bez skipWaiting(): nowa wersja czeka, aż użytkownik sam kliknie „Zaktualizuj” (AGENTS.md, zasada 3).
self.addEventListener('install', (e) => {
    e.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return Promise.all(CORE_ASSETS.map(url => fetch(new Request(url + '?_t=' + Date.now(), { cache: 'no-store' })).then(r => { if(!r.ok) throw new Error('Fetch failed'); return cache.put(new Request(url), r); })));
        })
    );
});

self.addEventListener('activate', (e) => {
    e.waitUntil((async () => {
        const keyList = await caches.keys();
        // Bez kliknięcia „Zaktualizuj” zostaje zatwierdzona starsza wersja i jej cache.
        let approved = await readApproved();
        if (!approved || approved === CACHE_NAME || !keyList.includes(approved)) {
            approved = CACHE_NAME;
            await writeApproved(CACHE_NAME);
        }
        await Promise.all(keyList.map((key) => {
            if (key !== CACHE_NAME && key !== approved && key !== APPROVED_CACHE && OWN_CACHE_PREFIXES.some(p => key.startsWith(p))) {
                return caches.delete(key);
            }
        }));
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', (e) => {
    // Only cache http/https requests
    if (!e.request.url.startsWith('http')) {
        return;
    }
    
    // Bypass cache completely for API requests (like AI)
    if (e.request.url.includes('generativelanguage.googleapis.com') || e.request.url.includes('workers.dev')) {
        e.respondWith(
            fetch(e.request).catch(err => {
                console.error('[SW] API Fetch Failed (Offline?):', err);
                return new Response(JSON.stringify({ error: "No internet connection" }), {
                    status: 503,
                    headers: { 'Content-Type': 'application/json' }
                });
            })
        );
        return;
    }

    // sqlite3.wasm z cache instalacji (CORE_ASSETS, sprawdzony przy instalacji): worker serwuje zatwierdzoną wersję
    // (AGENTS.md, zasada 3) i baza działa offline. Sieć (bez dopisywania do cache w locie, bo błędna odpowiedź HTML
    // niszczy WebAssembly) tylko, gdy pliku w cache nie ma.
    if (e.request.url.endsWith('.wasm')) {
        e.respondWith(servingCache().then(n => caches.open(n)).then(c => c.match(e.request)).then(r => r || fetch(e.request, { cache: 'no-store' })));
        return;
    }

    // Zrzuty pomocy: tylko sieć, bez cache.put (czyObrazPomocy). Błąd sieci → obrazek pokazuje napis offline.
    if (czyObrazPomocy(e.request.url)) {
        e.respondWith(fetch(e.request));
        return;
    }

    // Wyjątek dla sw.js - nigdy go nie cachuj
    if (e.request.url.endsWith('sw.js')) {
        e.respondWith(fetch(e.request, { cache: 'no-store' }));
        return;
    }

    e.respondWith(servingCache().then((cacheName) =>
        caches.open(cacheName).then(c => c.match(e.request)).then((response) => {
            if (response) {
                return response; // Hit cache
            }
            return fetch(e.request).then((fetchResponse) => {
                // Return if not valid
                if (!fetchResponse || fetchResponse.status !== 200 || fetchResponse.type !== 'basic') {
                    return fetchResponse;
                }

                // NIE cachuj plików binarnych które mogą być błędnie zwrócone jako HTML
                const contentType = fetchResponse.headers.get('content-type') || '';
                if (contentType.includes('text/html') && e.request.url.match(/\.(wasm|js|json)$/)) {
                    console.warn('[SW] Suspicious response for', e.request.url, '- skipping cache');
                    return fetchResponse;
                }

                // Clone response to cache it dynamically
                const responseToCache = fetchResponse.clone();
                caches.open(cacheName).then((cache) => {
                    cache.put(e.request, responseToCache);
                });

                return fetchResponse;
            }).catch(err => {
                console.error('[SW] Dynamic Fetch Failed:', err);
                // Can return an offline fallback page here if desired
            });
        })
    ));
});

// SKIP_WAITING: użytkownik kliknął „Zaktualizuj”. Ta wersja staje się zatwierdzona (także gdy worker już działa,
// bo iOS włączył go sam), potem przejmuje kontrolę. STAN: strona pyta, czy podajemy starszą, zatwierdzoną wersję.
self.addEventListener('message', (event) => {
    const keep = (p) => { if (event.waitUntil) event.waitUntil(p); return p; };
    if (event.data === 'SKIP_WAITING') {
        keep(writeApproved(CACHE_NAME).catch(() => {}).then(() => self.skipWaiting()));
    } else if (event.data === 'STAN') {
        const port = event.ports && event.ports[0];
        keep(servingCache().then((serving) => { if (port) port.postMessage({ serving, current: CACHE_NAME }); }));
    }
});
