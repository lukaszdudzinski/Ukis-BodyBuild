// Wspólne elementy obrazków do udostępnienia: tło z kratką i poświatą, logo, polaroid, taśma, pigułka, napisy.
// Wymiary są w pikselach obrazka (szerokość 1080), kolory z tokenów motywu, bo canvas nie rozumie var().

// Post ma proporcje 3:4, takie jak kafelek Instagrama: węższy kafelek ucina boki obrazka 4:5. `gora` odsuwa treść od
// górnego brzegu, tło zostaje na całości. W poście mieści się ona dzięki temu także w 4:5, a w relacji zaczyna się pod
// nazwą profilu i kończy nad polem wiadomości.
export const FORMATY = {
    post: { w: 1080, h: 1440, gora: 45 },
    relacja: { w: 1080, h: 1920, gora: 50 },
};

export function kolory(el = document.documentElement) {
    const styl = getComputedStyle(el);
    const t = (nazwa) => styl.getPropertyValue(`--ukis-${nazwa}`).trim();
    return {
        tlo: t('surface'), glowny: t('color-primary'), naGlownym: t('on-primary'), akcent: t('color-accent'),
        tekst: t('text'), drugi: t('share-muted'), papier: t('paper'), tusz: t('paper-ink'), kartka: t('share-card'),
        poswiata1: t('share-glow-1'), poswiata2: t('share-glow-2'), plakat: t('share-poster'),
    };
}

// Czcionki muszą być wczytane przed rysowaniem; próbka z polskimi znakami wczytuje też zestaw latin-ext.
const PROBKA = 'Ażółć 0123 ×';
const BARLOW = 'Barlow, Inter, sans-serif';
const INTER = 'Inter, sans-serif';

export async function wczytajCzcionki() {
    await Promise.all(['italic 700 96px Barlow', '500 34px Inter', '600 34px Inter'].map((f) => document.fonts.load(f, PROBKA).catch(() => [])));
}

const czcionka = ({ kroj = 'inter', waga = 500 }, rozmiar) => (kroj === 'barlow' ? `italic 700 ${rozmiar}px ${BARLOW}` : `${waga} ${rozmiar}px ${INTER}`);

// ---------- napisy ----------

export function szerokosc(ctx, tekst, styl) {
    ctx.font = czcionka(styl, styl.rozmiar);
    return ctx.measureText(tekst).width + (styl.odstep || 0) * tekst.length;
}

// Rysuje wiersz tak jak przeglądarka: `y` to góra wiersza o wysokości rozmiar × lh. Zwraca szerokość.
export function napis(ctx, tekst, x, y, styl) {
    const { rozmiar, lh = 1.35, kolor, wyrownanie = 'left', odstep = 0 } = styl;
    const w = szerokosc(ctx, tekst, styl);
    const m = ctx.measureText('Hg');
    const gora = m.fontBoundingBoxAscent ?? rozmiar;
    const dol = m.fontBoundingBoxDescent ?? rozmiar * 0.2;
    const linia = y + (rozmiar * lh - gora - dol) / 2 + gora;
    let lewy = wyrownanie === 'center' ? x - w / 2 : wyrownanie === 'right' ? x - w : x;
    ctx.fillStyle = kolor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    if (!odstep) ctx.fillText(tekst, lewy, linia);
    else for (const znak of tekst) { // ctx.letterSpacing nie działa w starszym Safari
        ctx.fillText(znak, lewy, linia);
        lewy += ctx.measureText(znak).width + odstep;
    }
    return w;
}

function lamanie(ctx, tekst, maks, styl) {
    const wiersze = [];
    for (const slowo of tekst.split(/ +/)) {
        const razem = wiersze.length ? `${wiersze.at(-1)} ${slowo}` : slowo;
        if (wiersze.length && szerokosc(ctx, razem, styl) <= maks) wiersze[wiersze.length - 1] = razem;
        else wiersze.push(slowo);
    }
    return wiersze;
}

