/**
 * Uki's BodyBuild: start aplikacji (klasyczny skrypt w <head>, nie moduł).
 * Zastępuje dawny przełącznik wyglądów (spec 11 pkt 4): zostały tylko funkcje potrzebne oknom startowym.
 */
(function () {
    const UkiAppStart = {
        // Aplikacja uruchomiona jako zainstalowana (PWA z ekranu początkowego). W zwykłej karcie przeglądarki
        // index.html pokazuje stronę z instrukcją instalacji, więc okna startowe aplikacji się nie pokazują.
        // navigator.webdriver: testy automatyczne działają jak aplikacja (tak samo jak w index.html).
        isAppMode: function () {
            try {
                return window.matchMedia('(display-mode: standalone)').matches
                    || window.navigator.standalone === true
                    || navigator.webdriver === true
                    || document.referrer.indexOf('android-app://') === 0;
            } catch (e) {
                return true;
            }
        },

        // Nowa instalacja: nikt tu jeszcze nie przeszedł powitania Edwarda ani nie widział żadnej wersji.
        isFreshInstall: function () {
            try {
                return localStorage.getItem('tutorial_global_v22') !== 'true'
                    && localStorage.getItem('uki-bodybuild-last-version') === null;
            } catch (e) {
                return false;
            }
        },

        // Okno akceptacji regulaminu (src/modules/ui/regulamin.js) jest pierwsze: powitanie Edwarda, „Co nowego?”
        // i dalsze okna startowe czekają na akceptację. Bez niego cb biegnie od razu.
        czekaNaRegulamin: false,
        whenWelcomeClosed: function (cb) {
            if (UkiAppStart.czekaNaRegulamin) {
                document.addEventListener('regulaminZaakceptowany', function () { cb(); }, { once: true });
            } else {
                cb();
            }
        }
    };

    window.UkiAppStart = UkiAppStart;
})();
