// Gotowy obrazek PNG z danych i szablonu.
import { FORMATY, kolory, wczytajCzcionki } from './plotno.js';

// obrazy: z obrazyAplikacji(); zdjecia: lista zdjęć użytkownika (może być pusta).
export async function obrazek({ szablon, format, dane, obrazy, zdjecia = [] }) {
    await wczytajCzcionki();
    const rozmiar = FORMATY[format];
    const c = document.createElement('canvas');
    c.width = rozmiar.w;
    c.height = rozmiar.h;
    try {
        szablon.rysuj(c.getContext('2d'), { format, rozmiar, k: kolory(), dane, obrazy, zdjecia: zdjecia.slice(0, szablon.zdjec) });
        const blob = await new Promise((gotowe) => { c.toBlob(gotowe, 'image/png'); });
        if (!blob) throw new Error('BRAK_OBRAZKA');
        return blob;
    } finally {
        c.width = c.height = 0; // Safari trzyma pamięć płótna, dopóki ma wymiary
    }
}
