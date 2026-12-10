// Rozdział 2 pomocy: Płatności. Treść zatwierdzona przez właściciela, obrazy w img/pomoc/.

const zrzut = (plik, opis, podpis) => ({ typ: 'obraz', obraz: { plik, opis, ...(podpis ? { podpis } : {}) } });

export default {
    id: 'platnosci',
    tytul: 'Płatności',
    opis: 'Cennik, rozliczanie klientów, wpłaty i przypomnienia',
    ikona: 'wallet',
    sciezka: 'Strefa trenera → Klienci → klient → kafelek „Płatności”',
    wstep: [
        { typ: 'akapit', tekst: 'Płatności pokazują, ile każdy klient jest Ci winien, kto zalega i ile wpłynęło w miesiącu. Treningi same trafiają do zapłaty po zakończeniu sesji. Ty tylko zaznaczasz wpłaty.' },
        { typ: 'akapit', tekst: 'Klient płatności nie widzi. Są tylko w Twojej Strefie trenera.' }
    ],
    sekcje: [
        {
            id: 'cennik',
            tytul: 'Zanim zaczniesz: cennik',
            bloki: [
                { typ: 'akapit', tekst: 'Cennik ustawiasz raz. Obowiązuje dla wszystkich klientów, którzy nie mają własnej stawki.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Na dolnym pasku dotknij **Ustawienia**.' },
                    { tekst: 'Przewiń do karty **Cennik**.' },
                    { tekst: '**Godzina treningu**: ustaw cenę przyciskami − i + (co 10 zł). Na start jest 150 zł.', obraz: { plik: 'platnosci-01-cennik.webp', opis: 'Karta Cennik w Ustawieniach Strefy trenera, z przyciskiem plus przy cenie godziny treningu', podpis: 'Karta Cennik w Ustawieniach' } },
                    { tekst: '**Termin płatności**: wybierz **W dniu treningu**, **7 dni** albo **14 dni**.' },
                    { tekst: '**Czas treningu z sesji**:' }
                ] },
                { typ: 'lista', punkty: [
                    '**Z sesji, zaokrąglony do pół godziny**: sesja 58 min liczy się jako 1 h, 84 min jako 1,5 h.',
                    '**Zawsze 1 godzina**: długość sesji nie ma znaczenia.'
                ] },
                { typ: 'akapit', tekst: 'Wszystko zapisuje się od razu, bez przycisku „Zapisz”.' },
                { typ: 'akapit', tekst: 'Pod cennikiem są jeszcze trzy karty.' },
                { typ: 'lista', punkty: [
                    '**Pakiety.** Dotknij **Dodaj pakiet**, wpisz liczbę treningów (np. 10) i cenę (np. 1400 zł), potem **Zapisz**.',
                    '**Odwołane treningi.** Wybierz, od ilu godzin przed treningiem odwołanie jest płatne: 12, 24 albo 48 h. Wybierz też, ile klient wtedy płaci: **Całość**, **Połowa** albo **Bez opłaty**.',
                    '**Dane do przypomnień.** Wpisz swój numer do BLIK, numer konta i podpis. Te dane trafią do gotowego tekstu przypomnienia o płatności.'
                ] },
                { typ: 'ramka', rodzaj: 'wskazowka', tekst: 'Zmiana cennika nie zmienia kwot już zapisanych treningów. Nowa cena działa od następnego treningu.' }
            ]
        },
        {
            id: 'rozliczanie',
            tytul: 'Ustaw rozliczanie klienta',
            bloki: [
                { typ: 'akapit', tekst: 'Każdy klient może płacić inaczej. Ustawiasz to raz dla każdego klienta.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Otwórz kartę klienta.' },
                    { tekst: 'Dotknij kafelka **Płatności**. Przy nowym kliencie kafelek ma napis **Ustaw rozliczanie**.' },
                    { tekst: 'W polu **Sposób rozliczania** wybierz jeden z trzech sposobów:', obraz: { plik: 'platnosci-02-rozliczanie.webp', opis: 'Formularz Sposób rozliczania z wybranym sposobem Za godzinę i polem Własna stawka', podpis: 'Sposób rozliczania klienta' } }
                ] },
                { typ: 'akapit', tekst: '**Za godzinę** (każdy trening osobno)' },
                { typ: 'lista', punkty: [
                    '**Z cennika ogólnego**: klient płaci cenę z Ustawień, a gdy zmienisz cennik, jego cena zmieni się razem z nim.',
                    '**Własna stawka**: wpisz cenę godziny tylko dla tego klienta, np. 130 zł.'
                ] },
                { typ: 'akapit', tekst: '**Pakiet** (z góry za kilka treningów)' },
                { typ: 'lista', punkty: [
                    'Wybierz pakiet z cennika albo **Własny pakiet** (liczba treningów i cena).',
                    'Klient płaci za pakiet z góry. Każda sesja zużywa jeden trening z pakietu.',
                    'Gdy pakiet się skończy, następny trening sam doda nowy pakiet do zapłaty.'
                ] },
                { typ: 'akapit', tekst: '**Ryczałt** (stała kwota za okres)' },
                { typ: 'lista', punkty: [
                    'Wybierz **Za tydzień** albo **Za miesiąc** i wpisz kwotę.',
                    'W polu **Od kiedy** wybierz datę początku.',
                    'Na początku każdego tygodnia albo miesiąca pojawi się jedna pozycja do zapłaty. Treningi w ryczałcie nie tworzą osobnych opłat.'
                ] },
                { typ: 'kroki', od: 4, kroki: [
                    { tekst: 'Dotknij **Zapisz**. Otworzy się ekran płatności klienta.' }
                ] },
                { typ: 'ramka', rodzaj: 'wskazowka', tekst: 'Rozliczanie działa od dnia, w którym je ustawisz. Wcześniejsze sesje nie doliczą się same. Jeśli chcesz je policzyć, dopisz je ręcznie (punkt 4).' }
            ]
        },
        {
            id: 'pozycje',
            tytul: 'Skąd biorą się pozycje do zapłaty',
            bloki: [
                { typ: 'akapit', tekst: '**Same, z sesji.** Gdy zakończysz sesję z klientem, w płatnościach pojawi się pozycja, np.:' },
                { typ: 'akapit', tekst: '**Trening 1,5 h** · pt 5.12 · z sesji, 84 min · **225 zł**' },
                { typ: 'akapit', tekst: 'Pozycja pojawi się, gdy następnym razem otworzysz kartę klienta albo ekran płatności.' },
                zrzut('platnosci-03-pozycje.webp', 'Lista pozycji do zapłaty klienta z napisami o terminie i o częściowej wpłacie', 'Pozycje do zapłaty z napisami terminów'),
                { typ: 'akapit', tekst: '**Przy pakiecie:**' },
                { typ: 'lista', punkty: [
                    'pierwszy trening dodaje do zapłaty cały pakiet (np. „Pakiet 10 treningów”);',
                    'kolejne treningi mają kwotę 0 zł i opis „z pakietu”;',
                    'w karcie **Pakiet** widzisz, ile treningów zostało, np. „zostało 3 z 10”.'
                ] },
                { typ: 'akapit', tekst: '**Przy ryczałcie** pozycja pojawia się raz na tydzień albo miesiąc, np. „Ryczałt · grudzień”.' },
                { typ: 'akapit', tekst: '**Kolory i napisy przy pozycjach:**' },
                { typ: 'lista', punkty: [
                    '**3 dni po terminie** (na czerwono): klient spóźnia się z zapłatą;',
                    '**termin dziś** albo **termin 12.12**: jeszcze nie po terminie;',
                    '**zapłacone 100 z 150**: klient zapłacił część;',
                    '**na plus 50 zł**: klient zapłacił więcej, niż był winien, a nadwyżka odliczy się od następnych treningów.'
                ] }
            ]
        },
        {
            id: 'dopisz',
            tytul: 'Dopisz trening albo odwołanie ręcznie',
            bloki: [
                { typ: 'akapit', tekst: 'Użyj tego, gdy trening odbył się bez sesji w aplikacji albo klient odwołał trening.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'W płatnościach klienta dotknij **Dopisz trening albo odwołanie**. Przy pakiecie przycisk nazywa się **Dopisz trening z pakietu**.' },
                    { tekst: 'Wybierz **Trening** albo **Odwołany trening**.', obraz: { plik: 'platnosci-04-dopisz.webp', opis: 'Okno Dopisz z wyborem Trening albo Odwołany trening, datą, czasem i przyciskiem Dopisz', podpis: 'Okno Dopisz' } },
                    { tekst: '**Kiedy**: **Dziś**, **Wczoraj** albo **Inna…** (dowolna data).' },
                    { tekst: 'Przy treningu ustaw **Czas** (od 0,5 do 4 h). Aplikacja pokaże wyliczenie, np. „1,5 h × 150 zł = 225 zł”.' },
                    { tekst: 'Przy odwołaniu wybierz opłatę: **Płatny w całości**, **Połowa ceny** albo **Bez opłaty**.' },
                    { tekst: 'Jeśli klient już zapłacił, włącz **Już zapłacone** i wybierz formę: Gotówka, Przelew albo BLIK.' },
                    { tekst: 'Dotknij **Dopisz**.' }
                ] }
            ]
        },
        {
            id: 'wplata',
            tytul: 'Przyjmij wpłatę',
            bloki: [
                { typ: 'kroki', kroki: [
                    { tekst: 'W płatnościach klienta dotknij czerwonego przycisku **Przyjmij wpłatę**.' },
                    { tekst: 'Wybierz kwotę:' }
                ] },
                { typ: 'lista', punkty: [
                    '**Całość** (cały dług klienta),',
                    'gotową kwotę (**200 zł**, **300 zł**, **600 zł**),',
                    'albo **Inna…** i wpisz dowolną, np. 72,50.'
                ] },
                { typ: 'kroki', od: 3, kroki: [
                    { tekst: 'Sprawdź podgląd **Rozliczy od najstarszych**. Zobaczysz w nim, które treningi zostaną opłacone. Wpłata zawsze spłaca najpierw najstarsze zaległości.', obraz: { plik: 'platnosci-05-wplata.webp', opis: 'Okno Przyjmij wpłatę z podglądem Rozliczy od najstarszych i przyciskiem Zapisz wpłatę', podpis: 'Okno Przyjmij wpłatę' } },
                    { tekst: '**Forma**: **Gotówka**, **Przelew** albo **BLIK**.' },
                    { tekst: '**Data wpłaty**: **Dziś**, **Wczoraj** albo **Inna…** (nie może być z przyszłości).' },
                    { tekst: 'Dotknij **Zapisz wpłatę**.' }
                ] },
                { typ: 'akapit', tekst: 'Na dole pojawi się komunikat **Zapisano wpłatę 200 zł.** z przyciskiem **Cofnij**, gdybyś się pomylił.' },
                { typ: 'akapit', tekst: '**Klient zapłacił mniej, niż jest winien?** Wpisz kwotę, którą dał. Aplikacja opłaci tyle, ile się da, a przy reszcie pokaże „zapłacone X z Y”.' },
                { typ: 'akapit', tekst: '**Klient zapłacił więcej?** Nadwyżka zostanie **na plus** i sama opłaci jego następne treningi.' },
                { typ: 'akapit', tekst: '**Szybko za kilka treningów naraz:** dotknij kółek przy pozycjach (albo **Zaznacz wszystkie**), a potem **Zapłacone**. Kwota wpisze się sama.' }
            ]
        },
        {
            id: 'cofnij',
            tytul: 'Pomyliłeś się? Cofnij wpłatę',
            bloki: [
                { typ: 'akapit', tekst: '**Od razu po zapisie** dotknij **Cofnij** w komunikacie na dole ekranu.' },
                { typ: 'akapit', tekst: '**Później:**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'W płatnościach klienta przewiń do karty **Wpłaty**. Widzisz w niej wszystkie wpłaty klienta, od najnowszej.', obraz: { plik: 'platnosci-06-wplaty.webp', opis: 'Karta Wpłaty na ekranie płatności klienta z listą wpłat', podpis: 'Karta Wpłaty' } },
                    { tekst: 'Dotknij wpłaty, którą chcesz cofnąć.' },
                    { tekst: 'Przeczytaj, co się stanie, np. „Do zapłaty wrócą 2 pozycje.”' },
                    { tekst: 'Dotknij **Cofnij wpłatę**.', obraz: { plik: 'platnosci-07-cofnij.webp', opis: 'Okno Cofnij wpłatę z informacją, ile pozycji wróci do zapłaty', podpis: 'Okno Cofnij wpłatę' } }
                ] },
                { typ: 'ramka', rodzaj: 'uwaga', tekst: 'Cofniętej wpłaty nie da się przywrócić. Jeśli cofnąłeś ją przez pomyłkę, zapisz ją jeszcze raz przez **Przyjmij wpłatę**.' }
            ]
        },
        {
            id: 'kwota',
            tytul: 'Zmień kwotę albo usuń pozycję',
            bloki: [
                { typ: 'akapit', tekst: 'Pierwszy trening gratis? Zniżka? Pozycja dodana przez pomyłkę?' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij ołówka przy kwocie pozycji.' },
                    { tekst: 'Wybierz **Pełna**, **Połowa**, **Gratis** albo **Inna…** i wpisz kwotę.' },
                    { tekst: 'Opcjonalnie wpisz **Powód**, np. „pierwszy trening gratis”. Powód widzisz tylko Ty.' },
                    { tekst: 'Dotknij **Zapisz**.' }
                ] },
                { typ: 'akapit', tekst: 'Żeby usunąć pozycję, w tym samym oknie dotknij **Usuń pozycję** i potwierdź. Pieniądze wpłacone za tę pozycję zostaną klientowi **na plus**.' }
            ]
        },
        {
            id: 'przypomnij',
            tytul: 'Przypomnij klientowi o płatności',
            bloki: [
                { typ: 'akapit', tekst: 'Przycisk **Przypomnij** widać tylko wtedy, gdy klient ma coś do zapłaty.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'W płatnościach klienta dotknij **Przypomnij**.' },
                    { tekst: 'Aplikacja przygotuje gotowy tekst z listą treningów, kwotą, Twoim BLIK-iem i numerem konta. Możesz go poprawić.' },
                    { tekst: 'Wybierz, jak wysłać:', obraz: { plik: 'platnosci-08-przypomnij.webp', opis: 'Okno Przypomnienie z gotowym tekstem i przyciskami SMS, Komunikator, E-mail i Kopiuj tekst', podpis: 'Okno Przypomnienie' } }
                ] },
                { typ: 'lista', punkty: [
                    '**SMS**: otworzy SMS do klienta z gotowym tekstem;',
                    '**Komunikator**: wybierzesz np. WhatsApp albo Messengera;',
                    '**E-mail**: otworzy pocztę z tematem „Płatność za treningi”;',
                    '**Kopiuj tekst**: skopiuje tekst, żeby wkleić go gdzie chcesz.'
                ] },
                { typ: 'kroki', od: 4, kroki: [
                    { tekst: 'Wyślij wiadomość w aplikacji, która się otworzy.' }
                ] },
                { typ: 'ramka', rodzaj: 'prywatnosc', tekst: 'BodyBuild nigdy nic nie wysyła sam. Ostatnie dotknięcie „Wyślij” zawsze należy do Ciebie.' },
                { typ: 'akapit', tekst: 'Jeśli w danych klienta brakuje telefonu albo e-maila, przycisk SMS albo E-mail będzie wyszarzony. Uzupełnij dane klienta.' }
            ]
        },
        {
            id: 'wszyscy',
            tytul: 'Wszyscy klienci i podsumowanie miesiąca',
            bloki: [
                { typ: 'akapit', tekst: '**Strefa trenera → Klienci → karta „Płatności”** (pod polem szukania)' },
                { typ: 'akapit', tekst: 'Na tym ekranie widzisz:' },
                { typ: 'lista', punkty: [
                    '**Do zapłaty u wszystkich**: łączną kwotę;',
                    '**Po terminie**: ile i u ilu klientów;',
                    'np. **Wpłynęło w grudniu**: wpłaty w tym miesiącu, z podziałem na gotówkę, przelew i BLIK;',
                    'listę klientów z kwotami. Najwyżej są ci, którzy najdłużej zalegają.'
                ] },
                zrzut('platnosci-09-wszyscy.webp', 'Ekran Płatności wszystkich klientów z kwotą do zapłaty, wpłatami miesiąca i listą klientów', 'Płatności wszystkich klientów'),
                { typ: 'akapit', tekst: 'Filtry nad listą: **Do zapłaty**, **Po terminie**, **Wszyscy**.' },
                { typ: 'akapit', tekst: '**Podsumowanie miesiąca** otworzysz z karty o tej samej nazwie. Strzałkami przechodzisz między miesiącami. Zobaczysz:' },
                { typ: 'lista', punkty: [
                    'ile było należne, ile zapłacone i ile zostało;',
                    'liczbę treningów i godzin oraz średnią cenę godziny;',
                    'godziny w poszczególnych tygodniach;',
                    'wszystkie wpłaty z miesiąca;',
                    'tabelę klientów: kto zapłacił, a kto ma braki.'
                ] },
                zrzut('platnosci-10-miesiac.webp', 'Podsumowanie miesiąca z kwotą należną, zapłaconą i pozostałą oraz kafelkami treningów i godzin', 'Podsumowanie miesiąca'),
                { typ: 'akapit', tekst: 'Przycisk **Udostępnij podsumowanie** wysyła tekst z kwotami i godzinami, np. księgowej. Bez danych o zdrowiu klientów.' },
                { typ: 'akapit', tekst: 'Na liście klientów przy każdym kliencie widać plakietkę, np. **300 zł · 3 dni**, **na plus 50 zł**, **pakiet · zostało 4** albo **rozliczony**.' }
            ]
        },
        {
            id: 'archiwum',
            tytul: 'Klient w archiwum',
            bloki: [
                { typ: 'lista', punkty: [
                    '**Klient na ryczałcie:** gdy przeniesiesz go do archiwum, przestają mu powstawać nowe opłaty ryczałtu.',
                    '**Klient płacący za godzinę albo pakietem:** jego zakończone sesje nadal się liczą.',
                    '**Przywrócenie z archiwum:** ryczałt liczy się od bieżącego tygodnia albo miesiąca, bez zaległości za czas w archiwum.',
                    '**Na ekranie „Płatności”:** klient z archiwum zostaje tam tylko wtedy, gdy ma coś do zapłaty. Przy jego imieniu jest dopisek „archiwum”.'
                ] }
            ]
        }
    ],
    pytania: [
        { p: 'Zakończyłem sesję, a w płatnościach jej nie ma.', o: 'Otwórz płatności tego klienta. Pozycja dolicza się przy otwarciu. Jeśli sesja była przed dniem, w którym ustawiłeś rozliczanie, dopisz ją ręcznie (punkt 4).' },
        { p: 'Zmieniłem cennik, a stare treningi mają starą cenę.', o: 'Tak ma być. Zapisane kwoty się nie zmieniają. Pojedynczą pozycję zmienisz ołówkiem (punkt 7).' },
        { p: 'Klient ma „rozliczony”, a nic jeszcze nie płacił.', o: '„Rozliczony” znaczy, że klient nic nie jest winien. Może jeszcze nie miał żadnego treningu do zapłaty.' },
        { p: 'Klient odwołał trening za późno. Czy aplikacja sama doliczy opłatę?', o: 'Nie. Odwołanie dopisujesz sam (punkt 4) i sam decydujesz o opłacie. Ustawienie „12 / 24 / 48 h” w cenniku jest tylko podpowiedzią.' },
        { p: 'Czy klient zobaczy, ile jest mi winien?', o: 'Nie. Płatności są tylko w Twojej Strefie trenera. Nie trafiają nawet do pliku planu, który wysyłasz klientowi.' },
        { p: 'Czy płatności są w kopii zapasowej?', o: 'Tak. Kopia zapasowa zawiera całą Strefę trenera, łącznie z płatnościami.' }
    ]
};
