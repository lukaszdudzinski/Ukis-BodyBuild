// Stoper cardio: jeden na całą aplikację (UBB-46). Zapisuje godzinę startu, nie liczy tyknięć, więc działa po
// zablokowaniu ekranu i ponownym otwarciu aplikacji. Zatrzymany czas (przez „Stop” albo start w innym miejscu) czeka
// w `czekaja`, aż jego miejsce zapisze go u siebie i potwierdzi to przez `odebrano`: nieudany zapis go nie gubi.
// `sek` to zawsze pełny czas ćwiczenia, więc na ćwiczenie czeka najwyżej jeden wpis: ostatni.
// W zapisie są tylko identyfikatory: żadnych nazw ani danych klienta.
import { MAX_SEK, formatCzas } from './cardio.js';

export const KLUCZ = 'ukis.bodybuild.stoper';
const ZDARZENIE = 'ukis-stoper';
const MIEJSCA = ['zeszyt', 'klient', 'trening'];
const ODSWIEZANIE_MS = 500;

let pamiec = null; // zapis (tekst), gdy localStorage go nie przyjął
let interwal = null;
const wyczyszczone = new Set(); // ćwiczenia, których czekający czas skasowało wyczyszczenie pól (popraw)

const kopiaRef = (r) => ({ miejsce: r.miejsce, strona: r.strona == null ? null : String(r.strona), cwiczenie: String(r.cwiczenie) });
const tenSam = (a, b) => a.miejsce === b.miejsce && a.strona === b.strona && a.cwiczenie === b.cwiczenie;
const zastap = (czekaja, wpis) => [...czekaja.filter((w) => !tenSam(w, wpis)), wpis];
const poprawnyRef = (r) => !!r && MIEJSCA.includes(r.miejsce) && typeof r.cwiczenie === 'string'
  && (r.strona === null || typeof r.strona === 'string');
const poprawnaLiczba = (n) => Number.isFinite(n) && n >= 0;

// Stan czytany za każdym razem od nowa: mogła go zmienić druga karta. Uszkodzone wpisy są pomijane.
function odczytaj() {
  let stan = null;
  try {
    stan = JSON.parse(pamiec ?? globalThis.localStorage.getItem(KLUCZ));
  } catch {
    // pamięć niedostępna albo zły JSON: jakby stoper nie działał
  }
  const a = stan?.aktywny;
  const czekaja = Array.isArray(stan?.czekaja) ? stan.czekaja : [];
  return {
    aktywny: poprawnyRef(a) && poprawnaLiczba(a.baza) && poprawnaLiczba(a.start) ? a : null,
    czekaja: czekaja.filter((w) => poprawnyRef(w) && poprawnaLiczba(w.sek)).reduce(zastap, []),
  };
}

function zapisz(stan) {
  const tekst = JSON.stringify(stan);
  try {
    globalThis.localStorage.setItem(KLUCZ, tekst);
    pamiec = null;
  } catch {
    pamiec = tekst;
  }
}

// Zegar telefonu cofnięty w trakcie: upływ liczy się jako zero.
function czas(aktywny, teraz) {
  const uplyw = Math.max(0, Math.floor((teraz - aktywny.start) / 1000));
  return Math.min(MAX_SEK, aktywny.baza + uplyw);
}

const zatrzymany = (aktywny, teraz) => ({ ...kopiaRef(aktywny), sek: czas(aktywny, teraz) });

export function dzialajacy() {
  return odczytaj().aktywny;
}

export function czyDziala(ref) {
  const { aktywny } = odczytaj();
  return !!aktywny && tenSam(aktywny, kopiaRef(ref));
}

export function sekundy(teraz = Date.now()) {
  const { aktywny } = odczytaj();
  return aktywny ? czas(aktywny, teraz) : 0;
}

// `baza`: czas już wpisany („Dalej” dolicza do niego); wartość, której odczyt by nie przyjął, to zero.
export function start(ref, baza, teraz = Date.now()) {
  const { aktywny, czekaja } = odczytaj();
  const wpisane = Number(baza);
  const nowy = { ...kopiaRef(ref), baza: poprawnaLiczba(wpisane) ? wpisane : 0, start: teraz };
  if (aktywny && tenSam(aktywny, nowy)) return;
  zapisz({ aktywny: nowy, czekaja: aktywny ? zastap(czekaja, zatrzymany(aktywny, teraz)) : czekaja });
  oglos();
}

