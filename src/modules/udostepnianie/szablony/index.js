// Szablony obrazków w kolejności, w jakiej widać je w arkuszu (pierwszy pasujący jest domyślny).
import kartka from './kartka.js';
import plakat from './plakat.js';
import podsumowanie from './podsumowanie.js';
import polaroid from './polaroid.js';

export const SZABLONY = [kartka, polaroid, plakat, podsumowanie];

export const pasujace = (dane) => SZABLONY.filter((s) => s.pasuje(dane));
