// Rozdział pomocy: Dieta. Obrazy w img/pomoc/.

const zrzut = (plik, opis, podpis) => ({ typ: 'obraz', obraz: { plik, opis, ...(podpis ? { podpis } : {}) } });

export default {
    id: 'dieta',
    tytul: 'Dieta',
    opis: 'Cel kaloryczny, makroskładniki, posiłki i historia 30 dni',
    ikona: 'utensils',
    sciezka: 'Menu → kafelek „Dieta”',
    wstep: [
        { typ: 'akapit', tekst: 'Ekran **Dieta** pokazuje, ile kalorii i makroskładników zjadłeś dzisiaj oraz jak blisko jesteś swojego dziennego celu. Posiłek zapisujesz ręcznie, także ze zdjęciem.' },
        { typ: 'akapit', tekst: 'Cel kalorii i makro aplikacja wylicza sama z Twoich pomiarów. Możesz go też wpisać ręcznie.' }
    ],
    sekcje: [
        {
            id: 'start',
            tytul: 'Podsumowanie dnia',
            bloki: [
                { typ: 'kroki', kroki: [
                    { tekst: 'Na ekranie głównym Menu dotknij kafelka **Dieta**.' },
                    { tekst: 'Na górze zobaczysz kartę podsumowania z kołem kalorii. W środku koła jest liczba zjedzonych kalorii oraz Twój cel, np. „z 2200 kcal”.', obraz: { plik: 'dieta-01-ekran.webp', opis: 'Góra ekranu Dieta z kartą podsumowania dnia, kołem kalorii i zaznaczonym kołem zębatym ustawień zapotrzebowania', podpis: 'Ekran Dieta i koło zębate ustawień' } }
                ] },
                { typ: 'akapit', tekst: 'Obok celu kalorii widać małą ikonę źródła:' },
                { typ: 'lista', punkty: [
                    'ikona iskierek: cel wyliczony automatycznie z Twoich pomiarów;',
                    'ikona dłoni: cel ustawiony ręcznie;',
                    'brak ikony i 2000 kcal: w Pomiarach nie ma jeszcze wagi, więc aplikacja pokazuje wartość startową i podpowiedź **Dodaj pomiar (waga, wzrost), żeby wyliczyć cel.**'
                ] },
                { typ: 'akapit', tekst: 'Karta pokazuje, jak daleko jesteś od celu:' },
                { typ: 'lista', punkty: [
                    'poniżej celu w kole widać, ile kalorii zostało, np. „zostało 1290”, a przy makroskładnikach pomarańczowe „brakuje 60 g” (przy białku do dolnej granicy widełek);',
                    'zielone **cel osiągnięty** pojawia się od celu w górę: przy kaloriach do 5% ponad cel, przy węglach i tłuszczach do 10% ponad cel, przy białku zawsze;',
                    'powyżej tych progów liczby są czerwone, np. „340 za dużo” albo „25 g za dużo”, liczone od celu, a przy kaloriach pod kołem jest też pasek **Cel przekroczony o … kcal**.'
                ] }
            ]
        },
        {
            id: 'cel',
            tytul: 'Ustaw cel kaloryczny',
            bloki: [
                { typ: 'akapit', tekst: 'Aplikacja liczy zapotrzebowanie ze wzoru Mifflin-St Jeor na podstawie najnowszej wagi i wzrostu z Pomiarów, płci oraz roku urodzenia.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'W prawym górnym rogu ekranu Dieta dotknij koła zębatego (**Ustawienia zapotrzebowania**). To samo okno otworzysz też przez **Profil → Cel kaloryczny**.' },
                    { tekst: 'Wybierz **Aktywność i treningi** (od „Praca siedząca (brak treningów)” do „Bardzo wysoka (praca fiz. + treningi)”).' },
                    { tekst: 'Wybierz **Obecny cel**: **Redukcja (−20%)**, **Utrzymanie wagi** albo **Budowa masy (+10%)**.' },
                    { tekst: 'Wpisz **Rok urodzenia** (np. 1990), żeby wyliczenie uwzględniało Twój wiek.' },
                    { tekst: 'Dotknij **Zapisz ustawienia**.', obraz: { plik: 'dieta-02-cel.webp', opis: 'Arkusz Cel kaloryczny z polami aktywności, celu, roku urodzenia, kalorii i zaznaczonym przyciskiem Zapisz ustawienia', podpis: 'Okno Cel kaloryczny' } }
                ] },
                { typ: 'akapit', tekst: '**Własny cel kaloryczny i powrót do wyliczonego:**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'W oknie **Cel kaloryczny** dotknij pola **Cel kaloryczny (kcal)** i wpisz własną liczbę od 800 do 6000 kcal.', obraz: { plik: 'dieta-03-cel-reczny.webp', opis: 'Pole Cel kaloryczny z ręcznie wpisaną liczbą, napisem Wyliczony i zaznaczonym przyciskiem Przywróć wyliczony', podpis: 'Ręczny cel i powrót do wyliczonego' } },
                    { tekst: 'Dotknij **Zapisz ustawienia**. Zmiana wagi ani aktywności nie nadpisze takiego celu.' },
                    { tekst: 'Żeby wrócić do automatycznego wyliczenia, otwórz okno ponownie i dotknij **Przywróć wyliczony** (obok widać aktualnie wyliczoną wartość).' },
                    { tekst: 'Dotknij **Zapisz ustawienia**.' }
                ] },
                { typ: 'ramka', rodzaj: 'wskazowka', tekst: 'Zmiany w oknie zapisują się dopiero po dotknięciu **Zapisz ustawienia**. Zamknięcie krzyżykiem albo dotknięciem ciemnego tła odrzuca poprawki.' }
            ]
        },
        {
            id: 'makro',
            tytul: 'Białko, węglowodany i tłuszcze',
            bloki: [
                { typ: 'akapit', tekst: 'Po prawej stronie koła kalorii widzisz trzy wiersze makroskładników. Gdy masz zapisaną wagę w Pomiarach, obok zjedzonych gramów pojawiają się dzienne cele:' },
                { typ: 'lista', punkty: [
                    '**Białko**: widełki w gramach (np. „125 / 125–155 g”) i pasek postępu. Gdy trafisz w zakres, pasek i liczby zmieniają kolor.',
                    '**Węgle**: zjedzone gramy, orientacyjny cel („ok. X g”) i pasek postępu.',
                    '**Tłuszcze**: zjedzone gramy, orientacyjny cel, pasek postępu oraz linijka **min. X g** z bezpiecznym minimum.',
                    'Pasek węgli i tłuszczów jest zielony, gdy trafisz w cel, a czerwony, gdy zjesz za dużo.'
                ] },
                zrzut('dieta-04-makro.webp', 'Karta podsumowania dnia z kaloriami, które zostały, brakującymi gramami makroskładników i podpowiedzią Dlaczego tyle', 'Makroskładniki i podpowiedź pod kołem'),
                { typ: 'akapit', tekst: 'Pod kołem widzisz krótkie zdanie **Dlaczego tyle?**, które tłumaczy podział makro dla wybranego celu (redukcja, utrzymanie lub masa). Jeśli brakuje danych (np. wzrostu, obwodów albo świeżej wagi sprzed ponad 30 dni) lub cel kalorii jest bardzo niski, pod spodem pojawi się krótka uwaga albo podpowiedź.' }
            ]
        },
        {
            id: 'dodaj-recznie',
            tytul: 'Dodaj posiłek',
            bloki: [
                { typ: 'akapit', tekst: 'Posiłki dodaje się w karcie **Co dzisiaj jadłeś?**. Zapis działa bez internetu.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Wpisz lub podyktuj, co zjadłeś. Opis stanie się nazwą posiłku.' },
                    { tekst: 'Jeśli chcesz, dotknij **Zdjęcie** i dodaj zdjęcie posiłku.' },
                    { tekst: 'Dotknij **Dodaj posiłek**.' },
                    { tekst: 'Wpisz **Kalorie**, **Białko**, **Węgle** i **Tłuszcze**, np. z etykiety. Bez wpisanych kalorii aplikacja policzy je z makroskładników.' },
                    { tekst: 'Dotknij **Zapisz posiłek**. Wpis pojawi się na liście i w sumie dnia.' }
                ] },
                { typ: 'akapit', tekst: 'Wystarczy sama nazwa albo samo zdjęcie. Posiłek bez liczb zapisze się z wartością 0 kcal.' }
            ]
        },
        {
            id: 'dodaj-ai',
            tytul: 'Dodaj posiłek przez AI',
            bloki: [
                { typ: 'ramka', rodzaj: 'uwaga', tekst: '**Funkcje AI są jeszcze w testach i na razie nie są dostępne dla wszystkich.** Przycisk **Analizuj z AI** pokaże tylko tę informację. Posiłek zapisz przyciskiem **Dodaj posiłek**. Opis poniżej dotyczy działającego AI.' },
                { typ: 'akapit', tekst: 'AI liczy posiłek z karty **Co dzisiaj jadłeś?**. Wystarczy opis słowami, samo zdjęcie albo jedno i drugie naraz.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Dotknij pola **Napisz lub podyktuj…** i wpisz, co zjadłeś, np. „150 g ryżu, 120 g kurczaka i brokuły”. Podaj gramaturę, także gdy dołączasz zdjęcie. Bez niej AI zgaduje wielkość porcji. Możesz też użyć mikrofonu na klawiaturze telefonu.' },
                    { tekst: 'Opcjonalnie dotknij **Zdjęcie** i wybierz z aparatu lub galerii do 3 zdjęć posiłku. Pod polem pojawią się miniatury z licznikiem, np. „Zdjęć: 1/3”.' },
                    { tekst: 'Jeśli chcesz usunąć załączone zdjęcie przed analizą, dotknij przycisku X w rogu jego miniatury.' },
                    { tekst: 'Dotknij **Analizuj z AI**.', obraz: { plik: 'dieta-05-dodaj.webp', opis: 'Karta Co dzisiaj jadłeś z wpisanym opisem posiłku, miniaturą zdjęcia i zaznaczonym przyciskiem Analizuj z AI', podpis: 'Opis posiłku, zdjęcie i analiza AI' } }
                ] },
                { typ: 'akapit', tekst: 'Podczas pracy pojawia się napis **Edward analizuje...**. Jeśli serwery AI są chwilowo obciążone, aplikacja sama ponowi próbę po kilku sekundach. Możesz wysłać do AI 20 zapytań dziennie. Wszyscy korzystają też ze wspólnej darmowej puli. Gdy limit albo pula się wyczerpie, zobaczysz komunikat, a AI wróci następnego dnia.' },
                { typ: 'ramka', rodzaj: 'uwaga', tekst: 'Analiza posiłku przez AI wymaga połączenia z internetem oraz aktywnego 7-dniowego okresu próbnego (liczonego od pierwszego uruchomienia aplikacji) albo wersji PRO. Po zakończeniu okresu próbnego przycisk **Analizuj z AI** otwiera okno **Wersja Heavy**.' }
            ]
        },
        {
            id: 'zgoda-ai',
            tytul: 'Zgoda na funkcje AI',
            bloki: [
                { typ: 'akapit', tekst: 'Przed pierwszym wysłaniem opisu lub zdjęcia aplikacja pokaże okno **Funkcje AI** z informacją, jakie dane trafiają do sztucznej inteligencji. Jeśli zgoda dotyczyła wcześniejszego opisu, aplikacja pyta ponownie, a okno ma tytuł **Zmieniliśmy model AI** albo **Nowa funkcja AI**.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Przeczytaj informację w oknie **Funkcje AI**.' },
                    { tekst: 'Dotknij **Zgadzam się**, żeby uruchomić analizę, albo **Nie teraz**, jeśli nie chcesz niczego wysyłać.', obraz: { plik: 'dieta-06-zgoda.webp', opis: 'Okno Funkcje AI z opisem danych wysyłanych do Cloudflare oraz przyciskami Nie teraz i Zgadzam się', podpis: 'Jednorazowa zgoda na funkcje AI' } }
                ] },
                { typ: 'ramka', rodzaj: 'prywatnosc', tekst: 'Opis posiłku i dołączone zdjęcia są wysyłane na serwer w Cloudflare, gdzie działa model AI Gemma. Według dokumentacji Cloudflare te dane nie służą do trenowania modeli AI. Aplikacja nie wysyła imienia, nazwiska ani danych kontaktowych. Nie wpisuj ich w opisie posiłku. Bez Twojej zgody nic nie opuszcza telefonu. Zgodę możesz cofnąć w **Profil → Zaawansowane → Cofnij zgodę na AI**.' }
            ]
        },
        {
            id: 'potwierdz',
            tytul: 'Sprawdź wynik i zapisz posiłek',
            bloki: [
                { typ: 'akapit', tekst: 'Gdy AI policzy posiłek, otworzy się okno **Potwierdź posiłek**. Zobaczysz w nim nazwę dania, dołączone zdjęcia, kalorie oraz gramy **Białko**, **Węgle** i **Tłuszcze**.' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Sprawdź nazwę posiłku, kalorie oraz wyliczone makroskładniki.' },
                    { tekst: 'Jeśli kalorie trzeba poprawić, dotknij przycisku **−** albo **+** (zmienia o 1 kcal) albo dotknij liczby w polu **Kalorie** i wpisz ją z klawiatury.' },
                    { tekst: 'Dotknij **Zapisz posiłek**, żeby dodać wpis do dzisiejszej listy, albo **Anuluj**, żeby go odrzucić.', obraz: { plik: 'dieta-07-potwierdz.webp', opis: 'Arkusz Potwierdź posiłek z nazwą dania, edycją kalorii, makroskładnikami i zaznaczonym przyciskiem Zapisz posiłek', podpis: 'Okno potwierdzenia wyniku AI' } }
                ] },
                { typ: 'akapit', tekst: 'Stuknięcie w ciemne tło poza oknem nie zamyka go, żebyś przypadkiem nie stracił gotowej odpowiedzi. Okno zamyka tylko **Anuluj** albo **Zapisz posiłek**.' },
                { typ: 'ramka', rodzaj: 'uwaga', tekst: 'Wynik AI to sugestia, która może zawierać błędy i nie zastępuje dietetyka ani lekarza. Najdokładniejszy jest, gdy w opisie podasz gramaturę. W oknie potwierdzenia poprawisz kalorie; gramy białka, węglowodanów i tłuszczów zapisują się tak, jak wyliczył model.' }
            ]
        },
        {
            id: 'lista-historia',
            tytul: 'Dzisiejsze posiłki i historia 30 dni',
            bloki: [
                { typ: 'akapit', tekst: 'Zapisane dania widać pod formularzem w sekcji **Dzisiejsze posiłki**. Każdy wiersz pokazuje nazwę, makro (`B · W · T g`), kalorie oraz ikony kopiowania i usuwania po prawej.' },
                zrzut('dieta-08-posilki.webp', 'Lista Dzisiejsze posiłki z trzema posiłkami i zaznaczoną ikoną Klonuj', 'Dzisiejsze posiłki i szybkie klonowanie'),
                { typ: 'akapit', tekst: '**Dodaj drugi raz ten sam posiłek (np. druga porcja):**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Przy wybranym posiłku dotknij ikony dwóch kartek (**Klonuj**).' },
                    { tekst: 'Identyczny wpis od razu dopisze się ponownie na dziś — bez ponownego pytania AI i bez internetu.' }
                ] },
                { typ: 'akapit', tekst: '**Usuń dzisiejszy posiłek:**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Przy posiłku dotknij ikony kosza (**Usuń**).' },
                    { tekst: 'Potwierdź w oknie „Usunąć ten posiłek?” — wpis zniknie z listy i dzisiejszej sumy kalorii.' }
                ] },
                { typ: 'akapit', tekst: 'Na dole ekranu jest karta **Historia 30 dni**. Pokazuje słupki dla ostatnich 30 dni, średnią z dni z wpisami (np. „śr. 2173 kcal”), przerywaną linię Twojego celu oraz legendę (**ponad cel**, czyli ponad 5% powyżej celu, i **dziś**).' },
                zrzut('dieta-09-historia.webp', 'Karta Historia 30 dni ze słupkami kalorii, linią celu, średnią i zaznaczonym słupkiem dnia', 'Wykres Historia 30 dni'),
                { typ: 'akapit', tekst: '**Sprawdź albo usuń posiłki z wcześniejszego dnia:**' },
                { typ: 'kroki', kroki: [
                    { tekst: 'Na wykresie **Historia 30 dni** dotknij dowolnego słupka z zapisanymi posiłkami.' },
                    { tekst: 'Obejrzyj listę wpisów w oknie **Posiłki z dnia: …**.', obraz: { plik: 'dieta-10-dzien.webp', opis: 'Arkusz Posiłki z dnia z listą posiłków z wybranego dnia historii i ikonami usuwania', podpis: 'Podgląd posiłków z wybranego dnia' } },
                    { tekst: 'Żeby usunąć wybrany wpis z tego dnia, dotknij ikony kosza (**Usuń**) obok posiłku i potwierdź.' }
                ] }
            ]
        }
    ],
    pytania: [
        { p: 'Czy mogę dodać nowy posiłek bez internetu albo bez wersji PRO?', o: 'Tak. Dotknij **Dodaj posiłek** i wpisz nazwę, kalorie i makroskładniki. Internetu wymaga tylko **Analizuj z AI**.' },
        { p: 'Dlaczego mój cel to 2000 kcal bez żadnej ikony?', o: 'W Pomiarach nie ma jeszcze zapisanej wagi. Dodaj wagę i wzrost w kafelku **Pomiary**, a aplikacja wyliczy Twój cel automatycznie.' },
        { p: 'Zmieniłem wagę w Pomiarach, ale cel kalorii w Diecie się nie zmienił.', o: 'Masz ustawiony cel ręczny (przy celu widać ikonę dłoni). Dotknij koła zębatego w prawym górnym rogu ekranu Dieta, wybierz **Przywróć wyliczony**, a potem **Zapisz ustawienia**.' },
        { p: 'AI policzyło za dużo albo za mało kalorii. Co zrobić?', o: 'W oknie **Potwierdź posiłek** popraw liczbę w polu **Kalorie** przed zapisem. Przy opisie posiłku pomaga podanie gramatury albo liczby sztuk (np. „2 jajka, 50 g chleba żytniego”).' },
        { p: 'Gdzie cofnąć zgodę na wysyłanie posiłków do AI?', o: 'Wejdź w **Profil → Zaawansowane** i dotknij **Cofnij zgodę na AI**.' }
    ]
};
