import instalacja from './instalacja.js';
import pierwszeKroki from './pierwsze-kroki.js';
import trening from './trening.js';
import zeszyt from './zeszyt.js';
import platnosci from './platnosci.js';

export const ROZDZIALY = [instalacja, pierwszeKroki, trening, zeszyt, platnosci];

export function rozdzial(id) {
    return ROZDZIALY.find(r => r.id === id);
}
