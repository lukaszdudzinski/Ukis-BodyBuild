// Polaroid: rekord, trening albo odznaki. Zdjęcie w ramce z taśmą, podpis z datą i jeden duży wynik.
import { dopasuj, logo, napisy, pigulka, polaroid, szerokoscWLinii, tasma, tlo, wLinii } from '../plotno.js';

const KADR = { szer: 2.5, x: 0.06, y: 0.78 };
const KADR_RELACJI = { szer: 2.3, x: 0.06, y: 0.78 };

function tresc(d) {
    if (d.typ === 'rekord') {
        return { podpis: `${d.data}, ${d.naglowek.toLowerCase()}`, nad: d.cwiczenie, glowny: `${d.ciezar}\u00a0kg`, akcent: `×\u00a0${d.powtorzenia}`, pigulka: d.przyrost };
    }
    if (d.typ === 'odznaki') return { podpis: d.medale.length === 1 ? 'moja odznaka' : 'moje odznaki', nad: d.nad, glowny: d.glowny, pigulka: d.dodatek };
    return { podpis: d.data ? `${d.data}, zrobione` : 'zrobione', nad: d.tytul, glowny: d.glowny, pigulka: d.dodatek };
}

// Medale na zdjęciu: bez własnego zdjęcia duże na środku, na zdjęciu użytkownika mniejsze w dolnym rogu.
function medaleNaZdjeciu(ctx, medale, wlasne) {
    return (x, y, w, h) => {
        if (!wlasne) {
            ctx.fillStyle = 'rgba(0,0,0,.45)';
            ctx.fillRect(x, y, w, h);
        }
        const n = medale.length;
        const kolumn = n > 3 ? 2 : n;
        const rzedow = Math.ceil(n / kolumn);
        const bok = wlasne ? Math.min(h * (n === 1 ? 0.5 : 0.36), (w * 0.94) / n) : Math.min((h * 0.9) / rzedow, (w * 0.94) / kolumn);
        medale.forEach((m, i) => {
            const rzad = wlasne ? 0 : Math.floor(i / kolumn);
            const wRzedzie = wlasne ? n : Math.min(kolumn, n - rzad * kolumn);
            const kol = wlasne ? i : i % kolumn;
            const mx = wlasne ? x + w - bok * (n - kol) - 12 : x + w / 2 + (kol - wRzedzie / 2) * bok;
            const my = wlasne ? y + h - bok - 12 : y + h / 2 + (rzad - rzedow / 2) * bok;
            ctx.save();
            ctx.shadowColor = 'rgba(0,0,0,.6)';
            ctx.shadowBlur = 34;
            ctx.shadowOffsetY = 18;
            ctx.drawImage(m.zrodlo, mx, my, bok, bok);
            ctx.restore();
        });
    };
}

export default {
    id: 'polaroid',
    nazwa: 'Polaroid',
    zdjec: 1,
    pasuje: (d) => ['rekord', 'trening', 'odznaki'].includes(d.typ),
    rysuj(ctx, { format, rozmiar, k, dane, obrazy, zdjecia }) {
        const t = tresc(dane);
        const foto = zdjecia[0] || obrazy.silownia;
        const nakladka = dane.typ === 'odznaki' ? medaleNaZdjeciu(ctx, obrazy.medale, foto.wlasne) : null;
        const relacja = format === 'relacja';
        const wyrownanie = relacja ? 'center' : 'left';
        const x = relacja ? rozmiar.w / 2 : 72;
        const zPigulka = !!t.pigulka;
        tlo(ctx, rozmiar, k);
        ctx.translate(0, rozmiar.gora);

        const duze = relacja ? 210 : 190;
        const nad = dopasuj(ctx, t.nad, 936, { rozmiar: relacja ? 46 : 42, lh: 1.3, kolor: k.drugi, wyrownanie }, { min: 32, wierszy: 2 });
        // Nazwa w dwóch wierszach przy pigułce: ramka zdjęcia jest o tyle niższa.
        const nizej = zPigulka ? Math.max(0, Math.round(nad.wys - (relacja ? 60 : 55))) : 0;
        let yWynik;
        if (relacja) {
            logo(ctx, k, obrazy.logo, rozmiar.w / 2, 250, { srodek: true });
            polaroid(ctx, k, foto, { x: 140, y: 420, w: 800, h: zPigulka ? 610 - nizej : 680, podpis: t.podpis, kadr: KADR_RELACJI, obrot: -3, stopka: 124, nakladka });
            tasma(ctx, k, 440, 380, -6);
            yWynik = zPigulka ? 1292 : 1384;
        } else {
            logo(ctx, k, obrazy.logo, 72, 64);
            polaroid(ctx, k, foto, { x: 160, y: 200, w: 760, h: zPigulka ? 540 - nizej : 590, podpis: t.podpis, kadr: KADR, obrot: -4, stopka: 118, nakladka });
            tasma(ctx, k, 440, 162, -7);
            yWynik = zPigulka ? 998 : 1076;
        }

        napisy(ctx, nad, x, yWynik - nad.wys);

        const czesci = (r) => [
            [t.glowny, { kroj: 'barlow', rozmiar: r, lh: duze === 190 ? 0.98 : 1.02, kolor: k.tekst }],
            ...(t.akcent ? [[t.akcent, { kroj: 'barlow', rozmiar: r * 0.565, lh: 1, kolor: k.akcent }, r * 0.2]] : []),
        ];
        let r = duze;
        while (r > 60 && szerokoscWLinii(ctx, czesci(r)) > 936) r -= 4;
        wLinii(ctx, czesci(r), x, yWynik + (duze - r) / 2, wyrownanie);
        // Odstęp taki, żeby pigułka nie zasłaniała ogonka litery „g” w „kg”.
        if (zPigulka) pigulka(ctx, k, t.pigulka, x, yWynik + (relacja ? 240 : 214), { wyrownanie });
    },
};
