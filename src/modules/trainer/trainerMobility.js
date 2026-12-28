// Katalog mobility „staw po stawie” (UBB-100): ćwiczenia rozgrzewkowe i zestawy pod ruch, od którego zaczyna się trening.
// Czysta wiedza bez DOM, własnymi słowami. Osobno od ExerciseCatalog.js: mobility nie liczy się do serii ani rekordów.
// W planie rozgrzewka to zwykły tekst treningu (workout.warmup), po jednej pozycji w wierszu: „Nazwa: dawka”.

// id: [nazwa, dawka w rozgrzewce (1 seria), jak wykonać]
const RAW = {
    krotka_stopa: ['Krótka stopa', '10 na stronę', 'Stań boso. Skróć stopę, unosząc łuk, bez podwijania palców. Pięta i oba boki przodostopia zostają na ziemi.'],
    palce_stopy: ['Unoszenie palców stopy na zmianę', '10 na stronę', 'Unieś sam paluch, resztę palców dociśnij. Potem odwrotnie. Stopa się nie przechyla.'],
    rolowanie_stopy: ['Rolowanie stopy piłeczką', '30 s na stronę', 'Roluj podeszwę od pięty do palców, z naciskiem, który nie boli.'],
    pieta_palce: ['Przejścia pięta–palce', '12 powtórzeń', 'Przetaczaj ciężar z pięt na palce i z powrotem, płynnie, z wyprostowanym tułowiem.'],
    kolano_sciana: ['Kolano do ściany', '10 na stronę', 'Stopa przed ścianą, pięta na ziemi. Prowadź kolano nad drugi palec i zatrzymaj na 2 s. Kłucie z przodu kostki: zmniejsz zakres.'],
    kolysanie_kostki: ['Kołysanie kostki z obciążeniem', '10 na stronę', 'Klęk jednonóż, hantla na przednim kolanie. Wsuwaj kolano do przodu bez odrywania pięty.'],
    wspiecia: ['Pełne wspięcia na palce', '12 powtórzeń', 'Powoli w górę i do pełnego opuszczenia. Połowa na prostych, połowa na ugiętych kolanach.'],
    doprost_kolana: ['Doprost kolana z gumą', '12 na stronę', 'Guma za kolanem ciągnie do przodu. Prostuj kolano i napnij przód uda na 1 s.'],
    kroki_pietami: ['Kroki piętami z mostka', '6 powtórzeń', 'Z pozycji mostka odchodź piętami małymi krokami i wróć. Biodra nie opadają.'],
    przysiad_guma: ['Przysiad z gumą nad kolanami', '12 powtórzeń', 'Bez ciężaru. Rozpychaj gumę, kolana idą nad drugi i trzeci palec.'],
    unoszenie_nogi: ['Unoszenie prostej nogi w leżeniu', '10 na stronę', 'Na plecach, druga noga prosta na ziemi. Unoś nogę sam z biodra, bez odrywania lędźwi.'],
    gasienica: ['Gąsienica', '6 powtórzeń', 'Skłon, przejście rękami do podporu i powrót. Plecy długie, kolana lekko miękkie.'],
    dzien_dobry: ['Skłon „dzień dobry” z kijem', '10 powtórzeń', 'Kij na plecach. Cofaj biodra, aż poczujesz tył uda, bez zaokrąglania lędźwi.'],
    biodra_9090: ['Rotacje bioder 90/90', '8 na stronę', 'Siad, oba kolana ugięte pod kątem prostym. Przenoś kolana z boku na bok, tułów wysoko.'],
    wykrok_rotacja: ['Wykrok z rotacją tułowia', '5 na stronę', 'Długi wykrok, dłoń na ziemi przy stopie. Drugą rękę otwórz do sufitu, tylne biodro prosto.'],
    zginacze_klek: ['Otwieranie biodra w klęku', '8 na stronę', 'Klęk jednonóż. Napnij pośladek nogi zakrocznej i przesuń miednicę do przodu, bez wyginania pleców.'],
    mostek: ['Mostek biodrowy', '12 powtórzeń', 'Dociśnij pięty, unieś biodra i napnij pośladki na 2 s. Żebra w dole, lędźwia bez wygięcia.'],
    chod_guma: ['Chód bokiem z gumą', '10 kroków w każdą stronę', 'Guma nad kolanami, lekkie ugięcie. Krótkie kroki, kolana nie schodzą się do środka.'],
    zawias_kij: ['Zawias biodrowy z kijem', '10 powtórzeń', 'Kij dotyka głowy, pleców i kości krzyżowej. Cofaj biodra i nie gub żadnego z trzech punktów.'],
    guma_biodra: ['Przeciąganie gumy między nogami', '12 powtórzeń', 'Tyłem do zaczepu. Cofnij biodra, potem wyprostuj je mocno pośladkami, bez odchylania pleców.'],
    lekki_rdl: ['Lekki rumuński martwy ciąg', '10 powtórzeń', 'Pusty gryf albo kettlebell. Ciężar blisko nóg, plecy długie, ruch z bioder.'],
    dead_bug: ['Dead bug', '8 na stronę', 'Na plecach, lędźwia przy ziemi. Opuszczaj przeciwną rękę i nogę z długim wydechem.'],
    bird_dog: ['Bird dog', '6 na stronę', 'Klęk podparty. Wyprostuj przeciwną rękę i nogę, zatrzymaj na 2 s, biodra równo.'],
    deska_bokiem: ['Deska bokiem', '20 s na stronę', 'Łokieć pod barkiem, ciało w jednej linii. Słabszy zaczyna z kolan.'],
    napiecie_brzucha: ['Próbne napięcie brzucha', '5 oddechów', 'Wdech w brzuch i boki, potem napnij tułów jak przed uderzeniem. Utrzymaj 3 s.'],
    koci_grzbiet: ['Koci grzbiet', '8 powtórzeń', 'Klęk podparty. Powoli zaokrąglaj i prostuj cały kręgosłup, w rytmie oddechu.'],
    otwieranie_klatki: ['Otwieranie klatki, leżąc na boku', '8 na stronę', 'Kolana razem i nieruchomo. Górną rękę prowadź za siebie, ruch z odcinka piersiowego.'],
    rotacje_klek: ['Rotacje tułowia w klęku podpartym', '8 na stronę', 'Dłoń za głową. Prowadź łokieć do sufitu, biodra zostają w miejscu.'],
    wyprost_walek: ['Wyprosty piersiowe na wałku', '8 powtórzeń', 'Wałek pod łopatkami, dłonie za głową. Prostuj górę pleców, lędźwia spokojne.'],
    aniolki_sciana: ['Aniołki przy ścianie', '10 powtórzeń', 'Plecy i przedramiona przy ścianie. Przesuwaj ręce w górę i w dół, żebra nie uciekają do przodu.'],
    slizgi_sciana: ['Ślizgi rąk po ścianie', '10 powtórzeń', 'Przodem do ściany, przedramiona na niej. Przesuwaj je w górę i na końcu wypchnij łopatki.'],
    guma_nad_glowe: ['Przenoszenie gumy nad głową', '10 powtórzeń', 'Szeroki chwyt, proste ręce. Przenoś gumę przód–tył tylko w wygodnym zakresie.'],
    rozciaganie_gumy: ['Rozciąganie gumy przed sobą', '12 powtórzeń', 'Ręce na wysokości klatki. Rozciągaj gumę, łopatki w dół i do tyłu, zatrzymaj na 1 s.'],
    sciaganie_lopatek: ['Ściąganie łopatek', '10 powtórzeń', 'Stojąc, zsuń łopatki w dół i do tyłu i przytrzymaj 3 s. Barki z dala od uszu.'],
    guma_proste_rece: ['Ściąganie gumy na prostych rękach', '12 powtórzeń', 'Guma zaczepiona wysoko. Ściągaj ją do ud, czując boki pleców.'],
    pompki_lopatkowe: ['Pompki łopatkowe', '10 powtórzeń', 'Podpór, łokcie proste. Zbliżaj i rozsuwaj same łopatki.'],
    rotacja_zewn: ['Rotacja zewnętrzna z gumą', '12 na stronę', 'Łokieć przy tułowiu pod kątem prostym. Odwodź dłoń na zewnątrz, lekki opór.'],
    guma_do_czola: ['Przyciąganie gumy do czoła', '12 powtórzeń', 'Ciągnij do twarzy, na końcu obróć dłonie do tyłu. Barki nisko.'],
    ytw: ['Y-T-W w opadzie', '5 każdej litery', 'Opad tułowia, ręce układają kolejno litery Y, T i W. Bez ciężaru, zatrzymaj na 1 s.'],
    zwis: ['Krótki zwis na drążku', '15 s', 'Zwis z lekko ściągniętymi łopatkami. Słabszy opiera stopy o podłogę.'],
    nadgarstki: ['Mobilizacja nadgarstków', '30 s', 'Klęk podparty. Przenoś ciężar w przód, w tył i na boki nad dłońmi.'],
    guma_triceps: ['Prostowanie przedramion z gumą', '15 powtórzeń', 'Łokcie przy tułowiu, lekki opór, pełny wyprost.'],
    guma_biceps: ['Lekkie uginanie z gumą', '12 powtórzeń', 'Kilka powtórzeń nachwytem, kilka uchwytem młotkowym. Tylko dla ukrwienia.'],
    obroty_przedramion: ['Obroty przedramion', '10 na stronę', 'Łokieć przy tułowiu. Obracaj dłoń w górę i w dół w pełnym zakresie.'],
};

