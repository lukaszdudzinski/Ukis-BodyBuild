// Medal z pliku (img/medale, złota ramka) z dodatkami aplikacji: srebrna albo brązowa ramka jako nakładka,
// liczba na środku i tabliczka na dole. Osobno dla ekranu (HTML) i dla obrazka do udostępnienia (canvas).
import { prostokat } from '../udostepnianie/plotno.js';
import { medal as rysunek } from './medale.js';

const BAZA = './img/medale/';
const KREMOWA = { zloto: ['#f6e3a6', '#b98a2e'], srebro: ['#ffffff', '#8d95a3'], braz: ['#f2c7a4', '#9a5a33'] };

const ODZNAKI = {
    first_100: { plik: 'klub', liczba: '100', tabliczka: 'kg' },
    iron_will: { plik: 'zelazna' },
    volume_king: { plik: 'krol' },
};

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Id odznaki albo gotowy opis { plik, ramka: 'zloto' | 'srebro' | 'braz', liczba, tabliczka }.
const opis = (m) => (typeof m === 'string' ? ODZNAKI[m] || { svg: m } : m);

export function medalHtml(m, { zdobyty = true } = {}) {
    const o = opis(m);
    const srodek = o.svg ? rysunek(o.svg) : `<img src="${BAZA}${esc(o.plik)}.webp" alt="" decoding="async">
        <img src="${BAZA}ramka-${esc(o.ramka || 'zloto')}.webp" alt="" decoding="async">
        ${o.liczba ? `<span class="medal-liczba">${esc(o.liczba)}</span>` : ''}
        ${o.tabliczka ? `<span class="medal-tabliczka" data-ramka="${esc(o.ramka || 'zloto')}">${esc(o.tabliczka)}</span>` : ''}`;
    return `<span class="medal${zdobyty ? '' : ' medal-szary'}" aria-hidden="true">${srodek}</span>`;
}

async function obraz(adres) {
    const im = new Image();
    im.src = adres;
    await im.decode();
    return im;
}

export async function medalCanvas(m, bok = 800) {
    const o = opis(m);
    const c = document.createElement('canvas');
    c.width = c.height = bok;
    const ctx = c.getContext('2d');
    if (o.svg) {
        ctx.drawImage(await obraz(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(rysunek(o.svg, { rozmiar: bok }))}`), 0, 0, bok, bok);
        return c;
    }
    const ramka = o.ramka || 'zloto';
    const [tlo, pierscien] = await Promise.all([obraz(`${BAZA}${o.plik}.webp`), obraz(`${BAZA}ramka-${ramka}.webp`),
        document.fonts?.load(`italic 700 40px Barlow`, 'Ąż1').catch(() => null)]);
    ctx.drawImage(tlo, 0, 0, bok, bok);
    ctx.drawImage(pierscien, 0, 0, bok, bok);
    ctx.scale(bok / 200, bok / 200); // dalej w jednostkach 200 × 200
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    if (o.liczba) {
        ctx.font = 'italic 700 36px Barlow, sans-serif';
        ctx.fillText(o.liczba, 98, 99);
    }
    if (o.tabliczka) {
        const napis = o.tabliczka.toLocaleUpperCase('pl');
        ctx.font = 'italic 700 20px Barlow, sans-serif';
        const w = Math.max(56, ctx.measureText(napis).width + 26);
        const metal = ctx.createLinearGradient(0, 162, 0, 194);
        KREMOWA[ramka].concat(KREMOWA[ramka][0]).forEach((k, i) => metal.addColorStop(i / 2, k));
        prostokat(ctx, 100 - w / 2, 162, w, 31, 10); // roundRect nie działa w starszym Safari
        ctx.fillStyle = '#12151b';
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = metal;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.fillText(napis, 99, 178.5);
    }
    return c;
}
