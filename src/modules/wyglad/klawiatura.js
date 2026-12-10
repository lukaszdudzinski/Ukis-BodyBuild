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

export const KLAWIATURA_MIN = 100; // mniejsza różnica to pasek adresu albo pasek nad klawiaturą sprzętową

let zainstalowano = false;

// Wysokość klawiatury (0 = schowana). Przesunięcie widocznej części (offsetTop) jej nie zmienia.
export function wysokoscKlawiatury() {
    const vv = window.visualViewport;
    if (!vv || Math.abs((vv.scale || 1) - 1) > 0.01) return 0; // powiększenie dwoma palcami to nie klawiatura
    const h = Math.round(window.innerHeight - vv.height);
    return h >= KLAWIATURA_MIN ? h : 0;
}

// Widoczna część ekranu we współrzędnych układu strony (tych samych co getBoundingClientRect).
export function widocznaCzesc() {
    const vv = window.visualViewport;
    if (!vv) return { gora: 0, dol: window.innerHeight };
    return { gora: vv.offsetTop, dol: vv.offsetTop + vv.height };
}

function odswiez() {
    const html = document.documentElement;
    const kb = wysokoscKlawiatury();
    if (!kb) {
        if (html.classList.contains('ukis-klawiatura')) {
            html.classList.remove('ukis-klawiatura');
            html.style.removeProperty('--ukis-vv-gora');
            html.style.removeProperty('--ukis-vv-dol');
        }
        return;
    }
    const w = widocznaCzesc();
    const gora = Math.max(0, Math.round(w.gora));
    const dol = Math.max(0, Math.round(window.innerHeight - w.dol));
    html.style.setProperty('--ukis-vv-gora', gora + 'px');
    html.style.setProperty('--ukis-vv-dol', dol + 'px');
    html.classList.add('ukis-klawiatura');
}

export function sledzKlawiature() {
    if (zainstalowano || !window.visualViewport) return;
    zainstalowano = true;
    window.visualViewport.addEventListener('resize', odswiez);
    window.visualViewport.addEventListener('scroll', odswiez);
    window.addEventListener('resize', odswiez);
    odswiez();
}
