// wyglad: zar
// Klawiatura ekranowa: aplikacja zajmuje tylko widoczną część ekranu nad klawiaturą.
//
// iPhone (Safari i aplikacja z ekranu początkowego) nie zmniejsza układu strony, gdy wysuwa klawiaturę: maleje tylko
// visualViewport.height, a żeby pokazać pole z fokusem, iOS przesuwa widoczną część w dół (visualViewport.offsetTop).
// Warstwy position: fixed na cały ekran (.app-wrapper na telefonie, okno Edwarda) zostają wtedy w miejscu, więc ich
// góra (nagłówek, powitanie, górne wiersze Zeszytu) ucieka nad ekran i przewijanie nie pozwala do niej wrócić.
// Ten moduł, dopóki klawiatura jest wysunięta, ustawia na <html> klasę ukis-klawiatura i zmienne
// --ukis-vv-gora / --ukis-vv-dol (odstęp widocznej części od góry i od dołu układu); CSS (styles/zar/base.css,
// ekrany/edward.css) dosuwa do nich te warstwy. Android z klawiaturą zmniejszającą okno: brak różnicy, nic się nie dzieje.
//
// Aplikacja z ekranu początkowego (pomiar w symulatorze iOS 27.2, zgłoszenie 35, 12.12): gdy pole leży pod klawiaturą,
// iOS przewija całą stronę (window.scrollY = visualViewport.offsetTop) i zmniejsza o to window.innerHeight. Klawiaturę
// liczymy więc od wysokości układu (wysokoscUkladu), a widoczną część dla getBoundingClientRect() poprawiamy
// o przewinięcie (przesuniecieUkladu). Wcześniej moduł widział wtedy „brak klawiatury” i nagłówek Edwarda zostawał
// nad ekranem.
//
// iOS 26 (zgłoszenia 35 i 36, 11.12) nie zawsze mówi prawdę o klawiaturze:
//  - zdarzenia resize/scroll przychodzą w trakcie animacji wysuwania, a końcowe wymiary już bez zdarzenia
//    (Edward otwarty z fokusem w polu: nagłówek nad ekranem, dopóki palec nie przesunie widoku). Dlatego po każdym
//    fokusie i każdej zmianie wymiarów mierzymy jeszcze kilka razy przez ok. 1,5 s;
//  - przy podmianie klawiatury (pole tekstowe → liczby, „powt.” bez przecinka → „kg” z przecinkiem) visualViewport
//    podaje wysokość jak bez klawiatury, choć ta zostaje na ekranie, a widoczna część dalej jest przesunięta.
//    Dlatego klawiatura „trwa”, dopóki fokus jest w polu edycyjnym, gdy zgubiła się tuż po przejściu do innego pola
//    przy wysuniętej klawiaturze albo gdy widoczna część nadal jest przesunięta (offsetTop > 0; bez klawiatury iOS tego
//    nie robi). Prawdziwe schowanie klawiatury na iPhonie zdejmuje fokus. Android (strzałka wstecz chowa klawiaturę,
//    fokus zostaje): klawiatura znika bez zmiany pola i bez przesunięcia, więc aplikacja wraca na cały ekran.

export const KLAWIATURA_MIN = 100; // mniejsza różnica to pasek adresu albo pasek nad klawiaturą sprzętową
const PONOWNIE_MS = [60, 150, 300, 500, 800, 1200, 1600]; // dodatkowe pomiary po fokusie i zmianie wymiarów
const ZMIANA_POLA_MS = 1000; // tyle po przejściu do innego pola zgubienie klawiatury uznajemy za podmianę, nie schowanie

let zainstalowano = false;
// Ostatnia klawiatura zmierzona przez visualViewport: { kb, wys } (kb = 0: brak).
let ostatnia = { kb: 0, wys: 0 };
let timery = [];
let zmianaPolaAt = -Infinity; // chwila przejścia do pola edycyjnego przy wysuniętej klawiaturze
let trzymaj = false; // klawiatura zgubiona przy zmianie pola: trwa, dopóki fokus jest w polu edycyjnym

