// wyglad: zar
// Ekran „Pomoc”: spis rozdziałów i treść rozdziału. Cała treść idzie przez h() (węzły tekstowe, bez innerHTML);
// SVG ikon i nagłówek (naglowek() sam escapuje) są jedynymi napisami HTML.
import { h } from '../trainer/ui/dom.js';
import { ikona } from '../wyglad/ikony.js';
import { naglowek } from '../wyglad/naglowek.js';
import { ROZDZIALY, rozdzial } from './rozdzialy/index.js';
import { fragmentyTekstu } from './pomocModel.js';
import { dodajKrokWstecz } from '../ui/wstecz.js';

const EKRAN = 'help-screen';
const PROFIL = 'settings-panel';
const IKONY_RAMEK = { wskazowka: 'lightbulb', uwaga: 'alert-triangle', prywatnosc: 'lock' };

let aktualny = null; // id otwartego rozdziału albo null (spis)

const zHtml = (html) => {
    const t = document.createElement('template');
    t.innerHTML = html;
    return t.content;
};
const svg = (nazwa, rozmiar) => h('span', { class: 'pomoc-ikona', 'aria-hidden': 'true' }, zHtml(ikona(nazwa, rozmiar)));

// Tekst ze znacznikiem **pogrubienie** jako węzły: zwykły tekst i <strong>.
const tekst = (t) => fragmentyTekstu(t).map((f) => (f.pogrubiony ? h('strong', {}, f.tekst) : f.tekst));

export const NAPIS_BEZ_ZRZUTU = 'Zrzut pojawi się po połączeniu z internetem.';

// Zrzuty nie są zapisywane w telefonie (sw.js, czyObrazPomocy): bez internetu w miejscu obrazka zostaje krótki napis.
function obraz(o) {
    const brakZrzutu = (e) => e.currentTarget.replaceWith(h('p', { class: 'pomoc-brak-zrzutu', role: 'note' }, NAPIS_BEZ_ZRZUTU));
    return h('figure', { class: `pomoc-obraz${o.szkic ? ' pomoc-szkic' : ''}` },
        h('img', { onerror: brakZrzutu, src: `img/pomoc/${o.plik}`, alt: o.opis, loading: 'lazy', decoding: 'async' }),
        o.podpis ? h('figcaption', {}, o.podpis) : null);
}

function blok(b) {
    switch (b.typ) {
    case 'akapit':
        return h('p', { class: 'pomoc-akapit' }, tekst(b.tekst));
    case 'kroki':
        return h('ol', { class: 'pomoc-kroki', style: b.od > 1 ? { counterReset: `krok ${b.od - 1}` } : null }, b.kroki.map((k) =>
            h('li', {}, h('span', { class: 'pomoc-krok-tekst' }, tekst(k.tekst)), k.obraz ? obraz(k.obraz) : null)));
    case 'lista':
        return h('ul', { class: 'pomoc-lista' }, b.punkty.map((p) => h('li', {}, tekst(p))));
    case 'ramka':
        return h('div', { class: `pomoc-ramka pomoc-ramka--${b.rodzaj}` },
            svg(IKONY_RAMEK[b.rodzaj] || 'info', 18), h('p', {}, tekst(b.tekst)));
    case 'obraz':
        return obraz(b.obraz);
    case 'adres':
        return h('div', { class: 'pomoc-adres' }, h('span', { class: 'pomoc-adres-etykieta' }, b.etykieta), h('span', { class: 'pomoc-adres-tekst' }, b.tekst));
    default:
        return null;
    }
}

function przewinDo(id) {
    const cel = document.getElementById(id);
    if (!cel) return;
    const spokojnie = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    cel.scrollIntoView({ behavior: spokojnie ? 'smooth' : 'auto', block: 'start' });
    const h3 = cel.querySelector('h3');
    if (h3) h3.focus({ preventScroll: true });
}

