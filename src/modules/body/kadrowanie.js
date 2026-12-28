// Kadrowanie zdjęcia wyniku z wagi (UBB-62): geometria ramki i wycięcie zaznaczonego fragmentu. Bez okien i zdarzeń.
// Ramka { x, y, w, h } jest we współrzędnych zdjęcia 0–1, więc zmiana rozmiaru ekranu jej nie przesuwa.

// Model czyta najlepiej wycinek o dłuższym boku ok. 1000 px (próba z 26.12.2026).
export const DLUZSZY_BOK = 1000;
const JAKOSC_JPEG = 0.9;

const ogranicz = (v, min, max) => Math.min(Math.max(v, min), max);

export const ramkaStart = () => ({ x: 0.1, y: 0.2, w: 0.8, h: 0.6 });

export function przesunRamke(ramka, dx, dy) {
    return { ...ramka, x: ogranicz(ramka.x + dx, 0, 1 - ramka.w), y: ogranicz(ramka.y + dy, 0, 1 - ramka.h) };
}

// Jeden bok ramki: `poczatek` mówi, czy przesuwa się krawędź lewa/górna, czy prawa/dolna.
const przesunBok = (start, dlugosc, d, min, poczatek) => {
    // Ramka może być już mniejsza od minimum (obrót ekranu): wtedy nie rośnie sama, tylko dalej nie maleje.
    const najmniej = Math.min(min, dlugosc);
    if (!poczatek) return [start, ogranicz(dlugosc + d, najmniej, 1 - start)];
    const koniec = start + dlugosc;
    const nowy = ogranicz(start + d, 0, koniec - najmniej);
    return [nowy, koniec - nowy];
};

// `rog`: 'lg' | 'pg' | 'ld' | 'pd' (lewy/prawy, górny/dolny). Przeciwny róg stoi w miejscu.
export function przesunRog(ramka, rog, dx, dy, min = { w: 0.1, h: 0.1 }) {
    const [x, w] = przesunBok(ramka.x, ramka.w, dx, min.w, rog[0] === 'l');
    const [y, h] = przesunBok(ramka.y, ramka.h, dy, min.h, rog[1] === 'g');
    return { x, y, w, h };
}

// Największy rozmiar o proporcjach zdjęcia, który mieści się w podanym miejscu.
export function dopasuj(szer, wys, maxSzer, maxWys) {
    const skala = Math.min(maxSzer / szer, maxWys / wys);
    return { szer: szer * skala, wys: wys * skala };
}

export function wycinekPx(ramka, szer, wys) {
    const os = (start, dlugosc, calosc) => {
        const od = ogranicz(Math.round(start * calosc), 0, calosc - 1);
        return [od, ogranicz(Math.round((start + dlugosc) * calosc), od + 1, calosc) - od];
    };
    const [x, w] = os(ramka.x, ramka.w, szer);
    const [y, h] = os(ramka.y, ramka.h, wys);
    return { x, y, w, h };
}

// Mniejszy wycinek powiększamy: model dostaje zawsze ten sam rozmiar.
export function rozmiarWyjscia(w, h, bok = DLUZSZY_BOK) {
    const skala = bok / Math.max(w, h);
    return { w: Math.max(1, Math.round(w * skala)), h: Math.max(1, Math.round(h * skala)) };
}

// Plik z aparatu albo galerii → { img, szer, wys, zwolnij }. Błąd: NIE_ZDJECIE.
// Element <img> sam stosuje obrót z EXIF, a na płótnie nie powstaje kopia całego zdjęcia (limit pamięci na iPhonie).
export async function wczytajZdjecie(plik) {
    const url = URL.createObjectURL(plik);
    const img = document.createElement('img');
    const zwolnij = () => {
        URL.revokeObjectURL(url);
        img.removeAttribute('src');
    };
    try {
        await new Promise((gotowe, blad) => {
            img.onload = gotowe;
            img.onerror = blad;
            img.src = url;
        });
        if (!img.naturalWidth || !img.naturalHeight) throw new Error('puste');
    } catch (e) {
        zwolnij();
        throw new Error('NIE_ZDJECIE');
    }
    return { img, szer: img.naturalWidth, wys: img.naturalHeight, zwolnij };
}

const PROBY_RYSOWANIA = 30;
const PRZERWA_MS = 100;

const narysowane = (g, { w, h }) => g.getImageData(0, 0, w, h).data.some((v, i) => i % 4 === 3 && v > 0);

// Zaznaczony fragment zdjęcia w pełnej rozdzielczości → JPEG (data URL) o dłuższym boku DLUZSZY_BOK.
export async function wytnij(img, ramka) {
    const z = wycinekPx(ramka, img.naturalWidth, img.naturalHeight);
    const na = rozmiarWyjscia(z.w, z.h);
    const plotno = document.createElement('canvas');
    plotno.width = na.w;
    plotno.height = na.h;
    try {
        const g = plotno.getContext('2d');
        g.imageSmoothingQuality = 'high';
        // Safari bez błędu rysuje pustkę, gdy zdjęcie właśnie się dekoduje (duży plik): wtedy czekamy.
        for (let proba = 1; ; proba++) {
            g.drawImage(img, z.x, z.y, z.w, z.h, 0, 0, na.w, na.h);
            if (narysowane(g, na)) break;
            if (proba === PROBY_RYSOWANIA) throw new Error('NIE_ZDJECIE');
            await new Promise((r) => { setTimeout(r, PRZERWA_MS); });
        }
        // JPEG nie ma przezroczystości: pod zdjęciem PNG byłaby czerń.
        g.globalCompositeOperation = 'destination-over';
        g.fillStyle = 'white';
        g.fillRect(0, 0, na.w, na.h);
        const url = plotno.toDataURL('image/jpeg', JAKOSC_JPEG);
        if (!url.startsWith('data:image/jpeg')) throw new Error('NIE_ZDJECIE');
        return url;
    } finally {
        plotno.width = 0;
        plotno.height = 0;
    }
}
