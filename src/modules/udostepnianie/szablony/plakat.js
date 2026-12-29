// Plakat: rekord. Zdjęcie na całość i jedna duża liczba.
import { dopasuj, logo, napis, napisy, szerokoscWLinii, wLinii, zdjecie } from '../plotno.js';

const KADR = { x: 0.12, y: 0.6 };

// Czarno-białe zdjęcie z aplikacji jest ciemne: kontrast 1,1 i jasność 1,35 jak na makiecie (ctx.filter nie działa w Safari).
function rozjasnij(ctx, { w, h }) {
    const wartosci = new Uint8ClampedArray(256).map((_, v) => ((v - 127.5) * 1.1 + 127.5) * 1.35);
    const obraz = ctx.getImageData(0, 0, w, h);
    const p = obraz.data;
    for (let i = 0; i < p.length; i += 4) {
        p[i] = wartosci[p[i]];
        p[i + 1] = wartosci[p[i + 1]];
        p[i + 2] = wartosci[p[i + 2]];
    }
    ctx.putImageData(obraz, 0, 0);
}

export default {
    id: 'plakat',
    nazwa: 'Plakat',
    zdjec: 1,
    pasuje: (d) => d.typ === 'rekord',
    rysuj(ctx, { format, rozmiar, k, dane, obrazy, zdjecia }) {
        const { w, h } = rozmiar;
        const foto = zdjecia[0] || obrazy.silownia;
        zdjecie(ctx, foto, 0, 0, w, h, { ...KADR, szer: (h * 1.28 * foto.szer) / foto.wys / w });
        if (!foto.wlasne) rozjasnij(ctx, rozmiar);

        const cien = ctx.createLinearGradient(0, 0, 0, h);
        cien.addColorStop(0, 'rgba(0,0,0,.45)');
        cien.addColorStop(0.3, 'rgba(0,0,0,0)');
        cien.addColorStop(0.5, 'rgba(0,0,0,.25)');
        cien.addColorStop(1, k.plakat);
        ctx.fillStyle = cien;
        ctx.fillRect(0, 0, w, h);
        const zar = ctx.createLinearGradient(0, h, 0, 0);
        zar.addColorStop(0, `rgba(${k.poswiata1},.42)`);
        zar.addColorStop(0.58, `rgba(${k.poswiata1},0)`);
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = zar;
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'source-over';

        ctx.translate(0, rozmiar.gora);
        const dy = format === 'relacja' ? 330 : 0;
        logo(ctx, k, obrazy.logo, 72, format === 'relacja' ? 250 : 64);

        // Blok od dołu: data, liczba, nazwa (do dwóch wierszy), nagłówek. Kreska obejmuje całość.
        const nazwa = dopasuj(ctx, dane.cwiczenie, 886, { kroj: 'barlow', rozmiar: 98, lh: 1.02, kolor: k.tekst }, { min: 58, wierszy: 2 });
        const yLiczba = 840 + dy;
        const yNazwa = yLiczba - nazwa.wys;
        const yNaglowek = yNazwa - 64;
        ctx.fillStyle = k.glowny;
        ctx.fillRect(72, yNaglowek + 14, 9, 1250 + dy - yNaglowek - 14);
        napis(ctx, dane.naglowek, 122, yNaglowek, { waga: 600, rozmiar: 40, kolor: k.tekst });
        napisy(ctx, nazwa, 122, yNazwa);
        const czesci = (r) => [
            [dane.ciezar, { kroj: 'barlow', rozmiar: r, lh: 0.92, kolor: k.tekst, odstep: -r / 55 }],
            ['kg', { kroj: 'barlow', rozmiar: r * 0.394, lh: 1, kolor: k.tekst }, r * 0.1],
        ];
        let r = 330;
        while (r > 120 && szerokoscWLinii(ctx, czesci(r)) > 900) r -= 6;
        wLinii(ctx, czesci(r), 122, yLiczba + (330 - r) * 0.46);
        const data = dopasuj(ctx, `${dane.powtorzeniaSlownie} · ${dane.dataPelna}`, 886, { rozmiar: 42, kolor: k.tekst }, { min: 30 });
        napisy(ctx, data, 122, 1158 + dy);
    },
};