function spis() {
    return h('nav', { class: 'pomoc-spis', 'aria-label': 'Rozdziały pomocy' }, ROZDZIALY.map((r) =>
        h('button', { type: 'button', class: 'pomoc-rozdzial z-card', dataset: { rozdzial: r.id }, onclick: () => PomocUI.otworz(r.id) },
            svg(r.ikona, 22),
            h('span', { class: 'pomoc-rozdzial-txt' },
                h('span', { class: 'pomoc-rozdzial-tytul' }, r.tytul),
                h('span', { class: 'pomoc-rozdzial-opis' }, r.opis)),
            svg('chevron-right', 18))));
}

function tresc(r) {
    const nav = h('nav', { class: 'pomoc-sekcje', 'aria-label': 'Sekcje rozdziału' },
        [...r.sekcje.map((s) => [s.id, s.tytul]), ['pytania', 'Pytania']].map(([id, tyt]) =>
            h('button', { type: 'button', class: 'pomoc-chip', onclick: () => przewinDo(`pomoc-${id}`) }, tyt)));
    return h('article', { class: 'pomoc-tresc', dataset: { rozdzial: r.id } },
        h('p', { class: 'pomoc-sciezka z-card' }, h('span', { class: 'pomoc-sciezka-etykieta' }, 'Gdzie to jest'), h('span', {}, r.sciezka)),
        (r.wstep || []).map(blok),
        nav,
        r.sekcje.map((s, i) => h('section', { class: 'pomoc-sekcja', id: `pomoc-${s.id}` },
            h('h3', { tabindex: '-1' }, h('span', { class: 'pomoc-numer', 'aria-hidden': 'true' }, String(i + 1)), s.tytul),
            s.bloki.map(blok))),
        h('section', { class: 'pomoc-sekcja', id: 'pomoc-pytania' },
            h('h3', { tabindex: '-1' }, 'Częste pytania'),
            r.pytania.map((q) => h('div', { class: 'pomoc-pytanie z-card' }, h('h4', {}, q.p), h('p', {}, tekst(q.o))))));
}

function rysuj() {
    const ekran = document.getElementById(EKRAN);
    if (!ekran) return;
    const r = aktualny ? rozdzial(aktualny) : null;
    const glowa = r
        ? naglowek({ wariant: 'back', tytul: r.tytul, wroc: 'PomocUI.wstecz()' })
        : naglowek({ wariant: 'back', tytul: 'Pomoc', podtytul: 'Instrukcja krok po kroku', wroc: 'PomocUI.wstecz()' });
    ekran.replaceChildren(zHtml(glowa), h('div', { class: 'pomoc' }, r ? tresc(r) : spis()));
    const wrapper = ekran.closest('.tab-content-wrapper');
    if (wrapper) wrapper.scrollTop = 0;
    const tytul = ekran.querySelector('.z-hd');
    if (tytul) {
        tytul.setAttribute('tabindex', '-1');
        tytul.focus({ preventScroll: true });
    }
}

export const PomocUI = {
    init() {
        window.PomocUI = PomocUI;
        const wiersz = document.getElementById('profile-pomoc');
        if (wiersz) wiersz.addEventListener('click', () => PomocUI.otworz());
        // Systemowe „Wstecz” (Android): z rozdziału wraca do spisu.
        dodajKrokWstecz(EKRAN, () => {
            if (!aktualny) return false;
            PomocUI.wstecz();
            return true;
        });
    },

    // Bez argumentu pokazuje spis. Nieznany id też kończy na spisie.
    otworz(idRozdzialu = null) {
        aktualny = idRozdzialu && rozdzial(idRozdzialu) ? idRozdzialu : null;
        rysuj();
        if (window.switchTab) window.switchTab(EKRAN);
    },

    wstecz() {
        if (aktualny) {
            aktualny = null;
            rysuj();
        } else if (window.switchTab) {
            window.switchTab(PROFIL);
        }
    },
};
