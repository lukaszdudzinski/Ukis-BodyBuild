// Rozdział pomocy: Trening. Nazwy przycisków z TrainingUI.js, TrainingComponent.js, TemplateBuilderUI.js, HistoryUI.js; obrazy w img/pomoc/.

export default {
    id: 'trening',
    tytul: 'Trening',
    opis: 'Kalendarz, sesja, serie, szablony planów i historia',
    ikona: 'dumbbell',
    sciezka: 'Dolny pasek → Trening',
    wstep: [
        { typ: 'akapit', tekst: 'Zakładka **Trening** to miejsce, w którym planujesz dni treningowe i prowadzisz sesje: dopisujesz ćwiczenia, serie, ciężary i powtórzenia. Po zakończeniu trening zapisuje się w kalendarzu i w Historii.' },
        { typ: 'akapit', tekst: 'Wszystko zapisuje się w Twoim telefonie. Trwająca sesja ma też szkic, który wraca, gdy aplikacja zostanie zamknięta.' }
    ],
    sekcje: [
        {
            id: 'kalendarz',
            tytul: 'Kalendarz',
            bloki: [
                { typ: 'akapit', tekst: 'Na górze zakładki Trening widzisz kalendarz miesiąca. Strzałki przy nazwie miesiąca przesuwają go o miesiąc wstecz albo do przodu.' },
                { typ: 'obraz', obraz: { plik: 'trening-01-kalendarz.webp', opis: 'Kalendarz Grudzień 2026 z zaznaczonym dniem wykonanym, zaplanowanym i dzisiejszym oraz legendą', podpis: 'Kalendarz w zakładce Trening' } },
                { typ: 'akapit', tekst: 'Legenda pod kalendarzem mówi, co znaczą oznaczenia dni:' },
                { typ: 'lista', punkty: [
                    '**Wykonany**: tego dnia zapisałeś trening (czerwone pole);',
                    '**Zaplanowany**: dzień z planu, który jeszcze przed Tobą (obwódka);',
                    '**Pominięty**: dzień z planu, który pominąłeś albo przełożyłeś (szare pole).'
                ] },
                { typ: 'akapit', tekst: 'Dotknij dowolnego dnia. Pod kalendarzem pojawi się karta tego dnia z datą i napisem o stanie: **Zaplanowano**, **Wykonano**, **Pominięto** albo **Przełożono**. Dzień bez planu i bez treningu nie ma napisu.' },
                { typ: 'ramka', rodzaj: 'wskazowka', tekst: 'Dni z planu pojawiają się w kalendarzu po wybraniu dni tygodnia w oknie **Szablony** (patrz niżej, „Szablony planów”).' }
            ]
        },
        {
            id: 'plan-dnia',
            tytul: 'Plan dnia: rozpocznij, przełóż, pomiń, przywróć',
            bloki: [
                { typ: 'akapit', tekst: 'Gdy wybrany dzień ma plan, karta dnia pokazuje nazwę szablonu, rodzaj treningu i liczbę ćwiczeń.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij dnia z planem w kalendarzu.' },
                    { tekst: 'Dotknij **Rozpocznij plan**, żeby zacząć sesję z ćwiczeniami z szablonu. To samo zrobi czerwony przycisk **ROZPOCZNIJ** na Menu w karcie „Twój trening”.' },
                    { tekst: 'Nie możesz dziś trenować? Dotknij **Przełóż na jutro**, a trening przeniesie się na następny dzień. Albo dotknij **Pomiń dzień**, jeśli planu tego dnia nie robisz wcale.', obraz: { plik: 'trening-02-plan-dnia.webp', opis: 'Karta dnia z napisem Zaplanowano, przyciskiem Rozpocznij plan oraz przyciskami Przełóż na jutro i Pomiń dzień', podpis: 'Karta dnia z planem' } }
                ] },
                { typ: 'akapit', tekst: 'Po przełożeniu na dole ekranu pojawia się komunikat, np. „Trening przełożony na jutro (sobota 5 grudnia)”. Na karcie jutrzejszego dnia widać dopisek „Przełożony z dnia: …”.' },
                { typ: 'akapit', tekst: '**Jutro też masz trening?** Aplikacja zapyta „Jutro masz już trening” i da wybór:' },
                { typ: 'lista', punkty: [
                    '**Zostaw oba**: jutro będą dwa treningi;',
                    '**Tylko przełożony**: jutro zostanie tylko przełożony trening;',
                    '**Anuluj**: nic się nie zmieni.'
                ] },
                { typ: 'akapit', tekst: '**Pomyliłeś się?** Wybierz dzień pominięty albo przełożony. Karta dnia pokaże napis **Pominięto** albo **Przełożono** i przycisk **Przywróć trening**.' },
                { typ: 'obraz', obraz: { plik: 'trening-03-przywroc.webp', opis: 'Karta dnia z napisem Pominięto i przyciskiem Przywróć trening', podpis: 'Przywróć trening' } },
                { typ: 'akapit', tekst: 'Dotknij **Przywróć trening**, a dzień znów będzie zaplanowany. Jeśli trening był przełożony, zniknie też z następnego dnia.' }
            ]
        },
        {
            id: 'start',
            tytul: 'Zacznij trening: pusta sesja, szablon albo kopia',
            bloki: [
                { typ: 'akapit', tekst: 'Na karcie dnia, pod planem, są trzy przyciski do rozpoczęcia sesji. Sesja zawsze dostaje datę wybranego dnia.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Wybierz dzień w kalendarzu.' },
                    { tekst: 'Dotknij **+ Nowa sesja**, żeby zacząć od zera. Albo dotknij **Szablony** i wybierz gotowy plan (patrz „Szablony planów”).', obraz: { plik: 'trening-04-nowa-sesja.webp', opis: 'Karta dnia bez planu z przyciskami Nowa sesja, Szablony i Skopiuj', podpis: 'Przyciski startu sesji' } },
                    { tekst: 'Chcesz powtórzyć któryś z ostatnich treningów? Dotknij **Skopiuj**, rozwiń trening ze strzałki i dotknij **Skopiuj do tego dnia**. Kopiują się nazwa, ćwiczenia i serie. Czas i dane z zegarka nie.' }
                ] },
                { typ: 'akapit', tekst: 'Na ekranie sesji u góry widzisz stoper **Czas trwania**. Pod nim wpisz **Nazwa treningu** i wybierz rodzaj:' },
                { typ: 'lista', punkty: [
                    '**Siłowy**: dopisujesz ćwiczenia i serie (opis w następnych sekcjach);',
                    '**Cardio**: wpisz tylko nazwę i czas;',
                    '**Zajęcia**: wybierz zajęcia z listy **Wybierz zajęcia…** (np. Tabata, HYROX albo Rowery / Spinning) albo **Własne (wpisz poniżej)**. Przy Własnych pojawi się okno, w którym wpiszesz nazwę zajęć.'
                ] },
                { typ: 'akapit', tekst: 'Na dole są przyciski **Pauza** (po dotknięciu zmienia się w **Wznów**) i **Zakończ**.' },
                { typ: 'kroki', od: 4, kroki: [
                    { tekst: 'Chcesz wpisać czas sam, bo zapomniałeś włączyć stoper? Dotknij ikony zegara w prawym górnym rogu (**Wpisz czas ręcznie**). W polu **Czas treningu** wpisz godziny i minuty. Przy zapisie ten czas zastąpi stoper.', obraz: { plik: 'trening-05-sesja.webp', opis: 'Ekran sesji z polem Czas treningu, nazwą treningu, rodzajami Siłowy, Cardio i Zajęcia, kartą ćwiczenia i paskiem Pauza i Zakończ', podpis: 'Ekran sesji treningu' } }
                ] },
                { typ: 'ramka', rodzaj: 'wskazowka', tekst: 'Strzałka **Wróć** w lewym górnym rogu zabiera Cię na Menu, ale sesja trwa dalej. Wejdź w **Trening**, a wrócisz do niej.' }
            ]
        },
        {
            id: 'cwiczenia',
            tytul: 'Dodaj ćwiczenia i katalog',
            bloki: [
                { typ: 'akapit', tekst: 'Przy sesji siłowej każde ćwiczenie to osobna karta z nazwą, przyciskami i seriami. Ćwiczenie cardio ma zamiast serii czas.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij **+ Dodaj ćwiczenie**. Pojawi się nowa karta.' },
                    { tekst: 'Wpisz nazwę ćwiczenia albo dotknij **Katalog**. Katalog to pełny ekran z listą gotowych ćwiczeń. Przy rodzaju **Cardio** i **Zajęcia** otwiera się od razu na ich grupie.' },
                    { tekst: 'W katalogu wybierz partię ciała (np. **Klatka**, **Plecy**, **Barki**) albo wpisz nazwę w polu **Szukaj ćwiczenia…**. Wyniki szukania pokazują też partię ciała.', obraz: { plik: 'trening-06-katalog.webp', opis: 'Katalog ćwiczeń z wpisanym słowem wyciskanie, partiami ciała i listą wyników', podpis: 'Katalog ćwiczeń z wyszukiwaniem' } },
                    { tekst: 'Dotknij ćwiczenia z listy. Jego nazwa wpisze się na kartę.' }
                ] },
                { typ: 'akapit', tekst: 'Nie ma Twojego ćwiczenia? Na dole katalogu wpisz nazwę w polu **Własna nazwa…** i dotknij **Dodaj**. Własne ćwiczenia zapamiętują się. Przy następnym razie znajdziesz je w partii **Własne**.' },
                { typ: 'akapit', tekst: 'Na karcie ćwiczenia są jeszcze:' },
                { typ: 'lista', punkty: [
                    'przycisk z rodzajem (**Siłowy**): każde dotknięcie zmienia go na **Cardio**, **Zajęcia** i z powrotem. Ćwiczenie cardio ma pola minut i sekund oraz przycisk **Stoper**;',
                    'ikona aparatu: dodaje zdjęcie do treningu (więcej w sekcji „Zdjęcia, zegarek i plan z sesji”);',
                    'czerwony kosz: usuwa ćwiczenie po potwierdzeniu.'
                ] },
                { typ: 'akapit', tekst: '**Ćwiczenie cardio w sesji siłowej.** Wybierz ćwiczenie w **Katalogu** w grupie **Cardio** (albo dodaj tam własną nazwę zaczynającą się od „Cardio”), a karta sama pokaże czas. Gdy nazwę wpiszesz ręcznie na karcie, zmień rodzaj przyciskiem na **Cardio**. Wpisz minuty i sekundy albo dotknij **Stoper**. **Stop** wpisuje czas, a **Dalej** dolicza do niego. Czas wczytany z szablonu jest gotowy w polach, a **Stoper** liczy od zera. **Zakończ** sam zatrzymuje włączony stoper i zapisuje czas. Gdy pole czasu ma złą liczbę, **Zakończ** nie zapisze treningu i pokaże, które ćwiczenie poprawić. Więcej o stoperze w rozdziale „Zeszyt”, sekcja „Cardio: czas i stoper”.' }
            ]
        },
        {
            id: 'serie',
            tytul: 'Serie, dropsety i superserie',
            bloki: [
                { typ: 'kroki', kroki: [
                    { tekst: 'Na karcie ćwiczenia dotknij czerwonego przycisku **+ Seria**. Pojawi się wiersz serii.' },
                    { tekst: 'Wiersz czytasz jak w Zeszycie: numer serii, powtórzenia, „×”, ciężar, „kg”. W pierwszym polu wpisz liczbę powtórzeń, w drugim ciężar w **kg** (może być z ułamkiem, np. 62,5).' },
                    { tekst: 'Zrobiłeś serię? Dotknij kółka po lewej stronie wiersza. Zaznaczy się na czerwono. Następna niezaznaczona seria jest podświetlona jako bieżąca.' },
                    { tekst: 'Pomyliłeś się? Dotknij **×** po prawej, żeby usunąć serię.', obraz: { plik: 'trening-07-serie.webp', opis: 'Karta ćwiczenia z trzema seriami, w tym jedną odhaczoną i jednym dropsetem oznaczonym literą D, oraz przyciskami Seria, Dropset i Superseria', podpis: 'Karta ćwiczenia z seriami' } }
                ] },
                { typ: 'akapit', tekst: 'Pod nazwą ćwiczenia aplikacja liczy serie, np. „2 serie”, a gdy masz historię tego ćwiczenia, dopisuje „rekord 1RM ok. 82 kg”. Gdy pobijesz swój rekord, przy serii pojawi się napis **rekord**.' },
                { typ: 'akapit', tekst: '**Dropset** to dodatkowa seria z mniejszym ciężarem zaraz po serii głównej. Dotknij **Dropset**, a wiersz dostanie literę **D** zamiast numeru. Dropset nie liczy się do liczby serii.' },
                { typ: 'akapit', tekst: '**Kopiuj z poprzedniej serii**: zaznacz to pole, a każda nowa seria zacznie się od ciężaru i powtórzeń poprzedniej. Bez zaznaczenia nowa seria jest pusta.' },
                { typ: 'akapit', tekst: '**Superseria** to dwa ćwiczenia robione jedno po drugim, bez przerwy. Dotknij **Superseria** na karcie ćwiczenia. Karta dostanie znaczek **Superseria** i drugie ćwiczenie pod spodem. Wybierz mu nazwę i dodaj serie tak samo jak wyżej.' },
                { typ: 'obraz', obraz: { plik: 'trening-08-superseria.webp', opis: 'Karta Superseria z dwoma ćwiczeniami: Wyciskanie sztangi na ławce płaskiej i Wiosłowanie sztangą, każde z seriami', podpis: 'Superseria z dwoma ćwiczeniami' } },
                { typ: 'akapit', tekst: 'Żeby usunąć całą superserię, dotknij czerwonego kosza w prawym górnym rogu jej karty.' }
            ]
        },
        {
            id: 'wiecej',
            tytul: 'Zdjęcia, zegarek i plan z sesji',
            bloki: [
                { typ: 'akapit', tekst: 'Na pasku akcji na dole ekranu sesji jest przycisk z trzema kropkami. Rozwija on dodatkowe opcje.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij przycisku z trzema kropkami (**Więcej: zdjęcia, smartwatch, zapisz jako plan, Edward**).' },
                    { tekst: '**Załącz zdjęcia z treningu**: dodaj zdjęcie, np. maszyny albo swojej formy. Możesz dodać najwyżej 3 zdjęcia. Każde ma krzyżyk do usunięcia. Zdjęcie dodasz też ikoną aparatu na karcie ćwiczenia.' },
                    { tekst: '**Dodaj dane ze smartwatcha**: wpisz **Kalorie (kcal)** i **Średnie tętno** z zegarka. Dane zapiszą się razem z treningiem i zobaczysz je w Historii.', obraz: { plik: 'trening-09-wiecej.webp', opis: 'Rozwinięty pasek Więcej z opcjami zdjęcia, dane ze smartwatcha z polami Kalorie i Średnie tętno, zapisz jako plan treningowy i zapytaj Edwarda', podpis: 'Opcje w przycisku Więcej' } },
                    { tekst: '**Zapisz jako plan treningowy**: wpisz nazwę, a sesja zapisze się jako szablon. Znajdziesz go potem w oknie **Szablony**.' }
                ] },
                { typ: 'akapit', tekst: 'Czwarta opcja, **Zapytaj Edwarda**, otwiera czat z trenerem Edwardem. Funkcje AI są jeszcze w testach i na razie nie są dostępne dla wszystkich, więc bez kodu dostępu zobaczysz tylko tę informację.' },
                { typ: 'ramka', rodzaj: 'wskazowka', tekst: 'Aplikacja sama nie łączy się z zegarkiem. Kalorie i tętno przepisujesz ręcznie.' }
            ]
        },
        {
            id: 'zakonczenie',
            tytul: 'Zakończ i zapisz trening',
            bloki: [
                { typ: 'kroki', kroki: [
                    { tekst: 'Gdy skończysz, dotknij czerwonego przycisku **Zakończ**.' },
                    { tekst: 'Potwierdź pytanie „Czy na pewno chcesz zakończyć i zapisać ten trening?”.' },
                    { tekst: 'Na dole pojawi się komunikat **Trening zapisany.** Wrócisz do kalendarza, a ten dzień będzie miał czerwone pole.' }
                ] },
                { typ: 'akapit', tekst: 'Ćwiczenia bez nazwy, bez serii i bez czasu nie zapisują się. Jeśli zaczynałeś z szablonu, aplikacja zapyta, czy zapisać zmiany (ćwiczenia, serie, ciężary) z powrotem do szablonu. Dla planu od trenera zapisują się tylko dodane i usunięte ćwiczenia.' },
                { typ: 'akapit', tekst: '**Zapisany trening na karcie dnia.** Wybierz dzień z czerwonym polem. Pod nazwą treningu zobaczysz czas i liczbę ćwiczeń oraz trzy przyciski:' },
                { typ: 'lista', punkty: [
                    '**Podgląd**: pokazuje ćwiczenia i serie;',
                    '**Kontynuuj**: otwiera trening do dopisania ćwiczeń albo poprawek, a potem znów **Zakończ**;',
                    '**Usuń**: kasuje trening po potwierdzeniu „Czy na pewno chcesz bezpowrotnie usunąć ten trening?”.'
                ] },
                { typ: 'ramka', rodzaj: 'uwaga', tekst: 'Usunięty trening znika na stałe. Aplikacja nie ma kosza. Jeśli chcesz mieć kopię, najpierw użyj **Eksportuj** w Historii.' },
                { typ: 'ramka', rodzaj: 'wskazowka', tekst: 'Jeśli aplikacja zamknie się w trakcie sesji, po ponownym uruchomieniu zapyta „Wykryto niezapisany trening”. Wybierz OK, a sesja wróci (zatrzymana, dotknij **Wznów**). Anuluj usuwa szkic.' }
            ]
        },
        {
            id: 'szablony',
            tytul: 'Szablony planów i dni Pn–Nd',
            bloki: [
                { typ: 'akapit', tekst: 'Szablon to zapisany plan treningu: ćwiczenia z seriami, a przy cardio z czasem. Dzięki niemu nie wpisujesz wszystkiego od nowa, a przypisany do dni tygodnia pojawia się sam w kalendarzu.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'W zakładce Trening dotknij **Szablony**. Otworzy się okno **Szablony planów**.' },
                    { tekst: 'Przy szablonie dotknij dni, w które robisz ten trening (**Pn**, **Wt**, **Śr**, **Cz**, **Pt**, **So**, **Nd**). Zaznaczone dni są czerwone. Dotknięcie jeszcze raz wyłącza dzień.', obraz: { plik: 'trening-10-szablony.webp', opis: 'Okno Szablony planów z dwoma szablonami, przyciskami dni od Pn do Nd i przyciskiem Wybierz', podpis: 'Okno Szablony planów' } },
                    { tekst: 'Dotknij **Wybierz**, żeby od razu zacząć sesję z tego szablonu.' }
                ] },
                { typ: 'akapit', tekst: 'Na karcie szablonu są też:' },
                { typ: 'lista', punkty: [
                    '**Edytuj**: otwiera szablon w kreatorze;',
                    'ikona strzałki w górę (**Eksportuj szablon**): zapisuje szablon do pliku;',
                    'czerwony kosz (**Usuń szablon**): usuwa szablon po potwierdzeniu. Znikają też jego dni z kalendarza;',
                    'ikona pobierania w prawym górnym rogu (**Wczytaj plan z pliku (np. od trenera)**): wczytuje plan z pliku, np. od trenera. Zalecenia trenera pojawią się na karcie **Zalecenia od trenera**, a w trakcie treningu z planu nad ćwiczeniami jest też karta **Rozgrzewka**. Jeśli jej nie widzisz, a trener ją zaplanował, wczytaj plik jeszcze raz i wybierz **Zastąp**.'
                ] },
                { typ: 'akapit', tekst: 'Trener może zaplanować inny ciężar w każdej serii, np. 30, 35 i 40 kg, a także dropset. Po wczytaniu planu serie mają te ciężary, a spadki dropsetu są oznaczone literą **D**. Jeśli trener wpisał ciężar serii, aplikacja go nie zmienia. Serie bez ciężaru w planie dostają ciężar z Twojego ostatniego treningu.' },
                { typ: 'akapit', tekst: 'Zamknij okno strzałką **Wróć**. Dni zaznaczone w oknie od razu widać w kalendarzu.' },
                { typ: 'akapit', tekst: 'Szablon możesz też zapisać z trwającej sesji (**Zapisz jako plan treningowy** w **Więcej**) albo z Historii (**Jako szablon**).' }
            ]
        },
        {
            id: 'kreator',
            tytul: 'Kreator szablonów',
            bloki: [
                { typ: 'akapit', tekst: 'Kreator pozwala ułożyć plan bez trenowania. Otwórz go przyciskiem **+ Nowy szablon w kreatorze** na dole okna **Szablony planów**.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'W polu **Nazwa planu (np. Push dół)** wpisz nazwę.' },
                    { tekst: 'Dotknij **Dodaj** przy napisie „Twoje ćwiczenia”. Otworzy się **Baza ćwiczeń**. Wyszukaj ćwiczenie w polu **Szukaj ćwiczenia...** i dotknij go. Możesz też wpisać **Własna nazwa...**, przełączyć rodzaj przyciskiem obok (kolejne dotknięcia: **Siłowe**, **Cardio**, **Zajęcia**) i dotknąć **Dodaj**. Ćwiczenie z grupy Cardio (także własna nazwa zaczynająca się od „Cardio”) dodaje się od razu jako **Cardio**.' },
                    { tekst: 'Zaznacz ćwiczenia, którym chcesz ustawić serie (nowe są zaznaczone same, oprócz rodzaju **Cardio**). W karcie **Zastosuj do zaznaczonych** wpisz liczbę serii (**Serie**), powtórzenia (**Powt.**) i ciężar (**Kg**), a potem dotknij **Ustaw**.', obraz: { plik: 'trening-11-kreator.webp', opis: 'Kreator szablonów z nazwą planu, kartą Zastosuj do zaznaczonych z polami Serie, Powt. i Kg oraz listą ćwiczeń z ustawionymi seriami', podpis: 'Kreator szablonów' } },
                    { tekst: 'Dotknij **Zapisz** w prawym górnym rogu. Na dole pojawi się komunikat, że szablon czeka w oknie **Szablony**.' }
                ] },
                { typ: 'akapit', tekst: 'Kilka podpowiedzi do pól:' },
                { typ: 'lista', punkty: [
                    'Przecinki tworzą piramidę. Wpisz w **Powt.** 12,10,8, a trzy serie dostaną po kolei 12, 10 i 8 powtórzeń.',
                    'Żetony **Siła**, **Moc**, **Wytrzymałość** i **Hipertrofia** tylko podpowiadają liczbę powtórzeń dla celu. Możesz ją zmienić.',
                    'Strzałki **W górę** i **W dół** przy ćwiczeniu zmieniają kolejność. **Usuń** (krzyżyk) wyrzuca je z planu.',
                    '**Superseria** (np. w szablonie zapisanym z treningu) to jedna pozycja z listą swoich ćwiczeń. Możesz ją przestawić albo usunąć, ale serii w jej środku kreator nie zmienia.'
                ] },
                { typ: 'ramka', rodzaj: 'uwaga', tekst: 'Każde ćwiczenie w szablonie musi mieć serie. Wyjątkiem jest rodzaj **Cardio**: ma czas zamiast serii. Jeśli innemu ćwiczeniu brakuje serii, aplikacja nie zapisze szablonu i je wskaże.' }
            ]
        },
        {
            id: 'historia',
            tytul: 'Historia treningów i udostępnianie',
            bloki: [
                { typ: 'akapit', tekst: 'Historia ma osobny kafel na Menu: **Historia**. Treningi są ułożone od najnowszego i pogrupowane w miesiące.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Na Menu dotknij kafla **Historia**.' },
                    { tekst: 'Dotknij wiersza treningu, żeby go rozwinąć. Zobaczysz **Czas**, **Serie**, **Objętość** (suma ciężar razy powtórzenia), **kcal** (z zegarka, jeśli je wpisałeś) i listę ćwiczeń z seriami.', obraz: { plik: 'trening-12-historia.webp', opis: 'Rozwinięty trening w Historii ze statystykami Czas, Serie, Objętość i kcal, listą ćwiczeń oraz przyciskami Udostępnij, Eksportuj i Jako szablon', podpis: 'Trening w Historii' } },
                    { tekst: 'Dotknij **Udostępnij**, żeby zrobić obrazek z tym treningiem. Dalsze kroki są w części **Udostępnianie osiągnięć** niżej.' }
                ] },
                { typ: 'lista', punkty: [
                    '**Eksportuj**: zapisuje ten jeden trening do pliku. Plik wczytasz na drugim telefonie przyciskiem **Importuj** w nagłówku Historii;',
                    '**Jako szablon**: tworzy z treningu szablon planu (podajesz jego nazwę);',
                    '**Importuj**: wczytuje plik z pojedynczym treningiem (po potwierdzeniu).'
                ] },
                { typ: 'akapit', tekst: 'Treningu nie usuwasz w Historii. Zrobisz to w zakładce Trening, na karcie dnia (przycisk **Usuń**).' }
            ]
        },
        {
            id: 'udostepnianie',
            tytul: 'Udostępnianie osiągnięć',
            bloki: [
                { typ: 'akapit', tekst: 'Z treningu, rekordu, podsumowania okresu albo odznaki zrobisz gotowy obrazek na Instagram lub do wysłania znajomym. Kolory obrazka są takie jak w Twoim motywie.' },
                { typ: 'lista', punkty: [
                    '**Trening**: Historia, rozwinięty trening, przycisk **Udostępnij**;',
                    '**Rekord**: Raport Progresu, zakładka **Siła**, przycisk **Udostępnij rekordy**;',
                    '**Podsumowanie** miesiąca, kwartału, półrocza albo roku: Raport Progresu, zakładka **Siła**, przycisk **Udostępnij podsumowanie**;',
                    '**Odznaki**: Profil, wiersz **Odznaki**, dotknij medalu i wybierz **Pochwal się odznaką**.'
                ] },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij jednego z tych przycisków. Otworzy się arkusz z podglądem obrazka.', obraz: { plik: 'trening-13-udostepnij.webp', opis: 'Arkusz Udostępnij trening z podglądem obrazka, wyborem szablonu i formatu, przyciskiem Dodaj zdjęcie i zaznaczonym przyciskiem Udostępnij', podpis: 'Arkusz udostępniania' } },
                    { tekst: 'Wybierz wygląd: **Kartka**, **Polaroid** albo **Plakat**. Widać tylko te, które pasują do tego, co udostępniasz.' },
                    { tekst: 'Wybierz **Post** (obrazek na profil) albo **Relacja** (na cały ekran telefonu, także do rolki). W Instagramie wybierz to samo, bo inaczej utnie boki obrazka.' },
                    { tekst: 'Jeśli chcesz, dotknij **Dodaj zdjęcie** i wybierz własne. W podsumowaniu zmieszczą się trzy. Bez zdjęcia obrazek ma tło z siłowni.' },
                    { tekst: 'Dotknij **Udostępnij** i wybierz aplikację w oknie telefonu. Gdy telefon nie ma takiego okna, zobaczysz przycisk **Pobierz obrazek**.' }
                ] },
                { typ: 'ramka', rodzaj: 'prywatnosc', tekst: 'Obrazek powstaje w telefonie. Aplikacja nie zapisuje Twoich zdjęć i nigdzie ich nie wysyła: obrazek trafia tylko tam, gdzie go udostępnisz. Nie ma na nim nicka, wagi ani pomiarów ciała.' }
            ]
        }
    ],
    pytania: [
        { p: 'Jak wpisywać ciężar przy podciąganiu na maszynie z odciążeniem?', o: 'Wpisz kilogramy ustawione na stosie. Ten ciężar pomaga, więcej kilogramów znaczy łatwiej. Dlatego aplikacja nie liczy tu rekordów, a w tonażu odejmuje odciążenie od Twojej wagi. Postęp to coraz mniejsze odciążenie. Seria bez wpisanych kilogramów nie liczy się do Postępów klienta. Gdy podciągasz się bez pomocy maszyny, wybierz zwykłe **Podciąganie**.' },
        {
            p: 'Zapisałem trening w złym dniu. Jak go przenieść?',
            o: 'Treningu nie da się przestawić na inny dzień. Wybierz właściwy dzień w kalendarzu, dotknij **Skopiuj**, rozwiń trening i dotknij **Skopiuj do tego dnia**. Skopiują się ćwiczenia i serie, ale nie czas ani dane z zegarka. Potem w złym dniu dotknij **Usuń**. Na liście do skopiowania jest 5 ostatnich treningów, bez kartek Zeszytu.'
        },
        {
            p: 'Zapomniałem włączyć stoper. Jak ustawić czas treningu?',
            o: 'Na ekranie sesji dotknij ikony zegara w prawym górnym rogu (**Wpisz czas ręcznie**) i wpisz godziny oraz minuty. Przy zapisie ten czas zastąpi stoper.'
        },
        {
            p: 'Zamknąłem aplikację w trakcie treningu. Czy straciłem dane?',
            o: 'Nie. Sesja zapisuje szkic na bieżąco. Po ponownym uruchomieniu aplikacja zapyta o niezapisany trening. Wybierz OK, a sesja wróci zatrzymana. Dotknij **Wznów** i trenuj dalej.'
        },
        {
            p: 'Jak zrobić ćwiczenie na własnym ciężarze albo z gumą?',
            o: 'W katalogu są ćwiczenia z dopiskiem „Masa ciała” albo „Guma oporowa”. Wybierz takie ćwiczenie albo dodaj własne przyciskiem **Dodaj**, np. „Pompki z gumą”. Przy serii wpisz powtórzenia, a w polu **kg** ciężar dodatkowy (dla własnego ciężaru zostaw puste albo wpisz 0).'
        },
        {
            p: 'Plan na dziś zniknął z kalendarza. Co się stało?',
            o: 'Pewnie pominąłeś albo przełożyłeś ten dzień. Dotknij go w kalendarzu i wybierz **Przywróć trening**. Sprawdź też, czy w oknie **Szablony** dni tygodnia przy szablonie są nadal zaznaczone.'
        }
    ]
};
