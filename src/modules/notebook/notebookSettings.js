// Zeszyt: zapamiętane ustawienia (kopiowanie do nowej serii, wpisywanie wyników z ostatniego treningu, pismo) (localStorage, każdy dostęp w try/catch).

export const SETTINGS_KEY = 'ukis.bodybuild.zeszyt.ustawienia';
export const DEFAULT_SETTINGS = Object.freeze({ copyReps: true, copyWeight: false, fontSize: 'normal', autoFillLast: false });
export const FONT_SIZES = Object.freeze(['normal', 'large', 'xlarge']);

// `storage` bez wartości domyślnej w parametrze: sam odczyt `localStorage` może rzucić błąd
// (zablokowane dane witryny), więc sięgamy po niego dopiero wewnątrz try.
export function loadSettings(storage) {
  const settings = { ...DEFAULT_SETTINGS };
  try {
    const s = storage ?? globalThis.localStorage;
    const parsed = JSON.parse(s.getItem(SETTINGS_KEY));
    if (parsed && typeof parsed === 'object') {
      if (typeof parsed.copyReps === 'boolean') settings.copyReps = parsed.copyReps;
      if (typeof parsed.copyWeight === 'boolean') settings.copyWeight = parsed.copyWeight;
      if (typeof parsed.autoFillLast === 'boolean') settings.autoFillLast = parsed.autoFillLast;
      if (FONT_SIZES.includes(parsed.fontSize)) settings.fontSize = parsed.fontSize;
    }
  } catch {
    // brak pamięci albo zły JSON: zostają domyślne
  }
  return settings;
}

export function saveSettings(settings, storage) {
  try {
    const s = storage ?? globalThis.localStorage;
    s.setItem(SETTINGS_KEY, JSON.stringify({
      copyReps: !!settings.copyReps,
      copyWeight: !!settings.copyWeight,
      autoFillLast: !!settings.autoFillLast,
      fontSize: FONT_SIZES.includes(settings.fontSize) ? settings.fontSize : 'normal',
    }));
  } catch {
    // pamięć niedostępna: ustawienia nie zostaną zapamiętane
  }
}
