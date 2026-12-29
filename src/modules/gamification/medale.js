// Medale odznak (zgłoszenie 108) jako SVG 200 × 200: ten sam rysunek w Profilu, w powiadomieniu i na obrazku do udostępnienia.
// Napisy to krzywe z czcionki Barlow Bold Italic (libs/fonts), bo obrazek SVG na canvasie nie widzi czcionek strony.
// Kolory medali są stałe: nie zależą od motywu.

const NAPISY = {
    sto: 'M63.1 71.8Q63.5 71.6 64.2 71.6L72.6 71.6Q73.0 71.6 73.2 71.9Q73.4 72.1 73.3 72.5L67.3 121.1Q67.3 121.5 67.0 121.7Q66.8 122.0 66.4 122.0L58.3 122.0Q57.5 122.0 57.5 121.1L62.4 81.7Q62.4 81.5 62.2 81.4Q62.1 81.2 61.9 81.3L54.8 83.3L54.5 83.3Q53.9 83.3 54.0 82.5L54.5 76.4Q54.7 75.7 55.3 75.3L63.1 71.8ZM90.9 122.8Q83.9 122.8 80.0 119.1Q76.1 115.4 76.1 109.0Q76.1 107.2 76.3 106.3L78.6 87.3Q79.5 79.8 84.5 75.4Q89.5 71.0 97.2 71.0Q104.2 71.0 108.1 74.7Q112.1 78.3 112.1 84.6Q112.1 86.4 111.9 87.3L109.6 106.3Q108.7 113.9 103.6 118.4Q98.6 122.8 90.9 122.8ZM92.0 114.1Q95.1 114.1 97.2 112.1Q99.2 110.2 99.7 106.8L102.1 87.0Q102.2 86.6 102.2 85.9Q102.2 83.0 100.6 81.4Q99.0 79.7 96.1 79.7Q93.1 79.7 91.0 81.7Q88.9 83.7 88.5 87.0L86.1 106.8Q86.0 107.2 86.0 108.1Q86.0 110.9 87.6 112.5Q89.2 114.1 92.0 114.1ZM130.7 122.8Q123.7 122.8 119.8 119.1Q115.9 115.4 115.9 109.0Q115.9 107.2 116.1 106.3L118.4 87.3Q119.3 79.8 124.3 75.4Q129.3 71.0 137.0 71.0Q144.0 71.0 148.0 74.7Q151.9 78.3 151.9 84.6Q151.9 86.4 151.7 87.3L149.4 106.3Q148.5 113.9 143.5 118.4Q138.4 122.8 130.7 122.8ZM131.8 114.1Q134.9 114.1 137.0 112.1Q139.1 110.2 139.5 106.8L141.9 87.0Q142.0 86.6 142.0 85.9Q142.0 83.0 140.4 81.4Q138.8 79.7 136.0 79.7Q132.9 79.7 130.8 81.7Q128.7 83.7 128.3 87.0L125.9 106.8Q125.8 107.2 125.8 108.1Q125.8 110.9 127.4 112.5Q129.0 114.1 131.8 114.1Z',
    kg: 'M89.3 150.0Q89.2 150.0 89.1 149.9Q89.1 149.9 89.1 149.8L90.8 136.2Q90.8 136.1 90.8 136.1Q90.9 136.0 91.0 136.0L93.3 136.0Q93.4 136.0 93.5 136.1Q93.5 136.1 93.5 136.2L92.8 141.8Q92.8 141.9 92.8 141.9Q92.9 141.9 92.9 141.9L98.1 136.1Q98.2 136.0 98.4 136.0L101.0 136.0Q101.2 136.0 101.2 136.1Q101.2 136.2 101.1 136.3L96.1 142.0Q96.0 142.1 96.0 142.1L99.7 149.7Q99.7 149.8 99.7 149.8Q99.7 150.0 99.5 150.0L96.9 150.0Q96.7 150.0 96.7 149.8L93.9 144.1Q93.9 144.0 93.9 144.0Q93.8 144.0 93.8 144.1L92.4 145.7L92.3 145.8L91.8 149.8Q91.8 149.9 91.8 149.9Q91.7 150.0 91.6 150.0L89.3 150.0ZM105.4 150.2Q103.3 150.2 102.1 149.0Q100.9 147.9 100.9 146.0Q100.9 145.5 100.9 145.2L101.5 140.8Q101.7 139.3 102.4 138.2Q103.2 137.1 104.4 136.4Q105.6 135.8 107.1 135.8Q108.5 135.8 109.5 136.3Q110.5 136.9 111.1 137.8Q111.6 138.7 111.6 139.8Q111.6 140.0 111.6 140.4L111.6 140.5Q111.6 140.6 111.5 140.7Q111.4 140.7 111.3 140.7L109.0 140.7Q108.9 140.7 108.9 140.7Q108.8 140.6 108.8 140.5L108.9 140.4Q108.9 140.3 108.9 140.2Q108.9 139.3 108.3 138.8Q107.8 138.3 106.8 138.3Q105.8 138.3 105.1 138.9Q104.4 139.6 104.2 140.7L103.7 145.3Q103.7 145.4 103.7 145.7Q103.7 146.6 104.2 147.2Q104.8 147.7 105.8 147.7Q106.8 147.7 107.5 147.2Q108.1 146.6 108.2 145.7L108.4 144.8Q108.4 144.7 108.3 144.7L106.1 144.7Q106.0 144.7 105.9 144.6Q105.9 144.5 105.9 144.4L106.1 142.6Q106.1 142.5 106.2 142.4Q106.3 142.3 106.4 142.3L111.1 142.3Q111.2 142.3 111.3 142.4Q111.3 142.5 111.3 142.6L111.0 145.2Q110.7 147.5 109.2 148.8Q107.7 150.2 105.4 150.2Z',
    trzy: 'M111.6 122.6Q112.0 124.2 112.0 126.2Q112.0 127.5 111.9 128.1Q111.6 130.9 110.4 133.3Q108.7 136.7 105.7 138.5Q102.6 140.4 98.7 140.4Q94.9 140.4 92.2 138.4Q89.6 136.5 88.7 133.1Q88.4 131.6 88.4 130.0Q88.4 129.1 88.4 128.7Q88.5 128.4 88.7 128.2Q88.8 128.1 89.1 128.1L95.1 128.1Q95.7 128.1 95.6 128.7Q95.6 130.3 95.9 131.3Q96.1 132.6 97.1 133.4Q98.0 134.1 99.5 134.1Q102.3 134.1 103.6 131.6Q104.5 130.0 104.8 127.9Q104.9 126.8 104.9 126.3Q104.9 124.9 104.5 123.9Q103.6 121.5 100.9 121.5Q100.1 121.5 98.2 122.8Q97.9 122.9 97.7 122.9Q97.5 122.9 97.3 122.6L94.9 118.3Q94.8 118.1 94.8 118.0Q94.8 117.6 95.1 117.4L104.0 110.2Q104.1 110.1 104.1 110.0Q104.1 109.9 103.9 109.9L92.1 109.9Q91.8 109.9 91.7 109.7Q91.5 109.5 91.5 109.3L92.2 104.2Q92.2 104.0 92.4 103.8Q92.6 103.6 92.8 103.6L113.9 103.6Q114.1 103.6 114.3 103.8Q114.4 104.0 114.4 104.2L113.7 109.9Q113.7 110.4 113.2 110.7L105.8 117.0Q105.7 117.1 105.8 117.2Q105.8 117.3 106.0 117.3Q110.2 118.2 111.6 122.6Z',
};

