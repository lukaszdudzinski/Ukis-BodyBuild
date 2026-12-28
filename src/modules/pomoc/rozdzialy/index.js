import instalacja from './instalacja.js';
import pierwszeKroki from './pierwsze-kroki.js';
import trening from './trening.js';
import zeszyt from './zeszyt.js';
import dieta from './dieta.js';
import pomiary from './pomiary.js';
import profil from './profil.js';
import platnosci from './platnosci.js';
import kreatorSilowy from './kreator-silowy.js';

export const ROZDZIALY = [instalacja, pierwszeKroki, trening, zeszyt, dieta, pomiary, profil, platnosci, kreatorSilowy];

export function rozdzial(id) {
    return ROZDZIALY.find(r => r.id === id);
}
