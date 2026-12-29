// Rozdział pomocy: Zeszyt. Obrazy w img/pomoc/.

const zrzut = (plik, opis, podpis) => ({ typ: 'obraz', obraz: { plik, opis, ...(podpis ? { podpis } : {}) } });

export default {
    id: 'zeszyt',
    tytul: 'Zeszyt',
    opis: 'Prosty zapis treningu, jak w papierowym zeszycie',
    ikona: 'notebook',
    sciezka: 'Dolny pasek → ikona zeszytu (trzecia od lewej)',
    wstep: [
        { typ: 'akapit', tekst: 'Zeszyt to kartka na każdy dzień. Wpisujesz ćwiczenia, a przy nich serie: ile powtórzeń i ile kilogramów. Przy cardio zamiast serii wpisujesz czas. Nic więcej.' },
        { typ: 'akapit', tekst: 'Zakładka **Trening** prowadzi Cię przez sesję. Zeszyt służy tylko do zapisywania, więc wpisujesz w nim trening w trakcie albo po fakcie.' }
    ],
    sekcje: [
        {
            id: 'kartka',
            tytul: 'Otwórz kartkę i wybierz dzień',
            bloki: [
                { typ: 'kroki', kroki: [
                    { tekst: 'Na dolnym pasku dotknij ikony zeszytu (trzecia od lewej). Opis tej ikony dla czytników ekranu brzmi „Zeszyt”.', obraz: { plik: 'zeszyt-01-pasek.webp', opis: 'Dolny pasek aplikacji z podświetloną ikoną zeszytu', podpis: 'Ikona Zeszytu na dolnym pasku' } },
                    { tekst: 'Zobaczysz kartkę w kratkę z dzisiejszą datą, np. „Piątek, 4 grudnia · dziś”. Przy pustej kartce aplikacja pisze: „Zapisz dzisiejszy trening: dodaj pierwsze ćwiczenie.”', obraz: { plik: 'zeszyt-02-pusta.webp', opis: 'Pusta kartka Zeszytu z przyciskami plus ćwiczenie i plus SS oraz kołem zębatym', podpis: 'Pusta kartka na dziś' } }
                ] },
                { typ: 'akapit', tekst: '**Inny dzień.** Strzałki po bokach daty przenoszą o jeden dzień do tyłu albo do przodu. Gdy dotkniesz samej daty, otworzy się wybór dnia z kalendarza. Możesz więc dopisać trening z wczoraj albo sprzed tygodnia.' },
                zrzut('zeszyt-03-dzien.webp', 'Nagłówek Zeszytu ze strzałkami zmiany dnia po bokach daty', 'Strzałki zmiany dnia'),
                { typ: 'akapit', tekst: 'Każdy dzień ma własną kartkę. Zeszyt otwiera się na dzisiejszej kartce.' }
            ]
        },
        {
            id: 'cwiczenie',
            tytul: 'Wpisz ćwiczenie',
            bloki: [
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij **+ ćwiczenie**. Pojawi się pole **Nazwa ćwiczenia**.' },
                    { tekst: 'Zacznij pisać nazwę, np. „przysi”. Pod polem pojawią się podpowiedzi.', obraz: { plik: 'zeszyt-04-podpowiedzi.webp', opis: 'Pole nazwy ćwiczenia z wpisanym tekstem przysi i listą podpowiedzi przysiadów', podpis: 'Podpowiedzi nazw ćwiczeń' } },
                    { tekst: 'Dotknij podpowiedzi. Ćwiczenie od razu trafia na kartkę. Możesz też dokończyć nazwę sam i zatwierdzić klawiszem Enter na klawiaturze.' }
                ] },
                { typ: 'akapit', tekst: '**Jak działają podpowiedzi:**' },
                { typ: 'lista', punkty: [
                    'Pokazuje się do 6 nazw.',
                    'Najpierw idą ćwiczenia, które już wpisywałeś (te robione najczęściej są wyżej), potem ćwiczenia z katalogu aplikacji.',
                    'Wystarczy dowolny kawałek nazwy. Polskie litery nie muszą się zgadzać: „lawka” znajdzie też „ławka”.',
                    'Szukać możesz też po nazwie angielskiej, np. „bench press”, albo po dawnej nazwie z katalogu. Aplikacja podpowie wtedy zwykłą nazwę.'
                ] },
                { typ: 'ramka', rodzaj: 'wskazowka', tekst: 'Podpowiedź nie jest obowiązkowa. Możesz wpisać własną nazwę, np. „Wiosło na linkach”. Wpisana nazwa też się zapisze.' },
                { typ: 'akapit', tekst: 'Jeśli wpiszesz ćwiczenie, które już jest na kartce, aplikacja nie zrobi drugiego. Doda kolejną serię do istniejącego. Przy cardio serii nie ma, więc tylko ustawi kursor w polu minut.' }
            ]
        },
        {
            id: 'serie',
            tytul: 'Wpisz serie',
            bloki: [
                { typ: 'akapit', tekst: 'Po dodaniu ćwiczenia aplikacja daje jeden wiersz serii i ustawia w nim kursor. Wiersz ma dwa pola: powtórzenia i ciężar w kilogramach. Ćwiczenie cardio ma zamiast tego czas (patrz „Cardio: czas i stoper”).' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Wpisz liczbę powtórzeń, np. 10. Enter przenosi do ciężaru.' },
                    { tekst: 'Wpisz ciężar, np. 60 albo 62,5. Przecinek i kropka działają tak samo.' },
                    { tekst: 'Dotknij **+ seria**, żeby dodać kolejny wiersz do ostatnio używanego ćwiczenia.', obraz: { plik: 'zeszyt-05-serie.webp', opis: 'Kartka z dwoma ćwiczeniami i czterema seriami, przycisk plus seria jest podświetlony', podpis: 'Kartka z seriami' } }
                ] },
                { typ: 'akapit', tekst: 'Nowa seria ma już wpisaną liczbę powtórzeń z poprzedniej. Zostaje Ci wpisać tylko ciężar. To możesz zmienić w ustawieniach (sekcja „Ustawienia Zeszytu”).' },
                { typ: 'akapit', tekst: '**Wyniki z ostatniego treningu.** Gdy ćwiczenie było już w którymś wcześniejszym treningu, pod jego nazwą pojawi się karta **Ostatnio**, domyślnie zwinięta do jednej linii, np. „Ostatnio · pon 7.12 · 7 serii”, z przyciskiem **Wpisz wszystkie** po prawej (na wąskim ekranie sam **Wpisz**). Dotknij tej linii (strzałka w dół), żeby rozwinąć kafelki, i dotknij jej ponownie, żeby je schować. Pod linią jest po jednym kafelku na każdą serię z ostatniego razu: nad wynikiem mała etykieta „1. seria”, pod nią powtórzenia × kilogramy, np. 15×80. Przy ćwiczeniu z masą ciała widać same powtórzenia. Przy cardio tej karty nie ma. W pustych polach kolejnych serii widać też szare, pochylone podpowiedzi z tej samej serii ostatniego treningu (np. 15 i 80). To tylko podpowiedź: nie zapisuje się i znika, gdy wpiszesz własną liczbę.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Rozwiń kartę i dotknij kafelka, żeby wpisać tę serię. Trafi do pierwszej pustej serii, a gdy pustej nie ma, aplikacja doda nowy wiersz. Kafelek zaświeci się na czerwono i dostanie znaczek zaznaczenia.', obraz: { plik: 'zeszyt-11-ostatnio.webp', opis: 'Ćwiczenie w Zeszycie z rozwiniętą kartą Ostatnio, jednym włączonym kafelkiem i drugim wierszem z szarą podpowiedzią z poprzedniego treningu', podpis: 'Wyniki z ostatniego treningu' } },
                    { tekst: 'Dotknij zapalonego kafelka jeszcze raz, a seria, którą wpisał, zostanie usunięta (także gdy ją po drodze poprawiłeś).' },
                    { tekst: 'Chcesz wpisać wszystko naraz? Dotknij **Wpisz wszystkie**. Przycisk działa także na zwiniętej karcie, a gdy wszystkie serie są już wpisane, zastępuje go napis „wpisane” z ptaszkiem. Żeby wyłączyć jedną serię, rozwiń kartę i dotknij jej kafelka jeszcze raz. Karta za każdym razem otwiera się zwinięta.' },
                    { tekst: 'Popraw to, co dziś zrobisz inaczej.' }
                ] },
                { typ: 'akapit', tekst: 'Kafelki wpisują tylko do pustych serii i niczego, co już wpisałeś, nie nadpisują. Zapalone kafelki zostają po ponownym otwarciu dnia, a serie dopisane ręcznie kafelków nie zapalają. Liczy się ostatni trening sprzed dnia otwartej kartki. W superserii tej karty na razie nie ma.' },
                { typ: 'akapit', tekst: '**Co się zapisze:**' },
                { typ: 'lista', punkty: [
                    'Powtórzenia: liczba od 1 do 999.',
                    'Ciężar: od 0 do 999,9 kg. Puste pole ciężaru zapisze się jako 0 kg.',
                    'Seria bez powtórzeń nie zapisze się. Traktujemy ją jak szkic.',
                    'Inne wartości (np. litery) aplikacja zignoruje.',
                    'Czas cardio: minuty i sekundy, także ze stopera.'
                ] },
                { typ: 'akapit', tekst: 'Przy każdym ćwiczeniu z seriami w lewym marginesie stoi napis **seria**, a pod nim numery 1, 2, 3. Przy cardio stoi tam **czas**. W superserii w marginesie jest **SS**.' }
            ]
        },
        {
            id: 'cardio',
            tytul: 'Cardio: czas i stoper',
            bloki: [
                { typ: 'akapit', tekst: 'Przy bieżni, orbitreku czy rowerze nie liczysz powtórzeń ani kilogramów. Ćwiczenie cardio ma jeden czas: minuty i sekundy.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij **+ ćwiczenie**, wpisz „cardio” i dotknij jednej z podpowiedzi.' },
                    { tekst: 'Wpisz minuty i sekundy. Albo dotknij **Stoper** i zacznij ćwiczyć.' },
                    { tekst: 'Po ćwiczeniu dotknij **Stop**. Czas sam wpisze się w pola.' },
                    { tekst: 'Robisz dalej? Dotknij **Dalej**. Stoper doliczy kolejne minuty do czasu, który już jest.' }
                ] },
                { typ: 'ramka', rodzaj: 'wskazowka', tekst: 'Stoper liczy dalej po zablokowaniu ekranu i po wyjściu z aplikacji. Naraz działa jeden stoper: gdy włączysz drugi, pierwszy się zatrzyma i zapisze swój czas. Dawne zapisy zostają bez zmian. Twoja własna nazwa zaczynająca się od „Cardio” też dostaje czas zamiast serii.' },
                { typ: 'lista', punkty: [
                    'Szare liczby w pustych polach to czas z ostatniego treningu. Gdy nie ma wcześniejszego czasu, widać 0 i 00. To tylko podpowiedź i sama się nie zapisuje.',
                    'Minuty to liczba od 0 do 999, sekundy od 0 do 59. Złe pole dostaje czerwoną obwódkę.',
                    'Czas możesz poprawić w polach. Stoper działał za długo? Dotknij **Stop** i wpisz właściwy czas.',
                    'W Twoim Zeszycie cardio bez czasu się nie zapisuje.',
                    'Cardio nie łączy się w superserię i nie ma przycisku **+ seria**.',
                    'Gdy ćwiczenie ma już wpisane serie, zmiana nazwy na cardio niczego nie kasuje i zostają serie.'
                ] }
            ]
        },
        {
            id: 'poprawki',
            tytul: 'Popraw albo usuń',
            bloki: [
                { typ: 'akapit', tekst: '**Zmiana liczby albo ciężaru:** dotknij pola i wpisz nową wartość. Zapisze się samo.' },
                { typ: 'akapit', tekst: '**Zmiana nazwy ćwiczenia:** dotknij nazwy. Otworzy się pole z nazwą. Popraw ją i zatwierdź Enterem albo dotknij podpowiedzi.' },
                { typ: 'akapit', tekst: '**Usunięcie serii:**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij małego kosza z prawej strony wiersza serii. Kosz zmieni się w czerwony, wypełniony przycisk, a wiersz zabarwi się na czerwono.', obraz: { plik: 'zeszyt-06-kosz.webp', opis: 'Wiersz serii z uzbrojonym koszem: czerwonym, wypełnionym przyciskiem', podpis: 'Kosz czeka na drugie dotknięcie' } },
                    { tekst: 'W ciągu 3 sekund dotknij czerwonego kosza jeszcze raz. Seria zniknie. Jeśli nie dotkniesz, kosz sam wraca do zwykłego i nic się nie stanie.' }
                ] },
                { typ: 'akapit', tekst: '**Usunięcie całego ćwiczenia** (z wszystkimi seriami albo z czasem cardio):' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Przytrzymaj nazwę ćwiczenia przez pół sekundy. Otworzy się menu.', obraz: { plik: 'zeszyt-07-menu.webp', opis: 'Menu po przytrzymaniu nazwy ćwiczenia z pozycjami Połącz z następnym w superserię, Zmień ćwiczenie i Usuń ćwiczenie', podpis: 'Menu po przytrzymaniu nazwy' } },
                    { tekst: 'Dotknij **Usuń ćwiczenie**. Otworzy się pole nazwy z przyciskiem **Na pewno usunąć?**.' },
                    { tekst: 'Dotknij **Na pewno usunąć?**. Ćwiczenie zniknie z kartki.' }
                ] },
                { typ: 'akapit', tekst: 'To samo zrobisz bez menu: dotknij nazwy ćwiczenia, a potem **Usuń** (dwa razy, tak samo jak wyżej). W menu jest też **Zmień ćwiczenie**.' },
                { typ: 'ramka', rodzaj: 'uwaga', tekst: 'Zeszyt nie ma przycisku „Cofnij”. Usunięte serie i ćwiczenia nie wrócą, dlatego aplikacja pyta dwa razy.' },
                { typ: 'akapit', tekst: 'Gdy usuniesz wszystko z kartki, sama kartka też znika z zapisu.' }
            ]
        },
        {
            id: 'superserie',
            tytul: 'Superserie (+ SS)',
            bloki: [
                { typ: 'akapit', tekst: 'Superseria to dwa ćwiczenia robione na zmianę: seria jednego, seria drugiego, i od nowa. W Zeszycie oznaczają je litery A i B oraz plakietka **Superseria**.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij **+ SS**. Jeśli ostatnie na kartce jest zwykłe ćwiczenie z seriami, staje się ono ćwiczeniem A. Jeśli kartka jest pusta albo ostatnie jest cardio, wybierasz oba.' },
                    { tekst: 'Wybierz ćwiczenie w polu **Ćwiczenie A** albo **Ćwiczenie B**. Działa tak samo jak zwykłe wpisywanie nazwy, z podpowiedziami.' },
                    { tekst: 'Wpisz serie. Wiersze są po kolei: A, potem B, i tak dla każdej rundy (to jedna seria obu ćwiczeń).', obraz: { plik: 'zeszyt-08-superseria.webp', opis: 'Superseria z ćwiczeniami A i B, jedną rundą i dolnymi przyciskami plus seria, plus ćwiczenie i plus SS', podpis: 'Superseria z jedną rundą' } },
                    { tekst: 'Dotknij dolnego **+ seria**, aby dodać kolejną rundę, czyli serię obu ćwiczeń naraz. Pod blokiem superserii nie ma osobnych przycisków: **+ seria** i **+ SS** na dole kartki działają na ostatnio używane ćwiczenie.' }
                ] },
                { typ: 'akapit', tekst: '**Inne sposoby i drobiazgi:**' },
                { typ: 'lista', punkty: [
                    '**Połącz z następnym w superserię.** Przytrzymaj nazwę ćwiczenia i wybierz tę pozycję w menu. Ćwiczenie i to zaraz pod nim zrobią razem superserię. Pozycja jest tylko wtedy, gdy oba ćwiczenia mają serie (nie są cardio ani superserią).',
                    '**+ SS**, gdy ostatnio używane ćwiczenie jest w superserii, dodaje do tego bloku trzecie ćwiczenie (C), czwarte itd. W innym razie zaczyna nową superserię.',
                    '**+ seria** dodaje całą rundę superserii, gdy ostatnio używane ćwiczenie jest w superserii. W innym razie dodaje serię do ostatnio używanego zwykłego ćwiczenia.',
                    'Przy nazwie każdego ćwiczenia w superserii jest mały kosz: dotknij go dwa razy, a usuniesz tylko to ćwiczenie (z jego seriami we wszystkich rundach). Można też dotknąć nazwy i **Usuń**. Reszta bloku zostaje. Gdy zostanie jedno ćwiczenie, blok przestaje być superserią i jest zwykłym ćwiczeniem z jego seriami.',
                    'Kosz na końcu rundy usuwa całą rundę; przy ostatniej rundzie tylko ją czyści, a blok zostaje (całą superserię usuniesz koszami przy ćwiczeniach albo z menu po przytrzymaniu nazwy). Po pierwszym dotknięciu robi się czerwony i wypełniony, a runda zabarwia się na czerwono. Dotknij go jeszcze raz w ciągu 3 sekund (tak samo jak przy serii).',
                    'Gdy A jest już wpisane, a B jeszcze puste, pod blokiem może pojawić się przycisk **Ostatnio w parze: …**. To ćwiczenie, z którym łączyłeś A ostatnim razem. Dotknij, żeby je wpisać. Czasem obok pojawi się plakietka **antagonistyczna**: to znaczy, że ćwiczenia ćwiczą przeciwne partie mięśni.'
                ] }
            ]
        },
        {
            id: 'ustawienia',
            tytul: 'Ustawienia Zeszytu',
            bloki: [
                { typ: 'akapit', tekst: 'Koło zębate leży w prawym górnym rogu kartki. Otwiera arkusz **Ustawienia Zeszytu**.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij koła zębatego.', obraz: { plik: 'zeszyt-09-ustawienia.webp', opis: 'Arkusz Ustawienia Zeszytu z opcjami kopiowania serii, wpisywania wyników z ostatniego treningu i wyborem wielkości pisma Mała, Średnia, Duża', podpis: 'Arkusz Ustawienia Zeszytu' } },
                    { tekst: 'W części **Nowa seria** zaznacz, co **+ seria** ma przepisywać z poprzedniej serii: **Kopiuj liczbę powtórzeń z poprzedniej serii** (na start włączone) i **Kopiuj ciężar z poprzedniej serii** (na start wyłączone).' },
                    { tekst: 'W części **Nowe ćwiczenie** możesz włączyć **Wpisuj wyniki z ostatniego treningu** (na start wyłączone). Wtedy po dodaniu ćwiczenia serie z ostatniego razu wpiszą się same, a ich kafelki w karcie **Ostatnio** będą zapalone.' },
                    { tekst: 'W części **Wielkość pisma** wybierz **Mała**, **Średnia** albo **Duża**. Niżej widzisz podgląd, jak to będzie wyglądać.' },
                    { tekst: 'Zamknij arkusz przyciskiem X (**Zamknij**) albo dotknij ciemnego tła poza arkuszem.' }
                ] },
                { typ: 'akapit', tekst: 'Zmiany działają od razu i same się zapamiętują na tym telefonie. Nie ma przycisku „Zapisz”.' },
                { typ: 'ramka', rodzaj: 'wskazowka', tekst: 'Robisz serie z tym samym ciężarem? Włącz kopiowanie ciężaru. Wtedy **+ seria** da Ci gotowy wiersz i wystarczy go poprawić, gdy coś się zmieni.' }
            ]
        },
        {
            id: 'zapis',
            tytul: 'Zapis i historia kartek',
            bloki: [
                { typ: 'akapit', tekst: 'Zeszyt zapisuje sam, kilka dziesiątych sekundy po każdej zmianie. Nie szukaj przycisku „Zapisz”. Stan widzisz nad kartką:' },
                { typ: 'lista', punkty: [
                    '**zapisywanie…**: zmiana czeka na zapis;',
                    '**zapisano** (z ptaszkiem): wszystko jest w pamięci aplikacji;',
                    '**Nie udało się zapisać. Spróbuj ponownie.**: dotknij tego napisu, a aplikacja ponowi zapis. Wpisane dane zostają na ekranie.'
                ] },
                { typ: 'akapit', tekst: 'Zapis idzie też przy wyjściu z aplikacji (np. przy zablokowaniu ekranu), więc nie zgubisz wpisu, gdy telefon się wyłączy.' },
                { typ: 'akapit', tekst: '**Co dzieje się z danymi.** Każda kartka zapisuje się jako zwykły trening w Twojej aplikacji, o nazwie „Zeszyt”. Dlatego:' },
                { typ: 'lista', punkty: [
                    'kartkę znajdziesz w **Historii** (na ekranie głównym kafelek **Historia**), z ikoną zeszytu;',
                    'serie, powtórzenia i ciężary liczą się też w **Analizie**, razem z treningami z zakładki Trening;',
                    'Zeszyt nie mierzy czasu całego treningu, więc przy kartce w polu **Czas** jest „—”. Czas cardio widać przy ćwiczeniu.'
                ] },
                { typ: 'akapit', tekst: 'Wpis w Historii rozwiniesz dotknięciem. Zobaczysz serie, czas cardio, objętość i przycisk **Otwórz w Zeszycie**. Przeniesie Cię on do kartki z tego dnia, gdzie możesz coś poprawić.' },
                zrzut('zeszyt-10-historia.webp', 'Rozwinięty wpis Zeszyt w Historii z listą ćwiczeń i przyciskiem Otwórz w Zeszycie', 'Kartka w Historii'),
                { typ: 'akapit', tekst: 'Kartki z Zeszytu widać też w zakładce **Trening**, gdy wybierzesz dzień, w którym je wpisałeś. Jest tam nazwa **Zeszyt**, liczba ćwiczeń i przyciski **Otwórz w Zeszycie** oraz **Usuń**. Kartki Zeszytu nie są podpowiadane na liście ostatnich treningów do skopiowania.' }
            ]
        },
        {
            id: 'klient',
            tytul: 'Zeszyt z klientem (Strefa trenera)',
            bloki: [
                { typ: 'akapit', tekst: 'Trener może prowadzić w Zeszycie trening z klientem. To ta sama kartka, z tymi samymi przyciskami (**+ seria**, **+ ćwiczenie**, **+ SS**, karta **Ostatnio**, **Wpisz**), ale trening zapisuje się u klienta, a nie w Twoim dzienniku.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'W Strefie trenera otwórz kartę klienta. Jest na niej jeden przycisk treningu. Gdy klient ma plan, przycisk podaje trening na dziś albo najbliższy, np. **Rozpocznij trening A**. Gdy planu nie ma, dotknij **Otwórz Zeszyt**. Gdy trening już trwa, zobaczysz np. **Dokończ trening A**.' },
                    { tekst: 'Nad kartką widzisz **Zeszyt · imię klienta** i czas treningu. Wpisuj ćwiczenia, serie i czas cardio jak w swoim Zeszycie. Podpowiedzi nazw, karta **Ostatnio** i szary czas cardio biorą wyniki tego klienta.' },
                    { tekst: 'Na koniec dotknij **Zakończ trening**. Zobaczysz czas, liczbę ćwiczeń i serii (a przy cardio też łączny czas cardio) oraz wybór: **Tylko zapisz**, **Zapisz jako nowy plan** (z wyborem, ile tygodni) albo **Dodaj do planu** (gdy klient ma aktywny plan). Potwierdź przyciskiem **Zakończ i zapisz**.' }
                ] },
                { typ: 'akapit', tekst: '**Trening z planu w Zeszycie.** Dotknij np. **Rozpocznij trening A** na karcie klienta albo w planie. Kartka ma już ćwiczenia z planu i puste serie. Pod nazwą widzisz plan i swoją uwagę, np. „Plan: 3 × 12–15 · RIR 3 · przerwa 2:00”. Szare liczby w polach pochodzą z planu, a gdy plan nie ma ciężaru, z ostatniego treningu. To tylko podpowiedź i się nie zapisuje: seria z powtórzeniami, ale bez wpisanego ciężaru, ma 0 kg i możesz ją później poprawić.' },
                { typ: 'akapit', tekst: '**Inny trening albo pusta kartka.** Dotknij nazwy treningu u góry, np. **Trening A tydz. 1 z 8**. W oknie **Co dziś robicie?** wybierz inny trening z planu albo **Pusta kartka**. Jeśli na kartce są już wpisane serie, aplikacja najpierw zapyta, bo po zmianie znikną. Trening z innego tygodnia rozpoczniesz w planie: wybierz tam tydzień i dotknij przycisku przy treningu.' },
                { typ: 'lista', punkty: [
                    'Nad kartką jest **Rozgrzewka**. Dotknij jej, żeby ją rozwinąć i odhaczać kolejne pozycje.',
                    'Samo otwarcie treningu niczego nie zapisuje. Trening klienta powstaje, gdy coś wpiszesz albo zmienisz.',
                    'Na koniec jest tylko **Zakończ i zapisz**, bo plan już istnieje. Puste serie nie liczą się jako wykonane.',
                    'Spadek dropsetu ma w marginesie napis **drop** zamiast numeru serii, a w superserii stoi pod swoją serią. Cardio z planu ma pola czasu i stoper.'
                ] },
                { typ: 'akapit', tekst: '**Widok karty treningu.** W Strefie trenera, w **Ustawienia**, wybierasz, jak otworzy się trening z planu. **Zeszyt**: wpisujesz powtórzenia i kilogramy na kartce. **Lista szczegółowa**: odhaczasz serie, dodajesz notatkę i ocenę wysiłku. Trening, który już trwa, otwiera się w tym widoku, w którym go zacząłeś.' },
                { typ: 'akapit', tekst: '**Zapisz jako nowy plan** i **Dodaj do planu** zapisują plan od razu: każde ćwiczenie ma serie z powtórzeniami i ciężarem każdej serii (tryb **Na serię**). Potem otwiera się edytor planu, gdzie możesz go poprawić.' },
                { typ: 'akapit', tekst: '**Cardio u klienta.** Czas cardio trafia do historii klienta, nie do planu. Gdy na kartce jest samo cardio, można wybrać tylko **Tylko zapisz**. **Zakończ trening** sam zatrzymuje włączony stoper i zapisuje czas. Gdy pole czasu ma złą liczbę, trening się nie kończy, a aplikacja pokazuje, które ćwiczenie poprawić.' },
                { typ: 'ramka', rodzaj: 'uwaga', tekst: 'Gdy klient ma aktywny plan, **Zapisz jako nowy plan** najpierw pyta, czy nowy plan ma zastąpić aktywny. Poprzedni plan trafia wtedy do Archiwum. Treningi klienta, Postępy i płatności zostają bez zmian.' },
                { typ: 'lista', punkty: [
                    'Trening klienta jest zaszyfrowany razem z resztą danych Strefy trenera i liczy się w jego Postępach, w liczbie sesji i w płatnościach, tak samo jak sesja z planu.',
                    'Strzałki przy dacie przechodzą po wcześniejszych treningach tego klienta. Wcześniejszy trening możesz poprawić: przy pierwszej zmianie aplikacja zapyta **Poprawić wcześniejszy trening?**, bo dane z treningu są brane do analiz.',
                    'Gdy klient nie ma planu, a dzisiejszy trening jest już zakończony, **Otwórz Zeszyt** otwiera go jeszcze raz, więc możesz dopisać kolejne serie.',
                    'Gdy wyjdziesz w trakcie albo Strefa się zablokuje, wpisane serie i czasy zostają. Na karcie klienta dotknij **Dokończ trening**.',
                    'Gdy telefon nie przyjmie zapisu, u góry Strefy zobaczysz: **Ostatnie zmiany w treningu klienta jeszcze się nie zapisały**. Dotyczy to Zeszytu i zwykłej sesji. Możesz wyjść z treningu, a Strefa może się zablokować: serie i czasy zostają, a aplikacja sama ponawia zapis. Nie zamykaj jej, dopóki komunikat nie zniknie.',
                    'Usunięcie wszystkiego z kartki usuwa rozpoczęty trening klienta. Zakończony trening zostaje (bez ćwiczeń), razem z płatnością.'
                ] }
            ]
        }
    ],
    pytania: [
        { p: 'Czym Zeszyt różni się od Treningu?', o: 'Trening prowadzi Cię przez sesję. Zeszyt tylko zapisuje to, co zrobiłeś, jak papierowy zeszyt: ćwiczenie, serie, powtórzenia i kilogramy, a przy cardio czas.' },
        { p: 'Nie widzę przycisku „Zapisz”. Czy mój trening się zapisał?', o: 'Tak, jeśli nad kartką widzisz **zapisano**. Zeszyt zapisuje sam po każdej zmianie. Jeśli widzisz **Nie udało się zapisać**, dotknij tego napisu.' },
        { p: 'Zrobiłem trening wczoraj. Czy mogę go wpisać dziś?', o: 'Tak. Dotknij lewej strzałki przy dacie albo samej daty i wybierz dzień. Kartka z tamtego dnia trafi do Historii pod właściwą datą.' },
        { p: 'Dodałem serię i nie widzę jej w Historii.', o: 'Seria bez wpisanych powtórzeń to szkic i nie zapisuje się. Wpisz powtórzenia, a po napisie **zapisano** zajrzyj do Historii.' },
        { p: 'Usunąłem ćwiczenie przez pomyłkę. Czy da się je odzyskać?', o: 'Nie, Zeszyt nie ma cofania. Dopisz ćwiczenie od nowa przez **+ ćwiczenie**.' },
        { p: 'Czy trening z klientem w Zeszycie trafi do mojej Historii?', o: 'Nie. Zeszyt otwarty z karty klienta zapisuje trening u klienta w Strefie trenera. Twój Zeszyt z dolnego paska i Twoja Historia zostają bez zmian.' },
        { p: 'Mam już dwa ćwiczenia i chcę z nich zrobić superserię.', o: 'Przytrzymaj nazwę pierwszego z nich i wybierz **Połącz z następnym w superserię**. Ćwiczenia muszą stać na kartce jedno pod drugim.' }
    ]
};