const kolo = (r) => `M100 ${100 - r}a${r} ${r} 0 1 1 -.01 0Z`;
const punkty = (n, r, obrot = 0) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI - Math.PI / 2 + obrot;
    return [100 + r * Math.cos(a), 100 + r * Math.sin(a)].map((v) => v.toFixed(1));
});
const wielokat = (n, r, obrot) => `M${punkty(n, r, obrot).map((p) => p.join(' ')).join('L')}Z`;
const fala = (n, r, d) => `M${Array.from({ length: 241 }, (_, i) => {
    const a = (i / 240) * 2 * Math.PI;
    const q = r + d * Math.cos(n * a);
    return `${(100 + q * Math.sin(a)).toFixed(1)} ${(100 - q * Math.cos(a)).toFixed(1)}`;
}).join('L')}Z`;
const tarcza = (k) => {
    const p = (x, y) => `${(100 + x * k).toFixed(1)} ${(100 + y * k).toFixed(1)}`;
    return `M${p(0, -92)}C${p(34, -68)} ${p(58, -66)} ${p(80, -64)}C${p(84, 10)} ${p(58, 66)} ${p(0, 94)}`
        + `C${p(-58, 66)} ${p(-84, 10)} ${p(-80, -64)}C${p(-58, -66)} ${p(-34, -68)} ${p(0, -92)}Z`;
};

