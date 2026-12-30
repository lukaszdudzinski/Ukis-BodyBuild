// Rozdział pomocy: Profil i wygląd. Obrazy w img/pomoc/.

const zrzut = (plik, opis, podpis) => ({ typ: 'obraz', obraz: { plik, opis, ...(podpis ? { podpis } : {}) } });

export default {
    id: 'profil',
    tytul: 'Profil i wygląd',
    opis: 'Twoje dane, awatar, odznaki, przełączniki, motywy kolorów i tapety',
    ikona: 'user',
    sciezka: 'Dolny pasek → Profil (albo awatar w lewym górnym rogu Menu)',
    wstep: [
        { typ: 'akapit', tekst: 'W **Profilu** ustawiasz swój nick, awatar, staż treningowy, odstęp pomiarów, cel kaloryczny oraz przełączniki aplikacji. Stąd wejdziesz też do **Wyglądu**, gdzie zmienisz motyw kolorów i tło aplikacji.' },
        { typ: 'akapit', tekst: 'Kopia zapasowa i narzędzia naprawcze są w zakładce **Serwis** (ikona klucza na dolnym pasku). Tam jest też przycisk **Usuń wszystkie moje dane**.' }
    ],
    sekcje: [
        {
            id: 'profil-ekran',
            tytul: 'Ekran Profil i status wersji',
            bloki: [
                { typ: 'kroki', kroki: [
                    { tekst: 'Na dolnym pasku dotknij ikony postaci (**Profil**) albo dotknij swojego awatara w lewym górnym rogu ekranu Menu.' },
                    { tekst: 'Na górze zobaczysz kartę użytkownika z awatarem, nickiem, stażem i liczbą zdobytych odznak (oraz plakietką **Wersja PRO aktywna**, jeśli masz pełny dostęp).', obraz: { plik: 'profil-01-ekran.webp', opis: 'Góra ekranu Profil z kartą użytkownika, paskiem stanu wersji i listą ustawień profilu', podpis: 'Ekran Profil' } }
                ] },
                { typ: 'akapit', tekst: 'Pod kartą widać pasek stanu wersji aplikacji:' },
                { typ: 'lista', punkty: [
                    '**Okres próbny AI**: pokazuje liczbę pozostałych dni (7 dni liczy się od pierwszego uruchomienia aplikacji) oraz przycisk **Odblokuj PRO**;',
                    '**Aplikacja Light**: gdy okres próbny się skończył, również z przyciskiem **Odblokuj PRO**;',
                    '**Wersja PRO aktywna**: wszystkie funkcje AI są odblokowane.'
                ] },
                { typ: 'akapit', tekst: '**Odblokuj wersję PRO hasłem ze wsparcia:**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Na pasku pod kartą użytkownika dotknij **Odblokuj PRO** — otworzy się okno **Wersja Heavy**.' },
                    { tekst: 'Wpisz hasło w polu **Masz już hasło ze wsparcia?** i dotknij **Odblokuj**.' }
                ] }
            ]
        },
        {
            id: 'awatar-nick',
            tytul: 'Awatar, nick i staż treningowy',
            bloki: [
                { typ: 'akapit', tekst: 'Rozwijane wiersze na liście (**Zdjęcie i sylwetka awatara**, **Nick**, **Staż treningowy**, **Przypomnienie o pomiarach**) otwierają się na miejscu i zapisują zmiany od razu, bez przycisku „Zapisz”. Osobno działają **Odznaki** (otwiera ekran Odznaki), **Wygląd: motyw i tapeta** (otwiera ekran Wygląd) oraz **Cel kaloryczny** (otwiera okno z przyciskiem **Zapisz ustawienia**).' },
                { typ: 'akapit', tekst: '**Zmień zdjęcie albo sylwetkę awatara:**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij wiersza **Zdjęcie i sylwetka awatara**, żeby go rozwinąć.' },
                    { tekst: 'Dotknij **Zmień zdjęcie** i wybierz własne zdjęcie z telefonu.', obraz: { plik: 'profil-02-awatar-nick.webp', opis: 'Rozwinięte wiersze Zdjęcie i sylwetka awatara oraz Nick w Profilu z zaznaczonym przyciskiem Zmień zdjęcie', podpis: 'Edycja awatara i nicku' } },
                    { tekst: 'Jeśli nie masz zdjęcia, w polu **Sylwetka awatara** wybierz **Automatycznie** (dopasowuje obrazek po imieniu), **Mężczyzna** albo **Kobieta**. Jawny wybór **Mężczyzna** albo **Kobieta** służy też jako zapasowa płeć dla celu kalorii, BF%, WHR i AI, gdy w Pomiarach nie ustawiłeś płci — opcja **Automatycznie** tego nie robi.' }
                ] },
                { typ: 'akapit', tekst: '**Zmień nick:**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij wiersza **Nick**.' },
                    { tekst: 'Wpisz imię albo pseudonim w polu **Twój nick** — zmiana zapisuje się od razu i pojawia w powitaniu na ekranie Menu.' }
                ] },
                { typ: 'akapit', tekst: '**Ustaw staż treningowy:**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij wiersza **Staż treningowy**.' },
                    { tekst: 'Wybierz z listy **0-6 miesięcy (Początkujący)**, **1-3 lata (Średniozaawansowany)** albo **3+ lat (Zaawansowany)**. Ten wybór trafia też do Analiz AI, żeby Trener Edward mógł dobrać objętość i ćwiczenia.' }
                ] },
                { typ: 'ramka', rodzaj: 'prywatnosc', tekst: 'Nick i zdjęcie awatara zapisują się w pamięci telefonu oraz w tworzonej przez Ciebie kopii zapasowej. **Staż treningowy** jest wysyłany przy generowaniu Analiz AI.' }
            ]
        },
        {
            id: 'odznaki',
            tytul: 'Odznaki i wyzwania miesiąca',
            bloki: [
                { typ: 'kroki', kroki: [
                    { tekst: 'W Profilu dotknij wiersza **Odznaki**. Zdobyte medale są kolorowe, pozostałe szare.', obraz: { plik: 'profil-03-odznaki.webp', opis: 'Ekran Odznaki z kartą wyzwań miesiąca, dwoma paskami postępu i medalami', podpis: 'Ekran Odznaki' } },
                    { tekst: 'Dotknij medalu, żeby zobaczyć, za co jest i kiedy został zdobyty.' },
                    { tekst: 'Dotknij **Pochwal się odznaką**, żeby zrobić obrazek na post albo relację. **Pochwal się odznakami** na dole ekranu robi obrazek ze wszystkimi osiągnięciami naraz.' }
                ] },
                { typ: 'akapit', tekst: '**Wyzwania miesiąca.** Co miesiąc czeka jeden medal i dwa wyzwania. Jedno wykonane daje srebrny medal, oba złoty:' },
                { typ: 'lista', punkty: [
                    '**Treningi w miesiącu**: od 8 do 20. Liczba zależy od tego, ile było treningów w ostatnich trzech miesiącach;',
                    '**Maszyna miesiąca**: cardio przez 6 dni w miesiącu, po 10, 15 albo 20 minut. Na SkiErgu i schodach zawsze 10 minut. Minuty z jednego dnia sumują się.'
                ] },
                { typ: 'akapit', tekst: 'Nie masz tej maszyny? Wybierz inną z listy pod paskami. Cel nie zmienia się w trakcie miesiąca, a zdobyty medal zostaje na zawsze. Liczą się treningi z zakładki **Trening** i z **Zeszytu**, w których jest wynik: powtórzenia albo czas cardio.' },
                { typ: 'akapit', tekst: '**Osiągnięcia:**' },
                { typ: 'lista', punkty: [
                    '**Klub 100**: co najmniej 100 kg w jednej serii dowolnego ćwiczenia;',
                    '**Król Objętości**: ponad 10 000 kg na jednym treningu;',
                    '**Dyscyplina**: treningi przez 3 dni pod rząd;',
                    '**Żelazna Wola**: 5 treningów w jednym tygodniu, od poniedziałku do niedzieli.'
                ] },
                { typ: 'akapit', tekst: '**Rekordy cardio** pokazują najdłuższą sesję na każdej maszynie, od 10 minut. Gdy pobijesz rekord, liczba na medalu rośnie.' },
                { typ: 'akapit', tekst: 'Nowa odznaka pokazuje się w okienku na dole ekranu po zakończeniu treningu, a za treningi z **Zeszytu** po wyjściu z Zeszytu albo po wejściu do Profilu. Dotknij okienka, żeby od razu ją otworzyć.' }
            ]
        },
        {
            id: 'odznaki-pomiary-cel',
            tytul: 'Pomiary i cel kaloryczny',
            bloki: [
                { typ: 'akapit', tekst: '**Ustaw odstęp pomiarów:**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij wiersza **Przypomnienie o pomiarach**.' },
                    { tekst: 'Wybierz odstęp (**Tydzień (7 dni)**, **Dwa tygodnie (14 dni)**, **Miesiąc (30 dni)** albo **Wyłączone**). Aplikacja nie wysyła powiadomień ani nie pokazuje banerów — to ustawienie zmienia wyłącznie odliczanie dni na karcie **Pomiary pod kontrolą** w **Analiza → Sylwetka**.' }
                ] },
                { typ: 'akapit', tekst: '**Zmień cel kaloryczny z Profilu:**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij wiersza **Cel kaloryczny** — otworzy się to samo okno, co koło zębate na ekranie Dieta.' },
                    { tekst: 'Ustaw aktywność, cel, rok urodzenia lub własną liczbę kalorii i dotknij **Zapisz ustawienia**.' }
                ] }
            ]
        },
        {
            id: 'przelaczniki',
            tytul: 'Przełączniki w Profilu',
            bloki: [
                { typ: 'akapit', tekst: 'Pod listą ustawień znajduje się karta przełączników:' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Przewiń ekran Profil do karty z przełącznikami.', obraz: { plik: 'profil-04-przelaczniki.webp', opis: 'Karta przełączników w Profilu z zaznaczonym przełącznikiem Efekt szkła Liquid Glass', podpis: 'Przełączniki w Profilu' } },
                    { tekst: 'Dotknij przełącznika **Efekt szkła (Liquid Glass)**, jeśli chcesz wyłączyć półprzezroczyste karty i przejść na pełne, ciemne tło kart (wyższy kontrast i mniejsze obciążenie starszego telefonu).' },
                    { tekst: 'Dotknij przełącznika **Jestem trenerem**, jeśli chcesz pokazać na ekranie Menu kafelek **Strefa trenera** (osobne, szyfrowane miejsce na dane klientów; samo włączenie przełącznika nie tworzy jeszcze sejfu ani konta).' }
                ] }
            ]
        },
        {
            id: 'pomoc-zaawansowane',
            tytul: 'Pomoc, nowości i Zaawansowane',
            bloki: [
                { typ: 'akapit', tekst: 'W dolnej części Profilu widać kartę z trzema skrótami:' },
                { typ: 'lista', punkty: [
                    '**Pomoc**: otwiera spis instrukcji krok po kroku;',
                    '**Co nowego w aplikacji**: otwiera listę zmian z ostatnich wydań;',
                    '**Zobacz ponownie powitanie**: uruchamia jeszcze raz okno powitania Edwarda, w którym możesz zmienić imię.'
                ] },
                { typ: 'akapit', tekst: '**Cofnij zgodę na AI albo ustaw własny serwer AI:**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Na dole Profilu dotknij wiersza **Zaawansowane**, żeby go rozwinąć.', obraz: { plik: 'profil-05-pomoc-zaaw.webp', opis: 'Sekcja Pomoc oraz rozwinięta sekcja Zaawansowane z adresem serwera AI i zaznaczonym przyciskiem Cofnij zgodę na AI', podpis: 'Pomoc i ustawienia zaawansowane' } },
                    { tekst: 'Żeby wycofać zgodę na wysyłanie danych do AI, dotknij **Cofnij zgodę na AI**. Cofnięcie działa od razu — przed kolejnym zapytaniem aplikacja zapyta o zgodę ponownie.' },
                    { tekst: 'Pole **Kod dostępu do AI** zostaw puste. Funkcje AI są jeszcze w testach, a kod włącza je tylko na wybranych telefonach.' },
                    { tekst: 'Pole **Adres serwera AI** zostaw puste, żeby aplikacja używała domyślnego serwera w Cloudflare; wpisz adres tylko wtedy, gdy korzystasz z własnego serwera.' }
                ] },
                { typ: 'akapit', tekst: 'Na samym dole ekranu Profil widać aktualny wariant i numer wersji aplikacji.' }
            ]
        },
        {
            id: 'wyglad-motyw',
            tytul: 'Wygląd: motyw kolorów',
            bloki: [
                { typ: 'kroki', kroki: [
                    { tekst: 'W Profilu dotknij wiersza **Wygląd: motyw i tapeta**. Wiersz pokazuje po prawej nazwę aktualnego motywu.' },
                    { tekst: 'W części **Motyw kolorów** dotknij jednego z trzech ciemnych motywów: **Czerwony żar** (domyślny), **Grafit i granat** (spokojny) albo **Czerń i pomarańcz** (energetyczny).', obraz: { plik: 'profil-06-wyglad-motyw.webp', opis: 'Ekran Wygląd z sekcją Motyw kolorów i zaznaczonymi trzema kaflami motywów', podpis: 'Wybór motywu kolorów' } }
                ] },
                { typ: 'akapit', tekst: 'Nowe kolory włączają się od razu w całej aplikacji. Każdy motyw ma sprawdzony kontrast tekstu co najmniej 4,5 : 1.' }
            ]
        },
        {
            id: 'wyglad-tlo',
            tytul: 'Tło: poświata albo własna tapeta',
            bloki: [
                { typ: 'akapit', tekst: 'Pod motywami znajduje się sekcja **Tło** z dwiema zakładkami: **Poświata motywu** (gładkie tło w kolorach motywu) oraz **Własna tapeta**.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij zakładki **Własna tapeta**.' },
                    { tekst: 'Wybierz jedną z czterech wbudowanych tapet (**Czerwona ilustracja**, **Sepia**, **Szara ilustracja**, **Siłownia czarno-biała**) albo dotknij **Wybierz zdjęcie**, żeby wgrać własne zdjęcie z telefonu (do 25 MB; po zapisaniu przycisk zmienia się na **Zmień zdjęcie**).', obraz: { plik: 'profil-07-wyglad-tapeta.webp', opis: 'Zakładka Własna tapeta z czterema miniaturami tapet wbudowanych, podglądem i zaznaczonym przyciskiem Wybierz zdjęcie', podpis: 'Tapety wbudowane i własne zdjęcie' } },
                    { tekst: 'Przesuń suwak **Przyciemnienie tapety**, żeby dobrać jasność tła pod kartami.' },
                    { tekst: 'Przesuń suwak **Rozmycie tapety**, wybierając **brak**, **małe**, **średnie** albo **duże**.', obraz: { plik: 'profil-08-wyglad-suwaki.webp', opis: 'Karta suwaków Przyciemnienie tapety i Rozmycie tapety z informacją o minimalnym przyciemnieniu dla czytelności tekstu', podpis: 'Przyciemnienie i rozmycie tapety' } }
                ] },
                { typ: 'akapit', tekst: '**Wyłącz albo usuń tapetę:**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij zakładki **Poświata motywu**, żeby wrócić do gładkiego tła w kolorach motywu, albo dotknij **Usuń tapetę**.' },
                    { tekst: 'Jeśli masz zapisane własne zdjęcie i aktywną tapetę wbudowaną, dotknij **Usuń własne zdjęcie**, żeby skasować je z telefonu.' }
                ] },
                { typ: 'ramka', rodzaj: 'wskazowka', tekst: 'Suwak **Przyciemnienie tapety** nie zejdzie poniżej bezpiecznego progu (co najmniej 45 %, a przy jasnych zdjęciach wyżej) — dzięki temu tekst w aplikacji pozostaje czytelny.' },
                { typ: 'ramka', rodzaj: 'prywatnosc', tekst: 'Własne zdjęcie ustawione jako tapeta zostaje wyłącznie na tym telefonie.' }
            ]
        }
    ],
    pytania: [
        { p: 'Nie widzę przycisku „Zapisz” w Profilu ani w Wyglądzie. Czy zmiany się zapisały?', o: 'Tak — rozwijane pola w Profilu, przełączniki oraz ustawienia w Wyglądzie zapisują się od razu. Wyjątkiem jest okno **Cel kaloryczny**, które zapisuje zmiany dopiero po dotknięciu **Zapisz ustawienia**.' },
        { p: 'Dlaczego nie mogę zmniejszyć przyciemnienia tapety do zera?', o: 'Aplikacja automatycznie pilnuje minimalnego przyciemnienia dla wybranego zdjęcia, żeby przy jasnym tle napisy nie przestały być czytelne.' },
        { p: 'Czy w aplikacji jest jasny motyw?', o: 'Nie. Aplikacja używa ciemnych motywów; do wyboru są **Czerwony żar**, **Grafit i granat** oraz **Czerń i pomarańcz**.' },
        { p: 'Czy zdjęcie awatara albo tapety jest wysyłane do internetu?', o: 'Same pliki zostają w pamięci telefonu (oraz w pliku kopii zapasowej, gdy ją eksportujesz). Nie ma ich też na obrazkach, które udostępniasz z aplikacji.' },
        { p: 'Gdzie znajdę kopię zapasową swoich danych?', o: 'Kopia zapasowa znajduje się w zakładce **Serwis** (ikona klucza na dolnym pasku), nie w Profilu. Kopia obejmuje wszystkie dane, także zdjęcia.' },
        { p: 'Jak zmienić stare nazwy ćwiczeń na nazwy z Katalogu?', o: 'W zakładce **Serwis** dotknij najpierw **Utwórz kopię**, a potem **Wykonaj Mapowanie Ćwiczeń**. Przy każdej nazwie wybierz odpowiednik z listy i dotknij **Zapisz zmiany do bazy**. Zmieniają się tylko nazwy: serie, ciężary i wpisy w Zeszycie zostają.' },
        { p: 'Jak usunąć wszystkie swoje dane z telefonu?', o: 'W zakładce **Serwis** przewiń na sam dół i dotknij **Usuń wszystkie moje dane**. Aplikacja dwa razy zapyta o potwierdzenie, a w drugim oknie trzeba wpisać słowo USUŃ. Znikną treningi, pomiary, dieta, zdjęcia, Zeszyt, Strefa trenera z klientami i ustawienia. Tego nie da się cofnąć, więc jeśli chcesz coś zachować, najpierw zrób kopię zapasową.' }
    ]
};