// Zwraca zatrzymany czas. Ten sam wpis czeka na `odebrano`: wywołujący potwierdza go dopiero po udanym zapisie.
// Zero sekund nie czeka, bo nie ma czego stracić.
export function stop(teraz = Date.now()) {
  const { aktywny, czekaja } = odczytaj();
  if (!aktywny) return null;
  const wpis = zatrzymany(aktywny, teraz);
  zapisz({ aktywny: null, czekaja: wpis.sek ? zastap(czekaja, wpis) : czekaja });
  oglos();
  return wpis;
}

export function czekajace(miejsce) {
  return odczytaj().czekaja.filter((w) => w.miejsce === miejsce);
}

// Czas wpisany ręcznie zastępuje czekający, a wyczyszczony (0 albo null) go kasuje. Gdy nic nie czeka, nic nie robi.
// Wołać przy każdej zmianie pól: puste pole bywa tylko chwilą między skasowaniem cyfr a wpisaniem nowych, więc następny
// czas tego samego ćwiczenia przywraca wpis.
export function popraw(ref, sek) {
  const { aktywny, czekaja } = odczytaj();
  const wpis = { ...kopiaRef(ref), sek };
  const id = JSON.stringify([wpis.miejsce, wpis.strona, wpis.cwiczenie]);
  if (!czekaja.some((w) => tenSam(w, wpis)) && !wyczyszczone.has(id)) return;
  if (sek) wyczyszczone.delete(id);
  else wyczyszczone.add(id);
  zapisz({ aktywny, czekaja: sek ? zastap(czekaja, wpis) : czekaja.filter((w) => !tenSam(w, wpis)) });
}

// Zapis się udał. Wpis znika tylko, gdy zapisano dokładnie jego czas: nowszy czeka dalej.
export function odebrano(wpis) {
  const { aktywny, czekaja } = odczytaj();
  const zostaje = czekaja.filter((w) => !(tenSam(w, wpis) && w.sek === wpis.sek));
  if (zostaje.length < czekaja.length) zapisz({ aktywny, czekaja: zostaje });
}

export function porzuc(miejsce, cwiczenie = null) {
  const stan = odczytaj();
  const zostaje = (w) => w.miejsce !== miejsce || (cwiczenie !== null && w.cwiczenie !== String(cwiczenie));
  const aktywny = stan.aktywny && zostaje(stan.aktywny) ? stan.aktywny : null;
  const czekaja = stan.czekaja.filter(zostaje);
  if (aktywny === stan.aktywny && czekaja.length === stan.czekaja.length) return;
  zapisz({ aktywny, czekaja });
  oglos();
}

// ---------- czas na żywo: elementy [data-stoper="<miejsce>:<cwiczenie>"] ----------

function odswiez() {
  if (typeof document === 'undefined') return;
  const aktywny = dzialajacy();
  if (!aktywny) {
    clearInterval(interwal);
    interwal = null;
    return;
  }
  interwal ??= setInterval(odswiez, ODSWIEZANIE_MS);
  const id = `${aktywny.miejsce}:${aktywny.cwiczenie}`;
  const tekst = formatCzas(sekundy());
  for (const el of document.querySelectorAll('[data-stoper]')) {
    if (el.dataset.stoper === id && el.textContent !== tekst) el.textContent = tekst;
  }
}

// Najpierw zdarzenie, potem czas: słuchacz mógł właśnie narysować pole stopera.
// innaKarta: zmiana z drugiej karty przeglądarki. Czasy zapisuje tamta karta; ta tylko je pokazuje, bo swoimi starszymi
// danymi nadpisałaby nowsze.
function oglos(innaKarta = false) {
  globalThis.window?.dispatchEvent?.(new CustomEvent(ZDARZENIE, { detail: { innaKarta } }));
  odswiez();
}

// Zdarzenie z drugiej karty: localStorage ma nowszy stan niż kopia w pamięci.
globalThis.window?.addEventListener?.('storage', (e) => {
  if (e.key !== KLUCZ) return;
  pamiec = null;
  oglos(true);
});
globalThis.window?.addEventListener?.('pageshow', odswiez);
globalThis.document?.addEventListener?.('visibilitychange', odswiez);
odswiez();
