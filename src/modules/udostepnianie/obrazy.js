// Obrazy do rysowania: pliki aplikacji (logo, siłownia, medale) i zdjęcia użytkownika.
// Obraz: { zrodlo, szer, wys, wlasne }. Zdjęcia użytkownika żyją tylko w pamięci otwartego arkusza: bez zapisu i wysyłania.
import { medal } from '../gamification/medale.js';
import { wczytajZdjecie } from '../body/kadrowanie.js';

const DLUZSZY_BOK = 1920; // tyle potrzebuje Plakat w relacji; większe zdjęcie tylko zajmuje pamięć telefonu

export const BLAD_ZDJECIA = 'Nie udało się otworzyć tego zdjęcia. Wybierz inne, najlepiej w formacie JPG lub PNG.';

async function zAdresu(src) {
    const img = new Image();
    img.src = src;
    await img.decode();
    return { zrodlo: img, szer: img.naturalWidth, wys: img.naturalHeight, wlasne: false };
}

// Zmniejsza obraz na płótnie. Safari potrafi bez błędu narysować pustkę, gdy zdjęcie jeszcze się dekoduje: wtedy powtarza.
async function zmniejsz(img, szer, wys, bok) {
    const skala = Math.min(1, bok / Math.max(szer, wys));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(szer * skala));
    c.height = Math.max(1, Math.round(wys * skala));
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    const proba = document.createElement('canvas');
    proba.width = proba.height = 8;
    const p = proba.getContext('2d', { willReadFrequently: true });
    for (let i = 0; ; i++) {
        ctx.drawImage(img, 0, 0, c.width, c.height);
        p.drawImage(c, 0, 0, 8, 8);
        if (p.getImageData(0, 0, 8, 8).data.some((v, j) => j % 4 === 3 && v > 0)) break;
        if (i === 30) { zwolnij({ zrodlo: c }); throw new Error('NIE_ZDJECIE'); }
        await new Promise((r) => { setTimeout(r, 100); });
    }
    // Przezroczysty PNG: jasne tło jak papier, a nie czerń.
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, c.width, c.height);
    return { zrodlo: c, szer: c.width, wys: c.height };
}

// Zdjęcie z telefonu, obrócone według EXIF (robi to sam <img>) i zmniejszone. Zły plik: błąd NIE_ZDJECIE.
export async function zdjecieUzytkownika(plik) {
    const z = await wczytajZdjecie(plik);
    try {
        await z.img.decode?.().catch(() => {});
        return { ...await zmniejsz(z.img, z.szer, z.wys, DLUZSZY_BOK), wlasne: true };
    } finally {
        z.zwolnij();
    }
}

export function zwolnij(obraz) {
    if (obraz?.zrodlo instanceof HTMLCanvasElement) obraz.zrodlo.width = obraz.zrodlo.height = 0;
}

// Pliki aplikacji wczytujemy raz na otwarcie arkusza. Logo ma 1024 px, a rysujemy 92: pomniejszone wcześniej jest gładsze.
export async function obrazyAplikacji(medale = []) {
    const [logo, silownia, ...m] = await Promise.all([
        zAdresu('./img/logo.png').then((o) => zmniejsz(o.zrodlo, o.szer, o.wys, 256)).catch(() => null),
        zAdresu('./img/gym_background_bw.jpg').catch(() => null),
        ...medale.map((id) => zAdresu(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(medal(id, { rozmiar: 800 }))}`)),
    ]);
    return { logo, silownia: silownia || puste(), medale: m };
}

// Gdy pliku siłowni nie da się wczytać, zdjęcie zastępuje ciemne pole, a obrazek i tak powstaje.
function puste() {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 9;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(0,0,0,.85)';
    ctx.fillRect(0, 0, 16, 9);
    return { zrodlo: c, szer: 16, wys: 9, wlasne: false };
}