export const MOBILITY = Object.freeze(Object.fromEntries(Object.entries(RAW).map(([id, [name, dose, how]]) => [id, Object.freeze({ id, name, dose, how })])));

const seg = (joint, why, ...ids) => Object.freeze({ joint, why, ids: Object.freeze(ids) });

// Zestawy pod ruch, zawsze od dołu do góry. Pierwsze ćwiczenie stawu to propozycja domyślna.
export const MOBILITY_SETS = Object.freeze({
    przysiad: Object.freeze({ label: 'Przysiad', segments: Object.freeze([
        seg('Stopa', 'stabilne podparcie', 'krotka_stopa', 'palce_stopy', 'rolowanie_stopy'),
        seg('Staw skokowy i łydka', 'głębokość bez odrywania pięt', 'kolano_sciana', 'kolysanie_kostki', 'wspiecia'),
        seg('Kolano, przód i tył uda', 'kolano nad stopą', 'przysiad_guma', 'doprost_kolana', 'kroki_pietami'),
        seg('Biodro, zginacze i pośladki', 'zakres i praca pośladków', 'biodra_9090', 'wykrok_rotacja', 'mostek', 'chod_guma'),
        seg('Brzuch i lędźwia', 'sztywny tułów', 'dead_bug', 'bird_dog', 'deska_bokiem', 'napiecie_brzucha'),
        seg('Odcinek piersiowy, łopatki i barki', 'wyprostowane plecy pod ciężarem', 'aniolki_sciana', 'otwieranie_klatki', 'rozciaganie_gumy'),
    ]) }),
    zawias: Object.freeze({ label: 'Martwy ciąg', segments: Object.freeze([
        seg('Stopa i staw skokowy', 'równe podparcie', 'krotka_stopa', 'pieta_palce', 'kolano_sciana'),
        seg('Kolano, tył i przód uda', 'przygotowany tył uda', 'unoszenie_nogi', 'gasienica', 'dzien_dobry'),
        seg('Biodro i pośladki', 'ruch z bioder, nie z pleców', 'zawias_kij', 'mostek', 'guma_biodra'),
        seg('Brzuch i kręgosłup', 'neutralne plecy', 'bird_dog', 'koci_grzbiet', 'napiecie_brzucha'),
        seg('Łopatki, plecy i chwyt', 'ciężar blisko ciała', 'guma_proste_rece', 'sciaganie_lopatek', 'zwis'),
    ]) }),
    biodra: Object.freeze({ label: 'Hip thrust', segments: Object.freeze([
        seg('Stopa i staw skokowy', 'nacisk na pięty', 'krotka_stopa', 'kolano_sciana', 'pieta_palce'),
        seg('Kolano, przód i tył uda', 'kolana w linii ze stopami', 'przysiad_guma', 'kroki_pietami', 'unoszenie_nogi'),
        seg('Biodro i pośladki', 'pełny wyprost bioder', 'mostek', 'chod_guma', 'zginacze_klek', 'biodra_9090'),
        seg('Brzuch i lędźwia', 'żebra w dole, bez wyginania pleców', 'dead_bug', 'bird_dog', 'napiecie_brzucha'),
        seg('Odcinek piersiowy', 'swobodne oparcie o ławkę', 'wyprost_walek', 'otwieranie_klatki', 'koci_grzbiet'),
    ]) }),
    wyciskanie: Object.freeze({ label: 'Wyciskanie leżąc', segments: Object.freeze([
        seg('Stopy, biodra i pośladki', 'stabilna pozycja na ławce', 'mostek', 'zginacze_klek'),
        seg('Brzuch i odcinek piersiowy', 'ruch w piersiowym, nie w lędźwiach', 'wyprost_walek', 'otwieranie_klatki', 'dead_bug'),
        seg('Łopatki i plecy', 'łopatki w dole i z tyłu', 'rozciaganie_gumy', 'pompki_lopatkowe', 'guma_proste_rece'),
        seg('Bark', 'stabilny staw ramienny', 'rotacja_zewn', 'guma_do_czola', 'aniolki_sciana'),
        seg('Łokcie i nadgarstki', 'pewny chwyt', 'nadgarstki', 'guma_triceps'),
    ]) }),
    nad_glowe: Object.freeze({ label: 'Barki, wyciskanie nad głowę', segments: Object.freeze([
        seg('Biodra i pośladki', 'miednica bez przodopochylenia', 'mostek', 'zginacze_klek'),
        seg('Brzuch', 'żebra nie uciekają do przodu', 'dead_bug', 'deska_bokiem', 'napiecie_brzucha'),
        seg('Odcinek piersiowy', 'ręce nad głową bez wyginania lędźwi', 'wyprost_walek', 'otwieranie_klatki', 'rotacje_klek'),
        seg('Łopatki', 'ściąganie i kontrola łopatek', 'sciaganie_lopatek', 'slizgi_sciana', 'rozciaganie_gumy', 'pompki_lopatkowe'),
        seg('Bark', 'dogrzane barki', 'rotacja_zewn', 'aniolki_sciana', 'guma_nad_glowe', 'guma_do_czola'),
    ]) }),
    wioslowanie: Object.freeze({ label: 'Wiosłowanie i przyciąganie', segments: Object.freeze([
        seg('Stopa, kostka i kolana', 'stabilna baza', 'krotka_stopa', 'kolano_sciana'),
        seg('Biodro i tył uda', 'pewny opad tułowia', 'zawias_kij', 'lekki_rdl', 'mostek'),
        seg('Brzuch, lędźwia i odcinek piersiowy', 'spokojne plecy', 'koci_grzbiet', 'bird_dog', 'rotacje_klek'),
        seg('Łopatki', 'ruch zaczyna się od łopatek', 'sciaganie_lopatek', 'rozciaganie_gumy', 'ytw', 'guma_proste_rece'),
        seg('Łokcie i chwyt', 'mocny chwyt', 'guma_biceps', 'obroty_przedramion', 'zwis'),
    ]) }),
});

