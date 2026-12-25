// Cardio: czas zamiast serii (UBB-46). Czyste funkcje wspólne dla Zeszytu, Zeszytu klienta i Treningu.
// Zapis: cardioSeconds (całe sekundy) i duration_minutes (zaokrąglone); starsze treningi mają tylko minuty.
import { exerciseKey, findExercise } from '../../data/ExerciseCatalog.js';

const MAX_MIN = 999;
export const MAX_SEK = MAX_MIN * 60 + 59;

export function jestCardio(nazwa) {
  return findExercise(nazwa)?.category === 'Cardio' || exerciseKey(nazwa).startsWith('cardio');
}

// Ćwiczenie sesji klienta (sejf Strefy trenera) jest cardio, gdy ma `cardioSec`: całe sekundy, 0 = jeszcze bez czasu.
export function jestCardioSesji(ex) {
  return Number.isInteger(ex?.cardioSec) && ex.cardioSec >= 0;
}

export function sekundyCardio(ex) {
  if (ex?.cardioSeconds > 0) return Math.round(ex.cardioSeconds);
  if (ex?.duration_minutes > 0) return Math.round(ex.duration_minutes * 60);
  return 0;
}

export function minutyCardio(sek) {
  return Math.round(sek / 60);
}

const dwieCyfry = (n) => String(n).padStart(2, '0');

export function formatCzas(sek) {
  const min = Math.floor(sek / 60);
  const s = dwieCyfry(sek % 60);
  return min < 60 ? `${min}:${s}` : `${Math.floor(min / 60)}:${dwieCyfry(min % 60)}:${s}`;
}

// Teksty do pól „min” i „s”; bez czasu pola są puste (widać podpowiedź).
export function polaCzasu(sek) {
  if (!sek) return { min: '', sek: '' };
  return { min: String(Math.floor(sek / 60)), sek: dwieCyfry(sek % 60) };
}

// Podpowiedź w pustych polach, gdy nie ma czasu z ostatniego treningu.
export const BEZ_CZASU = Object.freeze({ min: '0', sek: '00' });

// Wynik ćwiczenia na listach (Historia, podglądy); '' dla ćwiczenia innego rodzaju i cardio bez czasu.
export function opisCzasu(ex) {
  const sek = ex?.type === 'cardio' ? sekundyCardio(ex) : 0;
  return sek ? `Czas: ${formatCzas(sek)}` : '';
}

// Napis zamiast wyniku, gdy ćwiczenie nie ma ani serii, ani czasu.
export function brakWyniku(ex) {
  return ex?.type === 'cardio' ? 'Brak czasu' : 'Brak serii';
}

// Ćwiczenia dnia z superseriami rozpisanymi na ich ćwiczenia: serie, kilogramy i czas liczymy z tej listy.
export function rozpiszSuperserie(exercises) {
  return (Array.isArray(exercises) ? exercises : [])
    .flatMap((ex) => (ex?.type === 'superset' && Array.isArray(ex.exercises) ? ex.exercises : [ex])).filter(Boolean);
}

// Dzień z samym cardio (także w superserii, bez żadnej serii): suma sekund, 0 bez wpisanego czasu. Każdy inny dzień: null.
export function czasSamegoCardio(exercises) {
  const lista = rozpiszSuperserie(exercises);
  if (!lista.length || lista.some((ex) => ex.type !== 'cardio' || ex.sets?.length)) return null;
  return lista.reduce((suma, ex) => suma + sekundyCardio(ex), 0);
}

// Odczyt pól; puste pola i samo zero to brak czasu (sek: null), a nie błąd.
export function czasZPol(min, sek) {
  const [m, s] = [min, sek].map((v) => String(v ?? '').trim());
  if (!/^\d*$/.test(m) || !/^\d*$/.test(s) || Number(m) > MAX_MIN || Number(s) > 59) return { ok: false, sek: null };
  return { ok: true, sek: Number(m) * 60 + Number(s) || null };
}

// Które z pól ma wartość, której nie da się zapisać.
export function zlePolaCzasu(min, sek) {
  return { min: !czasZPol(min, '').ok, sek: !czasZPol('', sek).ok };
}

// Pierwsze złe pole czasu i komunikat, który wystarcza bez patrzenia na pole; null, gdy oba są dobre.
export function bladCzasu(nazwa, min, sek) {
  const zle = zlePolaCzasu(min, sek);
  const pole = zle.min ? 'min' : zle.sek ? 'sek' : null;
  if (!pole) return null;
  const zakres = pole === 'min' ? `minuty to liczba od 0 do ${MAX_MIN}` : 'sekundy to liczba od 0 do 59';
  return { pole, tekst: `Popraw czas ćwiczenia „${String(nazwa ?? '').trim() || 'cardio'}”: ${zakres}.` };
}
