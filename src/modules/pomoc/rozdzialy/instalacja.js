// Rozdział 1 pomocy: Instalacja. Treść zatwierdzona przez właściciela, obrazy w img/pomoc/.

const szkic = (plik, opis, podpis) => ({ plik, opis, szkic: true, ...(podpis ? { podpis } : {}) });

export default {
    id: 'instalacja',
    tytul: 'Instalacja',
    opis: 'iPhone i Android, aktualizacje, nowy telefon',
    ikona: 'smartphone',
    sciezka: 'Przeglądarka w telefonie → adres aplikacji',
    wstep: [
        { typ: 'akapit', tekst: 'BodyBuild instalujesz prosto z przeglądarki, bez App Store i Google Play. Zajmuje to minutę. Potem aplikacja ma własną ikonę na ekranie telefonu, otwiera się na pełnym ekranie i działa bez internetu.' },
        { typ: 'adres', etykieta: 'Adres aplikacji', tekst: 'lukaszdudzinski.github.io/Ukis-BodyBuild' }
    ],
    sekcje: [
        {
            id: 'strona',
            tytul: 'Otwórz stronę aplikacji',
            bloki: [
                { typ: 'kroki', kroki: [
                    { tekst: 'Otwórz adres aplikacji na telefonie. Na iPhonie użyj **Safari**, na Androidzie **Chrome**.' },
                    { tekst: 'Zobaczysz stronę powitalną. Dotknij **Zainstaluj aplikację**. Strona przewinie się do instrukcji dla Twojego telefonu.' }
                ] },
                { typ: 'obraz', obraz: { plik: 'instalacja-01-strona.webp', opis: 'Strona powitalna BodyBuild z przyciskiem Zainstaluj aplikację', podpis: 'Strona powitalna w przeglądarce' } },
                { typ: 'ramka', rodzaj: 'wskazowka', tekst: 'Czytasz to na komputerze? Otwórz adres na telefonie. Aplikacja jest zrobiona z myślą o nim.' }
            ]
        },
        {
            id: 'iphone',
            tytul: 'iPhone (Safari)',
            bloki: [
                { typ: 'kroki', kroki: [
                    { tekst: 'Na dole ekranu, z lewej strony paska adresu, dotknij **menu** (trzy kreski).', obraz: szkic('szkic-ios-1.svg', 'Szkic: przycisk menu z lewej strony paska adresu w Safari', 'Szkic Safari') },
                    { tekst: 'Wybierz **Udostępnij**.', obraz: szkic('szkic-ios-2.svg', 'Szkic: menu Safari z pozycją Udostępnij') },
                    { tekst: 'Dotknij **Pokaż więcej**.', obraz: szkic('szkic-ios-3.svg', 'Szkic: okno Udostępnij z przyciskiem Pokaż więcej') },
                    { tekst: 'Na liście wybierz **Do ekranu głównego**. Jeśli jej nie widzisz, przewiń listę w dół.', obraz: szkic('szkic-ios-4.svg', 'Szkic: lista z pozycją Do ekranu głównego') },
                    { tekst: 'Zostaw włączony przełącznik **Otwórz jako aplikację**. Dotknij **Dodaj** w prawym górnym rogu.', obraz: szkic('szkic-ios-5.svg', 'Szkic: okno z przyciskiem Dodaj i włączonym przełącznikiem Otwórz jako aplikację') }
                ] },
                { typ: 'akapit', tekst: 'Te kroki dotyczą **iOS 26 i nowszego**. Na ekranie telefonu pojawi się ikona **Uki\'s BodyBuild**.' },
                { typ: 'ramka', rodzaj: 'wskazowka', tekst: '**Starszy iPhone (iOS 18 lub wcześniejszy)?** Ikona **Udostępnij** jest od razu na dolnym pasku Safari. Dotknij jej, przewiń listę w dół i wybierz **Do ekranu początkowego**, a potem **Dodaj**.' },
                { typ: 'obraz', obraz: { plik: 'instalacja-02-iphone.webp', opis: 'Te same kroki dla iPhone\'a na stronie powitalnej', podpis: 'Te same kroki znajdziesz też na stronie powitalnej' } },
                { typ: 'ramka', rodzaj: 'uwaga', tekst: 'Zawsze otwieraj aplikację z nowej ikony. Na iPhonie dane w Safari i w aplikacji z ikony są osobne. Trening zapisany w Safari nie pojawi się w aplikacji.' }
            ]
        },
        {
            id: 'android',
            tytul: 'Android (Chrome)',
            bloki: [
                { typ: 'kroki', kroki: [
                    { tekst: 'W prawym górnym rogu dotknij **menu** (trzy kropki).', obraz: szkic('szkic-android-1.svg', 'Szkic: trzy kropki w prawym górnym rogu Chrome', 'Szkic Chrome') },
                    { tekst: 'Wybierz **Zainstaluj aplikację**. Jeśli tej pozycji nie ma, wybierz **Dodaj do ekranu głównego**.', obraz: szkic('szkic-android-2.svg', 'Szkic: menu Chrome z pozycją Zainstaluj aplikację') },
                    { tekst: 'W oknie, które się pojawi, dotknij **Zainstaluj**.', obraz: szkic('szkic-android-3.svg', 'Szkic: okno z przyciskiem Zainstaluj') }
                ] },
                { typ: 'akapit', tekst: 'Po chwili ikona **Uki\'s BodyBuild** pojawi się na ekranie głównym albo na liście aplikacji.' },
                { typ: 'obraz', obraz: { plik: 'instalacja-03-android.webp', opis: 'Te same kroki dla Androida na stronie powitalnej', podpis: 'Kroki dla Androida na stronie powitalnej' } },
                { typ: 'ramka', rodzaj: 'wskazowka', tekst: 'Przycisk **Wstecz** w Androidzie zamyka otwarte okno i cofa do poprzedniego ekranu, a w Menu pyta **Zamknąć aplikację?** i dopiero kolejne **Wstecz** zamyka aplikację (po zaznaczeniu **Nie pokazuj więcej** wystarczy jedno).' }
            ]
        },
        {
            id: 'start',
            tytul: 'Pierwsze uruchomienie',
            bloki: [
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij nowej ikony **Uki\'s BodyBuild**.' },
                    { tekst: 'Przywita Cię Edward, wirtualny asystent. W polu **Jak mam się do Ciebie zwracać?** wpisz imię albo nick.' },
                    { tekst: 'Dotknij **Zaczynamy**.' }
                ] },
                { typ: 'obraz', obraz: { plik: 'instalacja-04-powitanie.webp', opis: 'Okno powitania z polem na imię i przyciskiem Zaczynamy', podpis: 'Okno powitania' } },
                { typ: 'ramka', rodzaj: 'prywatnosc', tekst: 'Twoje dane zostają tylko w tym telefonie. Nie trafiają na żaden serwer. Dlatego warto robić kopię zapasową (punkt 6).' }
            ]
        },
        {
            id: 'aktualizacje',
            tytul: 'Aktualizacje',
            bloki: [
                { typ: 'akapit', tekst: 'Gdy pojawi się nowa wersja, na dole ekranu, nad menu, zobaczysz pomarańczowy pasek **Dostępna nowa wersja**. Nic nie zainstaluje się samo, bez Twojej zgody.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij **Co nowego?**, jeśli chcesz najpierw zobaczyć listę zmian.' },
                    { tekst: 'Dotknij **Zaktualizuj**. Aplikacja uruchomi się ponownie i sama pokaże okno **Co nowego**.' }
                ] },
                { typ: 'obraz', obraz: { plik: 'instalacja-05-aktualizacja.webp', opis: 'Pomarańczowy pasek aktualizacji z przyciskami Co nowego, Wstrzymaj i Zaktualizuj', podpis: 'Pasek aktualizacji nad dolnym menu' } },
                { typ: 'lista', punkty: [
                    '**Wstrzymaj**: pasek zniknie do następnego otwarcia aplikacji. Zaktualizujesz później, na przykład po treningu.',
                    'Ważna poprawka ma pasek **Ważna aktualizacja** z opisem powodu i bez przycisku Wstrzymaj.',
                    'Twoje dane zostają bez zmian. Aktualizacja zmienia tylko aplikację.'
                ] },
                { typ: 'ramka', rodzaj: 'wskazowka', tekst: 'Listę wszystkich zmian znajdziesz też w **Profilu**, w pozycji **Co nowego w aplikacji**.' }
            ]
        },
        {
            id: 'nowy-telefon',
            tytul: 'Nowy telefon albo ponowna instalacja',
            bloki: [
                { typ: 'ramka', rodzaj: 'uwaga', tekst: 'Usunięcie ikony aplikacji usuwa wszystkie Twoje dane z telefonu. Najpierw zrób kopię zapasową.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Na starym telefonie dotknij **Serwis** (klucz, ostatni przycisk w dolnym menu).' },
                    { tekst: 'W karcie **Kopia zapasowa** dotknij **Utwórz kopię**. Zapisz plik tam, gdzie znajdziesz go na nowym telefonie, np. na Dysku Google albo w iCloud, albo wyślij go sobie mailem.' },
                    { tekst: 'Na nowym telefonie zainstaluj aplikację (punkty 1–3) i otwórz ją z ikony.' },
                    { tekst: 'W **Serwisie** dotknij **Przywróć z pliku** i wybierz zapisany plik kopii.' }
                ] },
                { typ: 'obraz', obraz: { plik: 'instalacja-06-kopia.webp', opis: 'Ekran Serwis z przyciskami Utwórz kopię i Przywróć z pliku', podpis: 'Serwis → Kopia zapasowa' } }
            ]
        }
    ],
    pytania: [
        { p: 'Otwieram adres i znowu widzę stronę z instrukcją, a nie aplikację.', o: 'Otworzyłeś adres w przeglądarce. Strona z instrukcją pokazuje się tylko tam. Aplikację uruchamiaj z ikony na ekranie telefonu.' },
        { p: 'Na iPhonie nie widzę „Do ekranu głównego”.', o: 'Sprawdź, czy jesteś w Safari. Po **Udostępnij** dotknij **Pokaż więcej** i przewiń listę w dół. Jeśli używasz innej przeglądarki, skopiuj adres i otwórz go w Safari.' },
        { p: 'Na Androidzie w menu nie ma „Zainstaluj aplikację”.', o: 'Wybierz **Dodaj do ekranu głównego**, a potem **Zainstaluj**. Jeśli aplikacja jest już zainstalowana, Chrome może nie pokazać tej pozycji. Poszukaj ikony na ekranie głównym albo na liście aplikacji. Jeśli używasz innej przeglądarki, otwórz adres w Chrome.' },
        { p: 'Czy potrzebuję internetu?', o: 'Do instalacji i aktualizacji tak. Trening, dietę i pomiary zapiszesz bez internetu. Internet jest potrzebny do funkcji AI, np. do rozpoznawania posiłku ze zdjęcia.' },
        { p: 'Mam kilka telefonów. Czy dane same się przeniosą?', o: 'Nie. Każdy telefon ma swoje dane. Przenosisz je kopią zapasową (punkt 6).' }
    ]
};
