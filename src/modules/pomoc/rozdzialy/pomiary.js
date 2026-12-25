// Rozdział pomocy: Pomiary i analizy. Obrazy w img/pomoc/.

const zrzut = (plik, opis, podpis) => ({ typ: 'obraz', obraz: { plik, opis, ...(podpis ? { podpis } : {}) } });

export default {
    id: 'pomiary',
    tytul: 'Pomiary i analizy',
    opis: 'Pomiary ciała, wykresy siły i sylwetki, regeneracja i Analizy AI',
    ikona: 'ruler',
    sciezka: 'Menu → kafelki „Pomiary”, „Analiza” i „Analizy AI”',
    wstep: [
        { typ: 'akapit', tekst: 'Postępy śledzisz na trzech ekranach dostępnych z Menu: **Pomiary** (waga, obwody i zdjęcia sylwetki), **Analiza** (wykresy siły, sylwetki i regeneracji) oraz **Analizy AI** (raporty przygotowane przez trenera Edwarda).' },
        { typ: 'akapit', tekst: 'Ekrany **Pomiary** i **Analiza** działają w pełni bez internetu i bez wersji PRO. Wersja PRO (albo 7-dniowy okres próbny liczony od pierwszego uruchomienia aplikacji) jest potrzebna dopiero do generowania nowych raportów w **Analizy AI**. W wersji testowej tworzenie raportów jest wyłączone.' }
    ],
    sekcje: [
        {
            id: 'pomiary-dodaj',
            tytul: 'Dodaj pomiar ciała i zdjęcie',
            bloki: [
                { typ: 'kroki', kroki: [
                    { tekst: 'Na ekranie Menu dotknij kafelka **Pomiary**. Otworzy się ekran **Pomiary ciała**.' },
                    { tekst: 'Sprawdź **Data pomiaru** (domyślnie dziś) i wybierz **Płeć**: **Mężczyzna** albo **Kobieta**. Płeć jest potrzebna do liczenia tkanki tłuszczowej (BF%), wskaźnika WHR oraz celu kalorii w Diecie.' },
                    { tekst: 'Wpisz **Waga (kg)** (pole wymagane) oraz **Wzrost (cm)**.' },
                    { tekst: 'Opcjonalnie uzupełnij sekcję **Obwody (cm)**: **Klatka**, **Talia**, **Biodra**, **Udo**, **Biceps**, **Szyja**. Do wyliczenia BF% wzorem US Navy potrzebne są wzrost, talia i szyja, a u kobiet także biodra.' },
                    { tekst: 'Jeśli masz wynik z badania (np. kalipera albo analizatora składu ciała), wpisz go w polu **BF z badania (%)** — ma pierwszeństwo przed liczeniem z obwodów.' },
                    { tekst: 'Opcjonalnie dotknij **Zdjęcie sylwetki**, żeby dodać zdjęcie z aparatu lub galerii. Pod przyciskami pojawi się jego podgląd.' },
                    { tekst: 'Dotknij **Zapisz pomiary**.', obraz: { plik: 'pomiary-01-formularz.webp', opis: 'Formularz Pomiary ciała z datą, płcią, wagą, wzrostem, obwodami i zaznaczonym przyciskiem Zapisz pomiary', podpis: 'Formularz pomiarów ciała' } }
                ] },
                { typ: 'ramka', rodzaj: 'wskazowka', tekst: 'Nie musisz wpisywać wzrostu ani wszystkich obwodów przy każdym ważeniu. Analiza bierze najnowszą zapisaną wartość każdego pola osobno.' }
            ]
        },
        {
            id: 'pomiary-historia',
            tytul: 'Historia pomiarów: popraw i klonuj',
            bloki: [
                { typ: 'akapit', tekst: 'Pod formularzem znajduje się **Historia pomiarów**. Każdy wpis pokazuje datę, wagę, wyliczony **BF%** (gdy starcza danych), wpisane obwody oraz miniaturę zdjęcia sylwetki.' },
                zrzut('pomiary-02-historia.webp', 'Lista Historia pomiarów z wpisami, obwodami, BF procent, miniaturą zdjęcia i zaznaczonymi ikonami edycji, klonowania i usuwania', 'Historia pomiarów z akcjami'),
                { typ: 'akapit', tekst: '**Popraw istniejący pomiar:**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Przy wybranym wpisie dotknij ołówka (**Edytuj pomiar**). Dane trafią do formularza na górze, a przycisk zapisu zmieni się na **Aktualizuj**.' },
                    { tekst: 'Popraw wybrane pola i dotknij **Aktualizuj**.' }
                ] },
                { typ: 'akapit', tekst: '**Dodaj nowy pomiar na podstawie poprzedniego:**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Przy starszym wpisie dotknij dwóch kartek (**Klonuj pomiar**). Formularz wczyta te same wymiary z dzisiejszą datą.' },
                    { tekst: 'Popraw tylko to, co się zmieniło (np. wagę lub talię), i dotknij **Zapisz pomiary**.' }
                ] },
                { typ: 'akapit', tekst: '**Usuń pomiar:**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Przy wpisie dotknij kosza (**Usuń pomiar**).' },
                    { tekst: 'Potwierdź usunięcie w oknie dialogowym.' }
                ] }
            ]
        },
        {
            id: 'analiza-sila',
            tytul: 'Analiza progresu: zakładka Siła',
            bloki: [
                { typ: 'akapit', tekst: 'Ekran **Analiza progresu** ma trzy zakładki: **Siła**, **Sylwetka** i **Regeneracja**. W zakładce **Siła** widzisz:' },
                { typ: 'lista', punkty: [
                    'cztery kafelki: **Treningów**, **Spalone**, **Tonaż żelastwa** (objętość z ciężarów) i **Tonaż ciała** (szacowana objętość ćwiczeń z masą własnego ciała);',
                    'podsumowanie bieżącego miesiąca;',
                    'wykres słupkowy i listę **Ostatnie … sesji** z podziałem na **Siłowe**, **Cardio** i **Zajęcia**.'
                ] },
                { typ: 'kroki', kroki: [
                    { tekst: 'Na ekranie Menu dotknij kafelka **Analiza**.' },
                    { tekst: 'W wierszu **Tonaż za okres:** dotknij wybranego okresu (**Dziś**, **Tydzień**, **Miesiąc**, **3 mies.**, **Rok** albo **Wszystko**), żeby przeliczyć kafelki **Tonaż żelastwa** i **Tonaż ciała**.', obraz: { plik: 'pomiary-03-sila.webp', opis: 'Ekran Analiza progresu w zakładce Siła z kafelkami statystyk i zaznaczonym filtrem Tonaż za okres', podpis: 'Zakładka Siła i filtr tonażu' } },
                    { tekst: 'Dotknij ikony informacji przy kafelku **Tonaż żelastwa** albo **Tonaż ciała**, żeby przeczytać, jak aplikacja je liczy.' }
                ] }
            ]
        },
        {
            id: 'rekordy-wykres',
            tytul: 'Rekordy siłowe i wykres ćwiczenia',
            bloki: [
                { typ: 'akapit', tekst: 'Niżej w zakładce **Siła** znajduje się sekcja **Twoje rekordy siłowe** z czterema najlepszymi wynikami. Obok najlepszej serii widać **Szacunek 1RM** (teoretyczny ciężar na jedno powtórzenie ze wzoru Epleya).' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij **Czym jest 1RM?**, żeby otworzyć objaśnienie wzoru i dowiedzieć się, dlaczego liczy tylko serie do 10 powtórzeń.' },
                    { tekst: 'Dotknij **Udostępnij rekordy**, żeby utworzyć gotową grafikę z rekordami i wysłać ją dalej.' }
                ] },
                { typ: 'akapit', tekst: '**Sprawdź postęp wybranego ćwiczenia na wykresie:**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Przewiń do karty **Śledzenie progresu: wybierz ćwiczenie**.' },
                    { tekst: 'Wybierz ćwiczenie z listy. Zobaczysz wykres najcięższej serii w kolejnych treningach (do 12 ostatnich sesji).' },
                    { tekst: 'Dotknij dowolnego punktu na wykresie, żeby pod spodem zobaczyć dokładną datę, ciężar i liczbę powtórzeń.', obraz: { plik: 'pomiary-04-rekordy.webp', opis: 'Sekcja Twoje rekordy siłowe z zaznaczonym przyciskiem Czym jest 1RM oraz wykres postępu wybranego ćwiczenia', podpis: 'Rekordy 1RM i wykres ćwiczenia' } }
                ] }
            ]
        },
        {
            id: 'analiza-sylwetka',
            tytul: 'Zakładka Sylwetka: BF%, FFMI i WHR',
            bloki: [
                { typ: 'akapit', tekst: 'W zakładce **Sylwetka** widać analizę Twoich pomiarów ciała:' },
                { typ: 'lista', punkty: [
                    '**Pomiary pod kontrolą**: ile dni minęło od ostatniego pomiaru i za ile dni wypada następny (według odstępu ustawionego w Profilu);',
                    '**Szacunkowy BF%** (albo **BF% z badania**): procent tkanki tłuszczowej z kategorią dla Twojej płci i wieku;',
                    '**FFMI (Index Beztłuszczowy)**: wskaźnik masy mięśniowej niezależny od wzrostu;',
                    '**WHR (Talia-Biodra)**: stosunek obwodu talii do bioder z oceną ryzyka według progów WHO.'
                ] },
                zrzut('pomiary-05-sylwetka.webp', 'Zakładka Sylwetka z kartą Pomiary pod kontrolą oraz kafelkami Szacunkowy BF procent, FFMI i WHR z zaznaczoną ikoną informacji', 'Zakładka Sylwetka i wskaźniki'),
                { typ: 'akapit', tekst: 'Jeśli w pomiarach brakuje płci, wzrostu lub potrzebnych obwodów, zamiast wskaźnika pojawi się karta **Brak danych BF%** z listą brakujących pól.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Na górze ekranu **Analiza progresu** dotknij zakładki **Sylwetka**.' },
                    { tekst: 'Dotknij ikony informacji w rogu kafelka **BF%**, **FFMI** albo **WHR**, żeby otworzyć okno z opisem i piramidą norm — Twoja warstwa jest oznaczona napisem **Twój wynik**.', obraz: { plik: 'pomiary-06-piramida.webp', opis: 'Okno objaśnienia BF procent z pięciowarstwową piramidą norm i wyróżnionym napisem Twój wynik', podpis: 'Piramida norm BF%' } },
                    { tekst: 'Jeśli chcesz od razu zapisać nowe wymiary, dotknij **Dodaj pomiar** na karcie **Pomiary pod kontrolą**.' },
                    { tekst: 'Na wykresie **BF% w czasie** dotknij wybranego punktu, żeby odczytać datę i wynik; poniżej możesz dotknąć **Udostępnij progres**, żeby wysłać grafikę z postępem.' }
                ] },
                { typ: 'akapit', tekst: 'Wykres **BF% w czasie** oraz przycisk **Udostępnij progres** pojawiają się od dwóch pomiarów z wyliczonym BF%. Karta **Zmiany (od pierwszego wpisu)** ze zmianami wagi i obwodów pojawia się już od dwóch dowolnych pomiarów i nie wymaga BF%. Kolor zmian zależy od Twojego celu diety (redukcja, masa albo utrzymanie).' },
                zrzut('pomiary-07-zmiany.webp', 'Wykres BF procent w czasie, przycisk Udostępnij progres i karta Zmiany od pierwszego wpisu', 'Wykres BF% i zmiany od pierwszego wpisu')
            ]
        },
        {
            id: 'analiza-regeneracja',
            tytul: 'Zakładka Regeneracja i atlas mięśni',
            bloki: [
                { typ: 'akapit', tekst: 'Zakładka **Regeneracja** sprawdza ostatnie treningi (na ekranie jest opis „z ostatnich 48 godzin”; ponieważ treningi zapisują samą datę bez godziny, w praktyce obejmuje to dziś i wczoraj) i pokazuje stan sześciu partii: **Klatka Piersiowa**, **Plecy**, **Nogi**, **Barki**, **Ramiona** i **Brzuch**.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Na górze ekranu **Analiza progresu** dotknij zakładki **Regeneracja**.' },
                    { tekst: 'Sprawdź status sześciu partii oraz podpowiedź **Edward:** na dole karty.', obraz: { plik: 'pomiary-08-regeneracja.webp', opis: 'Zakładka Regeneracja i atlas mięśni z oznaczeniem partii jako Zmęczone lub Gotowe oraz podpowiedzią Edwarda', podpis: 'Regeneracja i atlas mięśni' } }
                ] },
                { typ: 'lista', punkty: [
                    '**Zmęczone**: partia pracowała dziś albo wczoraj i potrzebuje odpoczynku.',
                    '**Gotowe**: partia jest wypoczęta i można ją dziś trenować.'
                ] },
                { typ: 'akapit', tekst: 'Podpowiedź podpisana **Edward:** na dole karty to stały komunikat z wbudowanych reguł aplikacji — działa bez AI i bez internetu.' }
            ]
        },
        {
            id: 'analizy-ai',
            tytul: 'Analizy AI (PRO)',
            bloki: [
                { typ: 'ramka', rodzaj: 'uwaga', tekst: '**Funkcje AI są jeszcze w testach i na razie nie są dostępne dla wszystkich.** Nowych raportów na razie nie utworzysz, ale zapisane wcześniej możesz czytać. Opis poniżej dotyczy działającego AI.' },
                { typ: 'akapit', tekst: 'Na górze ekranu **Analizy AI** widać dwa kafelki: **7 dni — Analiza tygodniowa** i **30 dni — Analiza miesięczna**, a pod nimi **Historia analiz** pogrupowana według roku i miesiąca.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Na ekranie Menu dotknij kafelka **Analizy AI** (z plakietką PRO).', obraz: { plik: 'pomiary-09-ai-ekran.webp', opis: 'Ekran Analizy AI PRO z kafelkami 7 dni i 30 dni oraz sekcją Historia analiz z przyciskami Czytaj i Usuń', podpis: 'Ekran Analizy AI i historia raportów' } },
                    { tekst: 'W sekcji **Historia analiz** rozwiń wybrany rok i miesiąc, potem dotknij **Czytaj**, żeby otworzyć zapisany raport, albo **Usuń**, żeby go skasować.' }
                ] },
                { typ: 'akapit', tekst: '**Co widzi użytkownik bez PRO:** sam ekran **Analizy AI** otwiera się normalnie i możesz w nim czytać wcześniej zapisane raporty (np. z 7-dniowego okresu próbnego liczonego od pierwszego uruchomienia aplikacji). Gdy jednak po końcu okresu próbnego dotkniesz **Analiza tygodniowa** albo **Analiza miesięczna**, otworzy się okno **Wersja Heavy** z przyciskiem **Wesprzyj projekt**, polem **Masz już hasło ze wsparcia?** i przyciskiem **Odblokuj**.' },
                zrzut('pomiary-10-ai-pro.webp', 'Okno Wersja Heavy wyświetlane po końcu okresu próbnego z przyciskiem Wesprzyj projekt oraz polem hasła i przyciskiem Odblokuj', 'Okno Wersja Heavy bez dostępu PRO')
            ]
        },
        {
            id: 'analizy-ai-wywiad',
            tytul: 'Wywiad i gotowy raport AI',
            bloki: [
                { typ: 'akapit', tekst: 'W okresie próbnym (7 dni od pierwszego uruchomienia aplikacji) albo z aktywną wersją PRO wygenerujesz raport w kilku krokach. Jeśli płeć nie była jeszcze potwierdzona, przed wywiadem pojawi się jednorazowe okno jej sprawdzenia (**Zgadza się** albo **Zmień**).' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij **Zrób analizę** na kaflu **7 dni** (Analiza tygodniowa) albo **30 dni** (Analiza miesięczna).' },
                    { tekst: 'W arkuszu **Wywiad trenera Edwarda** ustaw **Średni sen na dobę** (przyciski minus i plus co 0,5 h), wybierz **Twój staż treningowy** oraz **Główny cel sylwetkowy**.' },
                    { tekst: 'Dotknij **Generuj analizę**.', obraz: { plik: 'pomiary-11-ai-wywiad.webp', opis: 'Arkusz Wywiad trenera Edwarda ze średnim snem, stażem treningowym, celem sylwetkowym i zaznaczonym przyciskiem Generuj analizę', podpis: 'Wywiad przed wygenerowaniem analizy' } }
                ] },
                { typ: 'ramka', rodzaj: 'uwaga', tekst: 'Dotknięcie **Generuj analizę** zapisuje wybrany staż w Profilu, a jeśli zmienisz żeton celu — także nowy cel w Diecie, co zmienia wyliczony cel kalorii i makroskładników.' },
                { typ: 'akapit', tekst: 'Jeśli w wybranym okresie (7 lub 30 dni) nie masz żadnego zapisanego treningu, pojawi się okno **Brak danych do analizy** — najpierw zapisz co najmniej jeden trening. Przy pierwszym wysłaniu danych aplikacja poprosi o zgodę w oknie **Funkcje AI**. Możesz wysłać do AI 20 zapytań dziennie. Gdy limit albo wspólna darmowa pula się wyczerpie, zobaczysz komunikat, a AI wróci następnego dnia. Raport traktuj jako sugestię. Ocena diety będzie dokładniejsza, gdy przy posiłkach podajesz gramaturę.' },
                { typ: 'akapit', tekst: '**Zapisz plan z raportu albo pobierz tekst:**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'W czytniku gotowego raportu przewiń na dół i dotknij **Zapisz proponowany trening jako szablon**.', obraz: { plik: 'pomiary-12-ai-raport.webp', opis: 'Czytnik raportu analizy AI z treścią podsumowania, dopiskiem o sztucznej inteligencji i zaznaczonymi przyciskami Zapisz proponowany trening jako szablon oraz Raport TXT', podpis: 'Czytnik gotowego raportu AI' } },
                    { tekst: 'Wpisz albo zatwierdź nazwę nowego planu. Aplikacja przeniesie z raportu ćwiczenia z seriami, powtórzeniami i ciężarem (gdy w raporcie nie ma listy ćwiczeń, zobaczysz komunikat). Zapisany szablon przejrzyj i popraw w zakładce Trening. Zanim zaczniesz, skonsultuj plan z profesjonalnym trenerem.' },
                    { tekst: 'Żeby zapisać treść raportu jako plik tekstowy, dotknij **Raport TXT**; żeby wyjść z czytnika, dotknij **Wróć do aplikacji**.' }
                ] },
                { typ: 'ramka', rodzaj: 'prywatnosc', tekst: 'Analiza AI wymaga internetu i wysyła na serwer w Cloudflare, gdzie działa model AI Gemma, szczegóły z wybranego okresu: każdy trening z ćwiczeniami i seriami, każdy posiłek z nazwą i makro, 5 ostatnich pomiarów, wskaźniki BF%, FFMI i WHR, płeć, wiek, nazwy zapisanych szablonów treningowych, sen, staż, cel, dzienne cele kalorii i makro z Diety oraz fragmenty do 4 poprzednich analiz. Według dokumentacji Cloudflare te dane nie służą do trenowania modeli AI. Imię, nazwisko, dane kontaktowe, zdjęcia sylwetki, nick, awatar ani dane klientów ze Strefy trenera nie są wysyłane.' }
            ]
        }
    ],
    pytania: [
        { p: 'Dlaczego w zakładce Sylwetka widzę „Brak danych BF%”?', o: 'Do wyliczenia BF% wzorem US Navy aplikacja potrzebuje płci, wzrostu, obwodu talii i szyi, a u kobiet dodatkowo obwodu bioder. Możesz też wpisać gotowy wynik z badania w polu **BF z badania (%)**.' },
        { p: 'Czy muszę wpisywać wzrost przy każdym pomiarze wagi?', o: 'Nie. Wystarczy wpisać wzrost raz — analiza zawsze bierze najnowszą znaną wartość każdego pola osobno.' },
        { p: 'Nie mam wersji PRO. Z których funkcji mogę korzystać?', o: 'Bez PRO i bez internetu działa cały ekran **Pomiary** oraz cały ekran **Analiza** (**Siła**, **Sylwetka**, **Regeneracja**). Wersja PRO (po 7-dniowym okresie próbnym liczonym od pierwszego uruchomienia aplikacji) jest potrzebna tylko do generowania nowych raportów w **Analizy AI**.' },
        { p: 'Dlaczego moje serie po 15 powtórzeń nie pojawiają się w rekordach 1RM?', o: 'Wzór Epleya mocno zawyża wynik przy długich seriach, dlatego aplikacja szacuje 1RM wyłącznie z serii do 10 powtórzeń.' },
        { p: 'Skąd zakładka Regeneracja wie, które mięśnie są zmęczone?', o: 'Sprawdza treningi zapisane dziś i wczoraj (zarówno z zakładki Trening, jak i z Zeszytu) i oznacza zaangażowane partie według wbudowanych reguł — bez AI i bez internetu.' }
    ]
};
