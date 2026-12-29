// Podsumowanie: miesiąc, kwartał, półrocze albo rok. Do 3 zdjęć, kalendarz treningów i liczby.
import { dopasuj, logo, napis, napisy, polaroid, rzadLiczb, tlo } from '../plotno.js';

const KADRY = [{ szer: 3, x: 0.14, y: 0.4 }, { szer: 2.7, x: 0.42, y: 0.88 }, { szer: 3.4, x: 0.96, y: 0.66 }];
const DNI = ['P', 'W', 'Ś', 'C', 'P', 'S', 'N'];

function kropka(ctx, k, x, y, r, trening) {
    ctx.beginPath();
    ctx.arc(x, y, trening ? r : r - 1, 0, Math.PI * 2);
    if (trening) {
        ctx.fillStyle = k.glowny;
        ctx.fill();
    } else {
        ctx.strokeStyle = 'rgba(255,255,255,.22)';
        ctx.lineWidth = r > 14 ? 2 : 1.5;
        ctx.stroke();
    }
}

function dniMiesiaca(ctx, k, m, x, y, kol, wiersz, r) {
    m.dni.forEach((trening, i) => {
        const p = i + m.przesuniecie;
        kropka(ctx, k, x + (p % 7) * kol + kol / 2, y + Math.floor(p / 7) * wiersz + r, r, trening);
    });
}

// Jeden miesiąc: duży kalendarz po lewej, liczby po prawej (jak na makiecie).
function miesiac(ctx, k, dane, y) {
    const kol = 432 / 7;
    DNI.forEach((d, i) => napis(ctx, d, 66 + i * kol + kol / 2, y, { rozmiar: 26, kolor: k.drugi, wyrownanie: 'center' }));
    dniMiesiaca(ctx, k, dane.miesiace[0], 66, y + 47, kol, 60, 24);
    let yL = y;
    for (const [l, opis] of dane.liczby) {
        const duza = dopasuj(ctx, l, 460, { kroj: 'barlow', rozmiar: l.length > 4 ? 84 : 104, lh: 1, kolor: k.tekst }, { min: 48 });
        napisy(ctx, duza, 560, yL);
        napis(ctx, opis, 560, yL + duza.wys, { rozmiar: 36, lh: 1.1, kolor: k.drugi });
        yL += duza.wys + 40 + 22;
    }
}

// Więcej miesięcy: małe kalendarze na całą szerokość, a liczby w rzędzie pod nimi.
function wieleMiesiecy(ctx, k, dane, y, wysokosc) {
    const n = dane.miesiace.length;
    const kolumn = n === 12 ? 6 : 3;
    const rzedow = n / kolumn;
    const przerwa = n === 12 ? 24 : 54;
    const szer = (936 - przerwa * (kolumn - 1)) / kolumn;
    const nazwa = n === 12 ? 24 : 30;
    const naKalendarze = wysokosc - 100;
    const wiersz = Math.min(szer / 7, (naKalendarze / rzedow - nazwa * 1.35 - 26) / 6);
    const kol = Math.min(szer / 7, wiersz * 1.5);
    const r = wiersz * 0.41;
    const rzad = nazwa * 1.35 + 8 + wiersz * 6 + 18;
    const wolne = Math.max(0, naKalendarze - rzad * rzedow) / 2;
    dane.miesiace.forEach((m, i) => {
        const x = 72 + (i % kolumn) * (szer + przerwa);
        const yM = y + wolne + Math.floor(i / kolumn) * rzad;
        const styl = { rozmiar: nazwa, kolor: k.drugi };
        napisy(ctx, dopasuj(ctx, m.nazwa, szer, styl, { min: 18 }), x + 2, yM);
        dniMiesiaca(ctx, k, m, x, yM + nazwa * 1.35 + 8, kol, wiersz, r);
    });
    // W rzędzie krócej: „94 863 kg razem”.
    const liczby = dane.liczby.map(([l, opis]) => (/\skg$/.test(l) ? [l.replace(/\skg$/, ''), 'kg razem'] : [l, opis]));
    rzadLiczb(ctx, k, liczby, y + wysokosc - 84);
}

export default {
    id: 'podsumowanie',
    nazwa: 'Podsumowanie',
    zdjec: 3,
    pasuje: (d) => d.typ === 'podsumowanie',
    rysuj(ctx, { format, rozmiar, k, dane, obrazy, zdjecia }) {
        const relacja = format === 'relacja';
        const yT = relacja ? 372 : 186;
        const f = relacja ? 1.12 : 1; // w relacji zdjęcia są większe
        const yZ = relacja ? 556 : 372;
        tlo(ctx, rozmiar, k);
        ctx.translate(0, rozmiar.gora);
        logo(ctx, k, obrazy.logo, 72, relacja ? 250 : 64);
        napisy(ctx, dopasuj(ctx, dane.tytul, 936, { kroj: 'barlow', rozmiar: 130, lh: 1.02, kolor: k.tekst }, { min: 80 }), 72, yT);

        // Pierwsze zdjęcie użytkownika trafia na środek, bo jest największe i na wierzchu.
        const [srodek, lewe, prawe] = [0, 1, 2].map((i) => zdjecia[i] || obrazy.silownia);
        const p = (w, h) => ({ w: w * f, h: h * f });
        const bok = p(370, 300);
        polaroid(ctx, k, lewe, { x: 58 - (f - 1) * 200, y: yZ, ...bok, podpis: dane.podpisy[0], kadr: KADRY[0], obrot: -7, stopka: 78 });
        polaroid(ctx, k, prawe, { x: 1022 + (f - 1) * 200 - bok.w, y: yZ + 8, ...bok, podpis: dane.podpisy[2], kadr: KADRY[2], obrot: 6, stopka: 78 });
        const s = p(390, 330);
        polaroid(ctx, k, srodek, { x: 541 - s.w / 2, y: yZ - 26, ...s, podpis: dane.podpisy[1], kadr: KADRY[1], obrot: -1, stopka: 84 });

        if (dane.miesiace.length === 1) miesiac(ctx, k, dane, relacja ? 1120 : 850);
        else wieleMiesiecy(ctx, k, dane, relacja ? 1080 : 836, relacja ? 510 : 456);
    },
};