function skroc(ctx, tekst, maks, styl) {
    if (szerokosc(ctx, tekst, styl) <= maks) return tekst;
    let t = tekst;
    while (t.length > 1 && szerokosc(ctx, `${t}…`, styl) > maks) t = t.slice(0, -1).trimEnd();
    return `${t}…`;
}

// Mieści napis w szerokości: najpierw mniejsza czcionka (do `min`), potem kolejne wiersze, na końcu wielokropek.
// Zwraca { wiersze, styl, wys }.
export function dopasuj(ctx, tekst, maks, styl, { min = styl.rozmiar * 0.6, wierszy = 1, wysokosc = Infinity } = {}) {
    const lh = styl.lh || 1.35;
    for (let ile = 1; ile <= wierszy; ile++) {
        for (let r = styl.rozmiar; r >= min; r -= 2) {
            if (r * lh * ile > wysokosc) continue;
            const s = { ...styl, rozmiar: r };
            const wiersze = lamanie(ctx, tekst, maks, s);
            if (wiersze.length <= ile && wiersze.every((w) => szerokosc(ctx, w, s) <= maks)) return { wiersze, styl: s, wys: wiersze.length * r * lh };
        }
    }
    const s = { ...styl, rozmiar: min };
    const wszystkie = lamanie(ctx, tekst, maks, s);
    const wiersze = wszystkie.slice(0, wierszy);
    if (wszystkie.length > wierszy) wiersze[wierszy - 1] = wszystkie.slice(wierszy - 1).join(' ');
    return { wiersze: wiersze.map((w) => skroc(ctx, w, maks, s)), styl: s, wys: wiersze.length * min * lh };
}

export function napisy(ctx, { wiersze, styl }, x, y) {
    wiersze.forEach((w, i) => napis(ctx, w, x, y + i * styl.rozmiar * (styl.lh || 1.35), styl));
}

// Kilka napisów w jednej linii bazowej (np. „140 kg” i mniejsze „× 3”). czesci: [[tekst, styl, odstęp przed]].
export function wLinii(ctx, czesci, x, y, wyrownanie = 'left') {
    const w = czesci.map(([t, s, przed = 0]) => przed + szerokosc(ctx, t, s));
    const glowny = czesci[0][1];
    ctx.font = czcionka(glowny, glowny.rozmiar);
    let lewy = wyrownanie === 'center' ? x - w.reduce((a, b) => a + b, 0) / 2 : x;
    const linia = (s) => { // odległość linii bazowej od góry wiersza
        ctx.font = czcionka(s, s.rozmiar);
        const m = ctx.measureText('Hg');
        const [g, d] = [m.fontBoundingBoxAscent ?? s.rozmiar, m.fontBoundingBoxDescent ?? s.rozmiar * 0.2];
        return (s.rozmiar * (s.lh || 1.35) - g - d) / 2 + g;
    };
    const wspolna = y + linia(glowny);
    czesci.forEach(([t, s, przed = 0], i) => {
        napis(ctx, t, lewy + przed, wspolna - linia(s), s);
        lewy += w[i];
    });
}

export const szerokoscWLinii = (ctx, czesci) => czesci.reduce((a, [t, s, przed = 0]) => a + przed + szerokosc(ctx, t, s), 0);

// ---------- kształty ----------

export function prostokat(ctx, x, y, w, h, r) {
    const k = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + k, y);
    ctx.arcTo(x + w, y, x + w, y + h, k);
    ctx.arcTo(x + w, y + h, x, y + h, k);
    ctx.arcTo(x, y + h, x, y, k);
    ctx.arcTo(x, y, x + w, y, k);
    ctx.closePath();
}

