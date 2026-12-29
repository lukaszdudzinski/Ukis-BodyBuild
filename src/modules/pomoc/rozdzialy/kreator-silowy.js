// Rozdział pomocy: kreator treningu siłowego w Strefie trenera (UBB-100).

export default {
    id: 'kreator-silowy',
    tytul: 'Kreator siłowy',
    opis: 'Plan klienta z wywiadu, rozgrzewka i katalog mobility',
    ikona: 'dumbbell',
    sciezka: 'Strefa trenera → Kreator → „Siłowy”',
    wstep: [
        { typ: 'akapit', tekst: 'Kreator układa plan siłowy klienta: podział, ćwiczenia, serie, przerwy, rozgrzewkę i kolejne tygodnie. Czyta przy tym wywiad. Wszystko możesz zmienić przed zapisem i później w planie.' },
        { typ: 'akapit', tekst: 'Działa bez internetu. Dane klienta nie opuszczają telefonu.' }
    ],
    sekcje: [
        {
            id: 'ulozenie',
            tytul: 'Ułóż plan',
            bloki: [
                { typ: 'kroki', kroki: [
                    { tekst: 'W zakładce **Kreator** dotknij **Siłowy** i wybierz klienta. To samo zrobisz z karty klienta: **Plan**, potem **Ułóż kreatorem**.' },
                    { tekst: 'Sprawdź, ile razy w tygodniu i w które dni, podział (**FBW** albo **Split**), poziom, czas treningu i sprzęt. Dopisek „z wywiadu” pokazuje, co kreator odczytał sam.', obraz: { plik: 'kreator-silowy-01-krok.webp', opis: 'Karta Ile razy w tygodniu z dopiskiem z wywiadu, wybranymi trzema treningami i dniami Pn, Śr, Pt' } },
                    { tekst: 'Włącz **Dodatkowy trening**, jeśli klient czasem ma czas na jeszcze jeden, lżejszy trening. Są w nim małe partie: łydki, barki, ręce i brzuch.' },
                    { tekst: 'Dotknij **Dalej**. Wybierz cel, najwyżej trzy priorytety i liczbę tygodni.' },
                    { tekst: 'Dotknij **Ułóż plan**.' }
                ] },
                { typ: 'akapit', tekst: 'Z propozycji możesz wrócić do ustawień przyciskiem **Zmień ustawienia** albo strzałką **Wstecz**. Twoje zmiany ćwiczeń zostają. Jeśli po ręcznych zmianach dotkniesz **Ułóż plan** jeszcze raz, aplikacja najpierw zapyta, bo nowy plan je zastąpi. Bez zmiany ustawień wrócisz do propozycji przyciskiem **Wróć do propozycji**.' },
                { typ: 'ramka', rodzaj: 'prywatnosc', tekst: '**Cel własnymi słowami** to Twoja notatka. Widzisz ją w planie, a w pliku dla klienta jej nie ma.' }
            ]
        },
        {
            id: 'propozycja',
            tytul: 'Popraw propozycję i zapisz',
            bloki: [
                { typ: 'obraz', obraz: { plik: 'kreator-silowy-02-propozycja.webp', opis: 'Lista ćwiczeń treningu A w propozycji, z seriami, przerwami i przyciskiem Zamień przy każdym' } },
                { typ: 'lista', punkty: [
                    'Dotknij nazwy treningu, żeby go rozwinąć. Obok widzisz dzień i szacowany czas z rozgrzewką.',
                    '**Zaczyna się od**: zmienia partię na początku treningu. Ten jeden trening ułoży się od nowa.',
                    '**Zamień**: podaje inne ćwiczenia na ten sam ruch. Jest tam też **Inne z katalogu** i **Usuń**.',
                    '**Serie w tygodniu**: liczba serii na partię, policzona z ćwiczeń w planie. Gdy któraś partia ma ich za mało, kreator napisze, co pomoże: dłuższy trening, więcej dni albo dodanie ćwiczenia.'
                ] },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij **Zapisz jako plan klienta**. Jeśli klient ma już aktywny plan, aplikacja zapyta, czy go zastąpić. Stary plan trafi do Archiwum.' },
                    { tekst: 'Ciężary, tempo i progresję dopisz w planie, przyciskiem **Edytuj**.' }
                ] },
                { typ: 'ramka', rodzaj: 'uwaga', tekst: 'Kreator sam nie omija ćwiczeń przy urazach. Pokazuje uwagi zdrowotne z wywiadu, a ćwiczenia zamieniasz Ty.' }
            ]
        },
        {
            id: 'z-pliku',
            tytul: 'Wczytaj gotowy plan z pliku',
            bloki: [
                { typ: 'akapit', tekst: 'Plan zapisany w pliku BodyBuild (np. wysłany wcześniej innemu klientowi przyciskiem **Wyślij plan**) wczytasz do karty każdego klienta.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Otwórz kartę klienta i dotknij **Plan**, potem **Wczytaj z pliku**. Wybierz plik.' },
                    { tekst: 'Plan otworzy się w edytorze. Sprawdź datę startu, dni i ciężary.' },
                    { tekst: 'Dotknij **Zapisz**. Dopóki tego nie zrobisz, klient ma swój dotychczasowy plan.' }
                ] }
            ]
        },
        {
            id: 'rozgrzewka',
            tytul: 'Rozgrzewka i mobility',
            bloki: [
                { typ: 'akapit', tekst: 'Każdy trening dostaje 3 minuty cardio i 5 ćwiczeń mobility pod pierwsze ruchy. Dotknij ćwiczenia, żeby zobaczyć, jak je wykonać.' },
                { typ: 'obraz', obraz: { plik: 'kreator-silowy-03-rozgrzewka.webp', opis: 'Karta Rozgrzewka w trakcie treningu z klientem, z polami do odhaczania', podpis: 'Rozgrzewka w trakcie treningu' } },
                { typ: 'lista', punkty: [
                    '**Zmień** przy rozgrzewce otwiera listę staw po stawie, od stopy w górę. Zaznaczasz, co ma zostać.',
                    'W trakcie treningu z planu karta **Rozgrzewka** jest nad ćwiczeniami. Pozycje odhaczasz po kolei.',
                    '**Katalog mobility** w zakładce Kreator pokazuje wszystkie zestawy, także bez klienta.'
                ] }
            ]
        }
    ],
    pytania: [
        { p: 'Co znaczy „nogi 15 / 10” z wykrzyknikiem w planie?', o: 'Pierwsza liczba to serie na tę grupę mięśni w tygodniu, druga to Twój limit. Wykrzyknik tylko ostrzega, że limit jest przekroczony, i niczego nie blokuje. Dotknij napisu, żeby zobaczyć, z których ćwiczeń są te serie, i zmienić limit. Łydki liczą się osobno od nóg.' },
        { p: 'Skąd kreator bierze liczbę serii i powtórzeń?', o: 'Z celu i poziomu klienta. Początkujący zaczyna od 3 tygodni wprowadzenia, a co kilka tygodni jest lżejszy tydzień.' },
        { p: 'Dlaczego w krótkim treningu brakuje łydek albo rąk?', o: 'Kreator pilnuje wybranego czasu. Gdy trening się nie mieści, najpierw skraca łydki, ręce i brzuch. Nogi, plecy, klatka i barki mają pierwszeństwo. W treningu na pół godziny mają jednak mniej serii, a kreator napisze pod planem, której partii brakuje. Wybierz dłuższy czas albo dodaj ćwiczenie sam.' },
        { p: 'Strefa zablokowała się w trakcie układania. Czy muszę zaczynać od nowa?', o: 'Nie. Odblokuj Strefę i wybierz tego samego klienta w kreatorze. Dotknij **Wróć do propozycji** albo **Zacznij od nowa**. Jeśli zmienisz ustawienia, na przykład cel albo liczbę treningów, przycisk **Wróć do propozycji** zniknie, bo plan był ułożony z innych. Wróci, gdy przywrócisz poprzednie ustawienia. Po całkowitym zamknięciu aplikacji niezapisana propozycja przepada.' },
        { p: 'Klient nie ma wywiadu. Czy kreator zadziała?', o: 'Tak. Wtedy sam wybierasz wszystkie odpowiedzi.' }
    ]
};
