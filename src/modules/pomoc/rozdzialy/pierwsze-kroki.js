// Rozdział 3 pomocy: Pierwsze kroki. Obrazy w img/pomoc/.

const zrzut = (plik, opis, podpis) => ({ typ: 'obraz', obraz: { plik, opis, ...(podpis ? { podpis } : {}) } });

export default {
    id: 'pierwsze-kroki',
    tytul: 'Pierwsze kroki',
    opis: 'Menu, dolny pasek, Edward, Profil i pomoc',
    ikona: 'home',
    sciezka: 'Dolny pasek → Menu',
    wstep: [
        { typ: 'akapit', tekst: 'Menu to ekran główny aplikacji. Zaczynasz tu za każdym razem, gdy ją otworzysz. Stąd zaczniesz trening, wejdziesz do analiz, historii, pomiarów i diety.' },
        { typ: 'akapit', tekst: 'Ten rozdział pokazuje, co jest na Menu, co kryje się pod przyciskami dolnego paska i jak działa Edward, wirtualny asystent.' }
    ],
    sekcje: [
        {
            id: 'regulamin',
            tytul: 'Akceptacja regulaminu',
            bloki: [
                { typ: 'akapit', tekst: 'Przy pierwszym uruchomieniu aplikacja prosi o akceptację regulaminu. Okno **Zanim zaczniesz** pokazuje najważniejsze zasady i linki do pełnego regulaminu oraz polityki prywatności.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Przeczytaj zasady. Pełny tekst otworzysz, dotykając **Regulamin**.' },
                    { tekst: 'Dotknij **Akceptuję regulamin**. Bez tego nie przejdziesz dalej.' }
                ] },
                { typ: 'akapit', tekst: 'Aplikacja zapyta ponownie tylko wtedy, gdy regulamin istotnie się zmieni, na nowym telefonie albo po usunięciu wszystkich danych. Regulamin i politykę prywatności znajdziesz też w Profilu.' }
            ]
        },
        {
            id: 'powitanie',
            tytul: 'Powitanie przy pierwszym uruchomieniu',
            bloki: [
                { typ: 'akapit', tekst: 'Gdy otworzysz zainstalowaną aplikację pierwszy raz, Edward wita Cię własnym oknem. Instalację opisuje rozdział „Instalacja”.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Przeczytaj powitanie: „Witaj w Uki\'s BodyBuild”.' },
                    { tekst: 'W polu **Jak mam się do Ciebie zwracać?** wpisz imię albo nick. Możesz też zostawić pole puste.', obraz: { plik: 'pierwsze-kroki-07-powitanie.webp', opis: 'Okno powitania Edwarda z polem na imię lub nick i przyciskiem Zaczynamy', podpis: 'Powitanie Edwarda' } },
                    { tekst: 'Dotknij **Zaczynamy**. Klawisz Enter na klawiaturze działa tak samo.' }
                ] },
                { typ: 'akapit', tekst: 'Pod polem widać awatar. Dobiera się do imienia, a zmienisz go później w Profilu.' },
                { typ: 'ramka', rodzaj: 'prywatnosc', tekst: 'Twoje dane zostają tylko w tym telefonie. Imię jest zapisane na urządzeniu.' }
            ]
        },
        {
            id: 'menu',
            tytul: 'Ekran Menu',
            bloki: [
                { typ: 'akapit', tekst: 'Od góry na Menu widzisz:' },
                { typ: 'lista', punkty: [
                    '**awatar** po lewej (dotknięcie otwiera Profil) i logo aplikacji na środku;',
                    'datę, np. „Piątek, 4 grudnia”, i powitanie **Cześć, Marta**. Bez nicku jest samo „Cześć!”;',
                    'kartę **Twój trening** z przyciskiem **ROZPOCZNIJ**;',
                    'sześć kafelków;',
                    'na samym dole numer wersji i napis wariantu, np. **Wersja Light**.'
                ] },
                zrzut('pierwsze-kroki-01-menu.webp', 'Ekran Menu: powitanie, karta Twój trening, sześć kafelków i dolny pasek', 'Ekran Menu')
            ]
        },
        {
            id: 'trening-menu',
            tytul: 'Karta „Twój trening”',
            bloki: [
                { typ: 'akapit', tekst: 'Karta pokazuje, co masz dziś w planie. Jeśli ustawisz plan w kalendarzu Treningu, zobaczysz tu nazwę dzisiejszego szablonu i liczbę ćwiczeń, np. „Góra A, 4 ćwiczenia”.' },
                { typ: 'akapit', tekst: 'Gdy na dziś nie ma planu, karta mówi **Wolne od planu** i podpowiada: „Zacznij pustą sesję albo wybierz szablon”.' },
                { typ: 'akapit', tekst: 'Po prawej jest licznik tygodnia, np. **0/3 w tym tygodniu**. To liczba dni z treningiem w tym tygodniu i liczba dni zaplanowanych. Bez planu licznik pokazuje samą liczbę wykonanych dni.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij **ROZPOCZNIJ**.', obraz: { plik: 'pierwsze-kroki-02-trening.webp', opis: 'Karta Twój trening z nazwą planu, licznikiem tygodnia i przyciskiem ROZPOCZNIJ', podpis: 'Karta Twój trening' } },
                    { tekst: 'Z planem na dziś otworzy się ekran Treningu z sesją z tego szablonu. Bez planu zobaczysz kalendarz Treningu i stamtąd zaczniesz pustą sesję albo wybierzesz szablon.' }
                ] },
                { typ: 'akapit', tekst: 'Jeśli sesja już trwa, **ROZPOCZNIJ** wraca do niej i niczego nie kasuje. Szczegóły prowadzenia sesji są w rozdziale „Trening”.' }
            ]
        },
        {
            id: 'kafle',
            tytul: 'Kafelki na Menu',
            bloki: [
                { typ: 'akapit', tekst: 'Pod kartą treningu jest sześć kafelków. Każdy otwiera jeden ekran. Z każdego wrócisz przyciskiem **Menu** na dolnym pasku.' },
                zrzut('pierwsze-kroki-03-kafle.webp', 'Sześć kafelków Menu: Analiza, Historia, Pomiary, Dieta, Analizy AI PRO i Postaw kawę', 'Kafelki Menu'),
                { typ: 'lista', punkty: [
                    '**Analiza**: wykresy Twojego progresu.',
                    '**Historia**: lista zakończonych treningów. Rozwijasz wpis, żeby zobaczyć szczegóły.',
                    '**Pomiary**: wymiary ciała i waga w czasie.',
                    '**Dieta**: posiłki i kalorie.',
                    '**Analizy AI** z plakietką PRO: raporty przygotowane przez AI. Działają w 7-dniowym okresie próbnym albo w wersji PRO.',
                    '**Postaw kawę**: otwiera w przeglądarce stronę z dobrowolnym wsparciem autora. Aplikacja zostaje otwarta.'
                ] },
                { typ: 'akapit', tekst: 'Jeśli używasz Strefy trenera, pod kafelkami pojawia się jeszcze szeroki przycisk **Strefa trenera**. Włączasz go w Profilu przełącznikiem „Jestem trenerem”.' },
                { typ: 'ramka', rodzaj: 'wskazowka', tekst: 'Płatności i zeszyt mają osobne rozdziały. Tu wystarczy wiedzieć, że Zeszyt jest na dolnym pasku, a Strefa trenera na Menu.' }
            ]
        },
        {
            id: 'dolny-pasek',
            tytul: 'Dolny pasek',
            bloki: [
                { typ: 'akapit', tekst: 'Dolny pasek jest widoczny prawie zawsze. Ma pięć przycisków, a ten, na którym jesteś, świeci na czerwono. Kafelki Menu nie mają własnego przycisku, więc na ich ekranach świeci **Menu**.' },
                zrzut('pierwsze-kroki-04-dolne-menu.webp', 'Dolny pasek z pięcioma przyciskami: Menu, Trening, Zeszyt, Profil i Serwis', 'Dolny pasek'),
                { typ: 'lista', punkty: [
                    '**Menu**: ekran główny, o którym mowa wyżej.',
                    '**Trening**: kalendarz, szablony planów, katalog ćwiczeń i prowadzenie sesji. Szczegóły w rozdziale „Trening”.',
                    '**Zeszyt**: kartka dnia, na której zapisujesz trening jak w papierowym zeszycie. Szczegóły w rozdziale „Zeszyt”.',
                    '**Profil**: Twoje dane, wygląd, ustawienia, **Pomoc** i **Co nowego w aplikacji**. Opis niżej.',
                    '**Serwis**: kopia zapasowa, zwalnianie miejsca, naprawa danych i pamięć podręczna. O kopii zapasowej piszemy w rozdziale „Instalacja”.'
                ] },
                { typ: 'ramka', rodzaj: 'wskazowka', tekst: 'Na dolnym pasku nie ma napisów, tylko ikony. Domek to Menu, hantla to Trening, notes to Zeszyt, postać to Profil, a klucz to Serwis.' }
            ]
        },
        {
            id: 'edward',
            tytul: 'Edward, wirtualny asystent',
            bloki: [
                { typ: 'ramka', rodzaj: 'uwaga', tekst: '**Funkcje AI są jeszcze w testach i na razie nie są dostępne dla wszystkich.** Przycisk Edwarda pokaże tylko tę informację, a czat się nie otworzy. Opis poniżej dotyczy działającego AI.' },
                { typ: 'akapit', tekst: 'Edward to asystent w aplikacji oparty na sztucznej inteligencji. Odpowiada na pytania o trening, dietę i regenerację, a przy odpowiedzi korzysta z krótkiego podsumowania Twoich danych z aplikacji: treningów z ostatnich 4 tygodni, ostatnich pomiarów, diety z ostatnich 7 dni, celu oraz płci i wieku, jeśli je podasz. Im więcej zapisujesz, tym trafniejsze są jego wskazówki. Jest pod okrągłym czerwonym przyciskiem z robotem, nad dolnym paskiem.' },
                zrzut('pierwsze-kroki-05-edward-przycisk.webp', 'Menu z okrągłym czerwonym przyciskiem Edwarda nad dolnym paskiem', 'Przycisk Edwarda'),
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij przycisku z robotem (**Czat z Edwardem**). Otworzy się czat na cały ekran.' },
                    { tekst: 'W polu **Napisz do Edwarda…** wpisz pytanie.' },
                    { tekst: 'Dotknij strzałki **Wyślij** albo klawisza Enter. Edward odpisze po chwili.', obraz: { plik: 'pierwsze-kroki-06-edward-czat.webp', opis: 'Okno czatu Trener Edward z pytaniem użytkownika, odpowiedzią Edwarda, polem tekstowym i przyciskiem Wyślij', podpis: 'Czat z Edwardem' } },
                    { tekst: 'Aby zamknąć czat, dotknij **X** w prawym górnym rogu (**Zamknij czat**).' }
                ] },
                { typ: 'akapit', tekst: 'Przycisk możesz przesunąć palcem w inne miejsce, jeśli zasłania Ci coś na ekranie. Czasem nad nim pojawia się też dymek z krótką podpowiedzią lub pochwałą. Dotknij go, żeby otworzyć czat. Sam znika po kilku sekundach.' },
                { typ: 'ramka', rodzaj: 'uwaga', tekst: 'Do końca stycznia 2027 aplikacja jest bezpłatna. Gdy AI działa, możesz wysłać 20 zapytań dziennie (czat z Edwardem, Analizy AI, analiza posiłku i odczyt wyniku z wagi razem). Limit odnawia się o północy. Wszyscy korzystają też ze wspólnej darmowej puli. Gdy się wyczerpie, AI wróci następnego dnia. Odpowiedzi AI traktuj jako sugestię: mogą zawierać błędy i nie zastępują lekarza ani dietetyka.' },
                { typ: 'ramka', rodzaj: 'uwaga', tekst: 'Czat z Edwardem działa w 7-dniowym okresie próbnym i w wersji PRO. Gdy okres próbny się skończy, po dotknięciu przycisku zobaczysz okno z propozycją wersji PRO. Stan okresu próbnego widzisz w Profilu.' },
                { typ: 'ramka', rodzaj: 'prywatnosc', tekst: 'Edward potrzebuje internetu. Twoje pytanie razem z krótkim podsumowaniem Twoich danych (bez imienia, nazwiska, nicku i danych kontaktowych) jest wysyłane na serwer w Cloudflare, gdzie działa model AI Gemma, a odpowiedź wraca do aplikacji. Według dokumentacji Cloudflare te dane nie służą do trenowania modeli AI. Dzieje się to tylko po Twojej zgodzie na funkcje AI. Nie wpisuj w czacie danych, których nie chcesz wysyłać.' }
            ]
        },
        {
            id: 'profil',
            tytul: 'Profil: awatar i nick',
            bloki: [
                { typ: 'akapit', tekst: 'Profil otwierasz przyciskiem **Profil** na dolnym pasku albo dotykając awatara na Menu. Na górze jest karta z awatarem, nickiem, stażem i liczbą odznak. Pod nią są ustawienia.' },
                zrzut('pierwsze-kroki-08-profil.webp', 'Ekran Profil z kartą użytkownika i wierszami Zdjęcie i sylwetka awatara oraz Nick', 'Ekran Profil'),
                { typ: 'akapit', tekst: '**Zmiana nicku**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'W Profilu dotknij wiersza **Nick**. Rozwinie się pole.' },
                    { tekst: 'W polu **Twój nick** wpisz nowe imię lub nick.', obraz: { plik: 'pierwsze-kroki-09-nick.webp', opis: 'Rozwinięty wiersz Nick z polem Twój nick', podpis: 'Zmiana nicku' } },
                    { tekst: 'Nick zapisuje się sam, bez przycisku. Na Menu zobaczysz go w powitaniu „Cześć, …”.' }
                ] },
                { typ: 'akapit', tekst: '**Zmiana awatara**' },
                { typ: 'kroki', od: 4, kroki: [
                    { tekst: 'Dotknij wiersza **Zdjęcie i sylwetka awatara**.' },
                    { tekst: 'Dotknij **Zmień zdjęcie** i wybierz własne zdjęcie. Albo w polu **Sylwetka awatara** wybierz **Automatycznie**, **Mężczyzna** albo **Kobieta**. Sylwetka widoczna jest, gdy nie masz własnego zdjęcia.' }
                ] },
                { typ: 'akapit', tekst: 'W Profilu są też: **Staż treningowy**, **Odznaki**, **Wygląd: motyw i tapeta**, **Przypomnienie o pomiarach** i **Cel kaloryczny**.' }
            ]
        },
        {
            id: 'pomoc',
            tytul: 'Pomoc, „Co nowego” i ponowne powitanie',
            bloki: [
                { typ: 'akapit', tekst: 'Na dole Profilu jest karta z trzema pozycjami.' },
                zrzut('pierwsze-kroki-10-pomoc.webp', 'Karta z pozycjami Pomoc, Co nowego w aplikacji i Zobacz ponownie powitanie', 'Pomoc w Profilu'),
                { typ: 'lista', punkty: [
                    '**Pomoc**: spis rozdziałów z instrukcjami krok po kroku, także ten. Strzałka **Wróć** prowadzi do spisu, a potem do Profilu.',
                    '**Co nowego w aplikacji**: lista zmian we wszystkich wersjach. To samo okno pokaże się samo po każdej aktualizacji.',
                    '**Zobacz ponownie powitanie**: Edward znów pyta, jak ma się do Ciebie zwracać. Możesz tak zmienić nick.'
                ] },
                zrzut('pierwsze-kroki-11-co-nowego.webp', 'Okno Co nowego z listą zmian najnowszej wersji i przyciskiem Zamknij', 'Okno Co nowego'),
                { typ: 'akapit', tekst: 'Okno „Co nowego” zamykasz przyciskiem **Zamknij**.' },
                { typ: 'ramka', rodzaj: 'wskazowka', tekst: 'Nowa wersja aplikacji instaluje się dopiero wtedy, gdy dotkniesz **Zaktualizuj** na pasku aktualizacji. Opisuje to rozdział „Instalacja”.' }
            ]
        }
    ],
    pytania: [
        { p: 'Dlaczego widzę okno „AI jest wyłączone”?', o: 'Funkcje AI są jeszcze w testach i na razie nie są dostępne dla wszystkich. Dotyczy to czatu z Edwardem, nowych Analiz AI, liczenia kalorii ze zdjęć i odczytu wyniku z wagi. Reszta aplikacji działa normalnie, a posiłki zapiszesz ręcznie.' },
        { p: 'Edward nie odpowiada i widzę okno z wersją PRO.', o: 'Twój 7-dniowy okres próbny na funkcje AI się skończył. Czat z Edwardem i Analizy AI są wtedy w wersji PRO. Reszta aplikacji działa dalej.' },
        { p: 'Edward pisze, że nie udało się połączyć z serwerem AI.', o: 'Sprawdź internet i spróbuj jeszcze raz za chwilę. Gdy dzienny limit zapytań AI jest wyczerpany, Edward napisze o tym wprost. Wróć wtedy jutro.' },
        { p: 'Na Menu jest „Wolne od planu”, a miałem trenować.', o: 'Karta pokazuje plan z kalendarza w Treningu. Jeśli nie przypiszesz szablonu do dnia tygodnia, na Menu nie będzie planu. Trening możesz zacząć i tak przyciskiem **ROZPOCZNIJ**.' },
        { p: 'Jak zmienić imię, którym zwraca się Edward?', o: 'Wejdź w Profil i dotknij wiersza **Nick**. Możesz też użyć **Zobacz ponownie powitanie** i wpisać imię od nowa.' },
        { p: 'Gdzie jest przycisk Edwarda?', o: 'Przycisk jest nad dolnym paskiem. W sesji treningowej, w katalogu ćwiczeń, w Szablonach, w kreatorze szablonów i w Strefie trenera przycisk jest schowany. W sesji treningowej Edwarda znajdziesz w menu „Więcej”. Jeśli Ci przeszkadza, przesuń go palcem.' },
        { p: 'Jak ustawić przerwę w planie klienta w Strefie trenera?', o: 'W edytorze planu wpisz przerwę w minutach, np. **1:30**, **2** albo **1,5**. Po wyjściu z pola aplikacja pokaże ją jako minuty i sekundy. Gdy plan ma cel (siła, moc, hipertrofia, wytrzymałość), pod polami są podpowiedzi **Z celu** z dolną i górną granicą powtórzeń i przerwy. Stuknij podpowiedź, by ją wpisać. Wartość możesz potem zmienić.' },
        { p: 'Czy Postaw kawę jest obowiązkowe?', o: 'Nie. To dobrowolne wsparcie autora. Kafelek tylko otwiera stronę w przeglądarce.' }
    ]
};