// Pole, nad którym iOS trzyma klawiaturę ekranową (nie przycisk, przełącznik ani pole daty z kółkami).
const BEZ_KLAWIATURY = /^(button|checkbox|radio|range|color|file|submit|reset|image|hidden|date|time|datetime-local|month|week)$/i;
export function poleEdycyjne(el = document.activeElement) {
    if (!el) return false;
    if (el.isContentEditable) return true;
    if (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA') return false;
    if (el.disabled || el.readOnly) return false;
    return el.tagName === 'TEXTAREA' || !BEZ_KLAWIATURY.test(el.type || 'text');
}

// Wysokość układu, do którego przypięte są warstwy position: fixed. Aplikacja z ekranu początkowego iPhone'a (zmierzone
// w symulatorze iOS 27.2, 12.12), gdy przy wysuniętej klawiaturze przewija stronę do pola (window.scrollY > 0),
// zmniejsza window.innerHeight o to przewinięcie (812 → 416, razem z visualViewport.height), więc różnica
// innerHeight − vv.height wynosi 0, choć klawiatura zasłania 396 px. Warstwy fixed zostają wtedy na pełnej wysokości 812
// (tyle podaje documentElement.clientHeight), dlatego liczymy od większej z tych wartości.
export function wysokoscUkladu() {
    return Math.max(window.innerHeight, document.documentElement.clientHeight || 0);
}

// O ile współrzędne warstw fixed (top/bottom w CSS, visualViewport.offsetTop) różnią się od współrzędnych
// getBoundingClientRect(). Zwykle 0. W aplikacji z ekranu początkowego iPhone'a po przewinięciu strony do pola
// warstwy fixed zostają przypięte do góry strony, a getBoundingClientRect() liczy od przewiniętego miejsca:
// offsetTop = pageTop = scrollY (np. 396), a okno z CSS top: 396px ma w getBoundingClientRect() top = 0.
function przesuniecieUkladu() {
    const vv = window.visualViewport;
    if (!vv || typeof vv.pageTop !== 'number') return 0;
    return Math.max(0, Math.round(vv.offsetTop + (window.scrollY || 0) - vv.pageTop));
}

// Klawiatura i widoczna część ekranu: { kb, gora, wys } we współrzędnych warstw fixed (kb = 0: brak klawiatury).
function stan() {
    const vv = window.visualViewport;
    if (!vv || Math.abs((vv.scale || 1) - 1) > 0.01) return { kb: 0, gora: 0, wys: wysokoscUkladu() }; // powiększenie dwoma palcami to nie klawiatura
    const h = Math.round(wysokoscUkladu() - vv.height);
    if (h >= KLAWIATURA_MIN) return { kb: h, gora: vv.offsetTop, wys: vv.height };
    // visualViewport „zgubił” klawiaturę przy zmianie pola, a ekran nadal jest przesunięty: klawiatura trwa.
    if (ostatnia.kb && poleEdycyjne() && (trzymaj || vv.offsetTop >= 1)) {
        return { kb: ostatnia.kb, gora: Math.min(vv.offsetTop, ostatnia.kb), wys: ostatnia.wys };
    }
    return { kb: 0, gora: vv.offsetTop, wys: vv.height };
}

// Wysokość klawiatury (0 = schowana). Przesunięcie widocznej części (offsetTop) jej nie zmienia.
export function wysokoscKlawiatury() {
    return stan().kb;
}

// Widoczna część ekranu we współrzędnych getBoundingClientRect() (Zeszyt porównuje z nią położenie pól).
export function widocznaCzesc() {
    if (!window.visualViewport) return { gora: 0, dol: wysokoscUkladu() };
    const s = stan();
    const gora = s.gora - przesuniecieUkladu();
    return { gora, dol: gora + s.wys };
}

// Klawiatura widoczna wprost w visualViewport (bez podtrzymania).
function zmierzona() {
    const vv = window.visualViewport;
    return !!vv && Math.abs((vv.scale || 1) - 1) <= 0.01 && Math.round(wysokoscUkladu() - vv.height) >= KLAWIATURA_MIN;
}

function odswiez() {
    const html = document.documentElement;
    if (zmierzona() || !poleEdycyjne()) trzymaj = false;
    else if (ostatnia.kb && performance.now() - zmianaPolaAt < ZMIANA_POLA_MS) trzymaj = true;
    const s = stan();
    // Zapamiętujemy tylko pomiar wprost z visualViewport (nie ten podtrzymany).
    if (zmierzona()) ostatnia = { kb: s.kb, wys: s.wys };
    else if (!s.kb) ostatnia = { kb: 0, wys: 0 };
    const przed = [html.classList.contains('ukis-klawiatura'), html.style.getPropertyValue('--ukis-vv-gora'), html.style.getPropertyValue('--ukis-vv-dol')].join();
    if (!s.kb) {
        if (html.classList.contains('ukis-klawiatura')) {
            html.classList.remove('ukis-klawiatura');
            html.style.removeProperty('--ukis-vv-gora');
            html.style.removeProperty('--ukis-vv-dol');
        }
    } else {
        const gora = Math.max(0, Math.round(s.gora));
        const dol = Math.max(0, Math.round(wysokoscUkladu() - s.gora - s.wys));
        html.style.setProperty('--ukis-vv-gora', gora + 'px');
        html.style.setProperty('--ukis-vv-dol', dol + 'px');
        html.classList.add('ukis-klawiatura');
    }
    const po = [html.classList.contains('ukis-klawiatura'), html.style.getPropertyValue('--ukis-vv-gora'), html.style.getPropertyValue('--ukis-vv-dol')].join();
    // Zmiana bez zdarzenia visualViewport (pomiar po czasie, fokus): ekrany liczące klawiaturę (Zeszyt) też się dopasują.
    if (po !== przed) window.dispatchEvent(new Event('ukis-klawiatura'));
}

// Pomiar teraz i jeszcze kilka razy, aż iOS skończy animację klawiatury.
function odswiezSerie() {
    odswiez();
    timery.forEach(clearTimeout);
    timery = PONOWNIE_MS.map((ms) => setTimeout(odswiez, ms));
    requestAnimationFrame(odswiez);
}

export function sledzKlawiature() {
    if (zainstalowano || !window.visualViewport) return;
    zainstalowano = true;
    window.visualViewport.addEventListener('resize', odswiezSerie);
    window.visualViewport.addEventListener('scroll', odswiez);
    window.addEventListener('resize', odswiezSerie);
    document.addEventListener('focusin', (e) => {
        if (ostatnia.kb && poleEdycyjne(e.target)) zmianaPolaAt = performance.now();
        odswiezSerie();
    }, true);
    // Po opuszczeniu pola fokus bywa chwilę na <body> (przejście do następnego pola, ponowne rysowanie listy):
    // mierzymy dopiero, gdy trafi na miejsce, inaczej klawiatura „znikałaby” przy każdej zmianie pola.
    document.addEventListener('focusout', () => setTimeout(odswiezSerie, 0), true);
    odswiez();
}