export function pigulka(ctx, k, tekst, x, y, { wyrownanie = 'left', maks = 936 } = {}) {
    const d = dopasuj(ctx, tekst, maks - 68, { waga: 600, rozmiar: 32, kolor: k.naGlownym }, { min: 24 });
    const w = szerokosc(ctx, d.wiersze[0], d.styl) + 68;
    const lewy = wyrownanie === 'center' ? x - w / 2 : x;
    prostokat(ctx, lewy, y, w, 68, 34);
    ctx.fillStyle = k.glowny;
    ctx.fill();
    napis(ctx, d.wiersze[0], lewy + 34, y + (68 - d.styl.rozmiar * 1.35) / 2, d.styl);
}

function poswiata(ctx, { w, h }, rgb, krycie, [rx, ry, cx, cy]) {
    ctx.save();
    ctx.translate(w * cx, h * cy);
    ctx.scale(w * rx, h * ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(${rgb},${krycie})`);
    g.addColorStop(0.7, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
}

export function kratka(ctx, x, y, w, h, bok, krycie) {
    ctx.fillStyle = `rgba(255,255,255,${krycie})`;
    for (let i = 0; i < h; i += bok) ctx.fillRect(x, y + i, w, 2);
    for (let i = 0; i < w; i += bok) ctx.fillRect(x + i, y, 2, h);
}

export function tlo(ctx, rozmiar, k) {
    ctx.fillStyle = k.tlo;
    ctx.fillRect(0, 0, rozmiar.w, rozmiar.h);
    poswiata(ctx, rozmiar, k.poswiata1, 0.32, [0.7, 0.3, 0.3, 1.04]);
    poswiata(ctx, rozmiar, k.poswiata2, 0.42, [0.6, 0.45, 0.95, 0.62]);
    poswiata(ctx, rozmiar, k.poswiata1, 0.55, [0.6, 0.4, 0.12, 0.04]);
    kratka(ctx, 0, 0, rozmiar.w, rozmiar.h, 54, 0.05);
}

// Logo (kwadratowy plik) wycięte w koło, z poświatą, i nazwa aplikacji.
export function logo(ctx, k, obraz, x, y, { srodek = false } = {}) {
    const styl = { waga: 600, rozmiar: 32, kolor: k.tekst };
    const nazwa = 'Uki BodyBuild';
    const lewy = srodek ? x - (92 + 20 + szerokosc(ctx, nazwa, styl)) / 2 : x;
    const [cx, cy] = [lewy + 46, y + 46];
    const g = ctx.createRadialGradient(cx, cy, 40, cx, cy, 98);
    [[0, 0.5], [0.2, 0.33], [0.45, 0.16], [0.7, 0.05], [1, 0]].forEach(([s, a]) => g.addColorStop(s, `rgba(${k.poswiata1},${a})`));
    ctx.fillStyle = g;
    ctx.fillRect(cx - 98, cy - 98, 196, 196);
    if (obraz) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, 46, 0, Math.PI * 2);
        ctx.clip();
        const w = 92 * 1.08;
        const h = (w * obraz.wys) / obraz.szer;
        ctx.drawImage(obraz.zrodlo, cx - w / 2, cy - h / 2, w, h);
        ctx.restore();
    }
    napis(ctx, nazwa, lewy + 112, y + 46 - (32 * 1.35) / 2, styl);
}

// Zdjęcie na cały prostokąt. Kadr zdjęcia z aplikacji: { szer: ile razy szersze od ramki, x, y: położenie jak w CSS }.
// Zdjęcie użytkownika zawsze wypełnia ramkę; z pionowego pokazujemy raczej górę, bo tam zwykle jest twarz.
export function zdjecie(ctx, obraz, x, y, w, h, kadr) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    const pelne = Math.max(w / obraz.szer, h / obraz.wys);
    const skala = obraz.wlasne || !kadr ? pelne : Math.max(pelne, (w * kadr.szer) / obraz.szer);
    const px = obraz.wlasne || !kadr ? 0.5 : kadr.x;
    const py = obraz.wlasne || !kadr ? (obraz.wys / obraz.szer > h / w ? 0.3 : 0.5) : kadr.y;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(obraz.zrodlo, x + (w - obraz.szer * skala) * px, y + (h - obraz.wys * skala) * py, obraz.szer * skala, obraz.wys * skala);
    ctx.restore();
}

// Polaroid: zdjęcie w ramce z podpisem, obrócony wokół środka. nakladka(x, y, w, h) rysuje coś na zdjęciu (np. medal).
export function polaroid(ctx, k, obraz, { x, y, w, h, podpis, kadr, obrot = 0, stopka = 100, nakladka = null }) {
    const wys = 26 + h + stopka;
    ctx.save();
    ctx.translate(x + w / 2, y + wys / 2);
    ctx.rotate((obrot * Math.PI) / 180);
    ctx.translate(-w / 2, -wys / 2);
    ctx.fillStyle = k.papier;
    for (const [dy, rozmycie, krycie] of [[34, 70, 0.65], [4, 10, 0.4]]) {
        ctx.shadowColor = `rgba(0,0,0,${krycie})`;
        ctx.shadowBlur = rozmycie;
        ctx.shadowOffsetY = dy;
        ctx.fillRect(0, 0, w, wys);
    }
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = ctx.shadowOffsetY = 0;
    zdjecie(ctx, obraz, 26, 26, w - 52, h, kadr);
    const cien = ctx.createLinearGradient(0, 26, 0, 26 + h);
    cien.addColorStop(0, 'rgba(0,0,0,0)');
    cien.addColorStop(1, 'rgba(0,0,0,.12)');
    ctx.fillStyle = cien;
    ctx.fillRect(26, 26, w - 52, h);
    if (nakladka) nakladka(26, 26, w - 52, h);
    const styl = { kroj: 'barlow', rozmiar: Math.round(stopka * 0.44), lh: 1, kolor: k.tusz };
    const d = dopasuj(ctx, podpis, w - 60, styl, { min: 18 });
    napis(ctx, d.wiersze[0], w / 2, 26 + h + (stopka - d.styl.rozmiar) / 2, { ...d.styl, wyrownanie: 'center' });
    ctx.restore();
}

export function tasma(ctx, k, x, y, obrot) {
    ctx.save();
    ctx.translate(x + 105, y + 29);
    ctx.rotate((obrot * Math.PI) / 180);
    ctx.globalAlpha = 0.86;
    ctx.shadowColor = 'rgba(0,0,0,.35)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = k.glowny;
    ctx.fillRect(-105, -29, 210, 58);
    ctx.restore();
}

// Liczby z podpisami w jednym rzędzie, rozłożone od lewej do prawej krawędzi.
export function rzadLiczb(ctx, k, liczby, y, { x = 72, w = 936, rozmiar = 78 } = {}) {
    const zbuduj = (s) => liczby.map(([l, opis]) => [
        [l, { kroj: 'barlow', rozmiar: rozmiar * s, lh: 1, kolor: k.tekst }],
        [opis, { rozmiar: 34 * Math.max(s, 0.8), kolor: k.drugi }, 9 * s],
    ]);
    let s = 1;
    const razem = () => zbuduj(s).reduce((a, c) => a + szerokoscWLinii(ctx, c), 0) + 28 * (liczby.length - 1);
    while (s > 0.5 && razem() > w) s -= 0.04;
    const czesci = zbuduj(s);
    const szer = czesci.map((c) => szerokoscWLinii(ctx, c));
    const wolne = w - szer.reduce((a, b) => a + b, 0);
    const przerwa = liczby.length > 1 ? wolne / (liczby.length - 1) : 0;
    let lewy = x;
    czesci.forEach((c, i) => {
        wLinii(ctx, c, lewy, y + (rozmiar * (1 - s)) / 2);
        lewy += szer[i] + przerwa;
    });
}