export const MOBILITY_COUNT = 5;
export const CARDIO_LINE = 'Cardio 3 min: rower, orbitrek, wioślarz albo SkiErg';

// Stawy pierwszego ruchu ważniejsze dla rozgrzewki (gdy zestaw ma więcej stawów niż miejsc na liście).
const KEY_FIRST = { przysiad: [1, 3, 2, 4, 5], zawias: [2, 1, 3, 4], biodra: [2, 3, 1], wyciskanie: [2, 3, 1], nad_glowe: [3, 4, 2, 1], wioslowanie: [3, 2, 1] };

// Mobility treningu: 3 ćwiczenia pod pierwszy ruch i 2 pod drugi, bez powtórzeń, ułożone od dołu do góry.
export function pickMobility(setIds, count = MOBILITY_COUNT) {
    const sets = [...new Set(setIds)].filter((id) => MOBILITY_SETS[id]);
    if (!sets.length) return [];
    const out = [];
    const take = (setId, n) => {
        const { segments } = MOBILITY_SETS[setId];
        const order = [...KEY_FIRST[setId], ...segments.keys()].filter((x, i, a) => a.indexOf(x) === i && segments[x]);
        for (const i of order) {
            if (n <= 0 || out.length >= count) return;
            const id = segments[i].ids.find((x) => !out.includes(x));
            if (id) { out.push(id); n--; }
        }
    };
    if (sets.length > 1) {
        take(sets[0], Math.ceil(count / 2));
        take(sets[1], Math.floor(count / 2));
    }
    for (const id of sets) take(id, count - out.length);
    return sortMobility(out);
}

// Kolejność od stopy po dłonie, wspólna dla wszystkich zestawów (jak w katalogu RAW).
const ORDER = Object.keys(RAW);
export function sortMobility(ids) {
    return [...new Set(ids)].filter((id) => MOBILITY[id]).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
}

export const mobilityLine = (id) => `${MOBILITY[id].name}: ${MOBILITY[id].dose}`;

export function warmupText(ids, firstExercise) {
    return [CARDIO_LINE, ...ids.filter((id) => MOBILITY[id]).map(mobilityLine),
        firstExercise ? `2 lekkie serie wstępne: ${firstExercise}` : null].filter(Boolean).join('\n');
}

const BY_NAME = new Map(Object.values(MOBILITY).map((m) => [m.name.toLocaleLowerCase('pl'), m]));

// Tekst rozgrzewki → pozycje do odhaczenia. Wiersz „Nazwa: dawka” z katalogu dostaje opis wykonania.
export function parseWarmup(text) {
    return String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
        const m = BY_NAME.get(line.split(':')[0].trim().toLocaleLowerCase('pl'));
        return { text: line, how: m ? m.how : '' };
    });
}