const ZLOTO = ['#fff3c4', '#e9b949', '#8a5a10', '#f6d57a', '#a8741a'];
const SREBRO = ['#ffffff', '#c4c9d2', '#6b727e', '#eef1f5', '#868d99'];
const BRAZ = ['#ffe0c2', '#d08a52', '#6e3a17', '#eab184', '#8b4d22'];

// obrys i srodek: kształt ramki i pola; pole: trzy odcienie; metal: ramka; znak: rysunek na polu.
const MEDALE = {
    first_100: {
        obrys: kolo(94), srodek: kolo(78), pole: ['#ff5a4d', '#c20a05', '#4a0200'], metal: ZLOTO,
        znak: `<path d="${NAPISY.sto}"/><g opacity=".9">${punkty(24, 68).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2"/>`).join('')}</g><path d="${NAPISY.kg}"/>`,
    },
    iron_will: {
        obrys: tarcza(1), srodek: tarcza(0.84), pole: ['#8f9db3', '#3b4657', '#10151d'], metal: SREBRO,
        znak: '<g transform="translate(100 92) scale(.92)"><rect x="-38" y="-5" width="76" height="10" rx="3"/><rect x="-46" y="-20" width="13" height="40" rx="4"/><rect x="33" y="-20" width="13" height="40" rx="4"/><rect x="-60" y="-13" width="11" height="26" rx="4"/><rect x="49" y="-13" width="11" height="26" rx="4"/></g>'
            + [64, 82, 100, 118, 136].map((x) => `<circle cx="${x}" cy="136" r="6"/>`).join(''),
    },
    volume_king: {
        obrys: wielokat(8, 96, Math.PI / 8), srodek: wielokat(8, 80, Math.PI / 8), pole: ['#ffb35c', '#c45a00', '#3f1700'], metal: ZLOTO,
        znak: '<path d="M54 66L76 94L100 54L124 94L146 66L137 122H63Z" stroke-linejoin="round"/><rect x="63" y="127" width="74" height="9" rx="4"/><circle cx="54" cy="62" r="6"/><circle cx="100" cy="50" r="6"/><circle cx="146" cy="62" r="6"/>',
    },
    streak_3: {
        obrys: fala(9, 90, 5), srodek: fala(9, 75, 4), pole: ['#ff8a3c', '#d42a06', '#4a0800'], metal: BRAZ,
        znak: `<path d="M100 44C104 66 138 78 138 114C138 140 121 156 100 156C79 156 62 140 62 114C62 97 72 88 78 76C82 86 88 90 92 90C90 74 92 58 100 44Z"/><path d="${NAPISY.trzy}" fill="#b32105"/>`,
    },
};

let licznik = 0;

// SVG medalu. Identyfikatory gradientów są za każdym razem inne, więc kilka medali na stronie sobie nie przeszkadza.
export function medal(id, { rozmiar = null } = {}) {
    const m = MEDALE[id];
    if (!m) return '';
    const u = `medal-${++licznik}`;
    const stopnie = (kolory) => kolory.map((k, i) => `<stop offset="${i / (kolory.length - 1)}" stop-color="${k}"/>`).join('');
    const wymiar = rozmiar ? ` width="${rozmiar}" height="${rozmiar}"` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"${wymiar} aria-hidden="true" focusable="false"><defs>`
        + `<linearGradient id="${u}-r" x1="0" y1="0" x2="1" y2="1">${stopnie(m.metal)}</linearGradient>`
        + `<radialGradient id="${u}-e" cx=".35" cy=".22" r=".95"><stop offset="0" stop-color="${m.pole[0]}"/><stop offset=".55" stop-color="${m.pole[1]}"/><stop offset="1" stop-color="${m.pole[2]}"/></radialGradient>`
        + `<linearGradient id="${u}-i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="${m.metal[1]}"/></linearGradient>`
        + `<clipPath id="${u}-c"><path d="${m.srodek}"/></clipPath>`
        + `<filter id="${u}-f" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="3" stdDeviation="2.2" flood-color="#000" flood-opacity=".55"/></filter></defs>`
        + `<path d="${m.obrys}" fill="url(#${u}-r)" stroke="#000" stroke-opacity=".35"/>`
        + `<path d="${m.srodek}" fill="url(#${u}-e)" stroke="#000" stroke-opacity=".45" stroke-width="2.5"/>`
        + `<g clip-path="url(#${u}-c)"><path d="${m.srodek}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="6"/><ellipse cx="72" cy="28" rx="112" ry="48" fill="#fff" opacity=".13" transform="rotate(-14 72 28)"/></g>`
        + `<g filter="url(#${u}-f)" fill="url(#${u}-i)">${m.znak}</g></svg>`;
}
