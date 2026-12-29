// Kartka: cały trening jak w Zeszycie. Kratka z marginesem, ćwiczenia, serie i suma.
import { dopasuj, kratka, logo, napis, napisy, polaroid, prostokat, rzadLiczb, szerokosc, tlo } from '../plotno.js';
import { iJeszcze } from '../dane.js';

const KADR = { szer: 3.3, x: 0.88, y: 0.7 };
const SKALE = [1.5, 1.35, 1.2, 1.1, 1.05, 1, 0.92, 0.84, 0.76, 0.68]; // mniejszych napisów nie widać na telefonie
const LEWY = 202;
const PRAWY = 968;

// Położenie ćwiczeń przy danej skali: nazwa i ramki z seriami. Pierwsze ćwiczenie omija polaroid. Serie, które nie wchodzą
// w wiersz, idą do następnego, a przy `jedenWiersz` zastępuje je ramka „+3”.
function uloz(ctx, k, pozycje, s, jedenWiersz = false) {
    let y = 0;
    const lista = pozycje.map((p, i) => {
        const nazwa = dopasuj(ctx, p.nazwa, i ? PRAWY - LEWY : 540, { kroj: 'barlow', rozmiar: 56 * s, lh: 1.1, kolor: k.tekst }, { min: i ? Math.max(28, 38 * s) : 28 });
        const styl = { rozmiar: 35 * s, lh: 1.35, kolor: k.tekst };
        const [odstep, wys] = [16 * s, 58 * s];
        const poz = { nr: p.nr, nazwa, y, ramki: [], styl, wys, s };
        let [x, yR] = [LEWY, y + 62 * s + 9 * s];
        const szer = (tekst) => szerokosc(ctx, tekst, styl) + 40 * s;
        for (const [j, tekst] of p.wyniki.entries()) {
            const w = szer(tekst);
            const zostalo = p.wyniki.length - j;
            const zapas = jedenWiersz && zostalo > 1 ? odstep + szer(`+${zostalo - 1}`) : 0;
            if (x > LEWY && x + w + zapas > PRAWY) {
                poz.zawija = true;
                if (jedenWiersz) { poz.ramki.push({ tekst: `+${zostalo}`, x, y: yR, w: szer(`+${zostalo}`) }); break; }
                x = LEWY;
                yR += wys + 12 * s;
            }
            poz.ramki.push({ tekst, x, y: yR, w });
            x += w + odstep;
        }
        y = (p.wyniki.length ? yR + wys : y + 62 * s) + 31 * s;
        poz.koniec = y - 31 * s;
        return poz;
    });
    return lista;
}

// Największa skala, przy której mieści się wszystko (powiększamy tylko, gdy serie zostają w jednym wierszu).
// Potem po jednym wierszu serii na ćwiczenie, a na końcu tyle ćwiczeń, ile wejdzie, i „i jeszcze N ćwiczeń”.
function zmiesc(ctx, k, pozycje, wysokosc) {
    for (const jedenWiersz of [false, true]) {
        for (const s of SKALE) {
            const lista = uloz(ctx, k, pozycje, s, jedenWiersz);
            if (lista.at(-1).koniec <= wysokosc && (s <= 1 || !lista.some((p) => p.zawija))) return { lista, reszta: 0, s };
        }
    }
    const s = SKALE.at(-1);
    const lista = uloz(ctx, k, pozycje, s, true);
    const mieszczaSie = Math.max(1, lista.filter((p) => p.koniec <= wysokosc - 50).length);
    return { lista: lista.slice(0, mieszczaSie), reszta: pozycje.length - mieszczaSie, s };
}

export default {
    id: 'kartka',
    nazwa: 'Kartka',
    zdjec: 1,
    pasuje: (d) => d.typ === 'trening' && d.pozycje.length > 0,
    rysuj(ctx, { format, rozmiar, k, dane, obrazy, zdjecia }) {
        const relacja = format === 'relacja';
        const u = relacja
            ? { logo: 250, tytul: 382, pod: 504, kartka: 590, wys: 860, foto: 306, liczby: 1490 }
            : { logo: 64, tytul: 196, pod: 318, kartka: 404, wys: 742, foto: 120, liczby: 1210 };
        tlo(ctx, rozmiar, k);
        ctx.translate(0, rozmiar.gora);
        logo(ctx, k, obrazy.logo, 72, u.logo);
        const tytul = dopasuj(ctx, dane.tytul, 620, { kroj: 'barlow', rozmiar: 112, lh: 1.02, kolor: k.tekst }, { min: 54, wierszy: 2, wysokosc: 122 });
        napisy(ctx, tytul, 72, u.pod - 8 - tytul.wys);
        if (dane.podtytul) napisy(ctx, dopasuj(ctx, dane.podtytul, 630, { rozmiar: 36, kolor: k.drugi }, { min: 26 }), 76, u.pod);

        ctx.save();
        prostokat(ctx, 72, u.kartka, 936, u.wys, 44);
        ctx.fillStyle = k.kartka;
        ctx.fill();
        ctx.clip();
        kratka(ctx, 74, u.kartka + 2, 932, u.wys - 4, 46, 0.055);
        ctx.fillStyle = k.glowny;
        ctx.fillRect(166, u.kartka, 6, u.wys);
        ctx.restore();
        prostokat(ctx, 73, u.kartka + 1, 934, u.wys - 2, 43);
        ctx.strokeStyle = 'rgba(255,255,255,.22)';
        ctx.lineWidth = 2;
        ctx.stroke();

        const y0 = u.kartka + 46;
        const { lista, reszta, s } = zmiesc(ctx, k, dane.pozycje, u.wys - 46 - 36);
        for (const p of lista) {
            napis(ctx, String(p.nr), 118, y0 + p.y + (62 * p.s - 42 * Math.min(p.s, 1.2) * 1.35) / 2, { waga: 600, rozmiar: 42 * Math.min(p.s, 1.2), kolor: k.akcent, wyrownanie: 'center' });
            napis(ctx, p.nazwa.wiersze[0], LEWY, y0 + p.y + (62 * p.s - p.nazwa.styl.rozmiar * 1.1) / 2, p.nazwa.styl);
            for (const r of p.ramki) {
                prostokat(ctx, r.x + 1, y0 + r.y + 1, r.w - 2, p.wys - 2, 16 * p.s);
                ctx.strokeStyle = 'rgba(255,255,255,.2)';
                ctx.stroke();
                napis(ctx, r.tekst, r.x + r.w / 2, y0 + r.y + (p.wys - p.styl.rozmiar * 1.35) / 2, { ...p.styl, wyrownanie: 'center' });
            }
        }
        if (reszta) napis(ctx, iJeszcze(reszta), LEWY, y0 + lista.at(-1).koniec + 18 * s, { rozmiar: 30, kolor: k.drugi });

        polaroid(ctx, k, zdjecia[0] || obrazy.silownia, { x: 730, y: u.foto, w: 300, h: 236, podpis: 'zrobione', kadr: KADR, obrot: 6, stopka: 70 });
        rzadLiczb(ctx, k, dane.liczby, u.liczby);
    },
};
