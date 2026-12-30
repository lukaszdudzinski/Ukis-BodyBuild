// Co z localStorage jedzie w kopii zapasowej (zasada właściciela z 2026-12-04: nowe dane od razu w kopii).
// Każdy klucz aplikacji musi być na jednej z list poniżej; pilnuje tego test strażnika kopii w testach jednostkowych.
// Nowy klucz: dopisz go do LOCAL_KEYS (dane i ustawienia użytkownika) albo do SKIPPED_KEYS (z powodem).

// Klucze w sekcji `settings` kopii (starszy format, z walidacją przy odtwarzaniu w DatabaseManager).
export const SETTINGS_KEYS = [
  'uki-nickname', 'userNick', 'uki-avatar', 'uki_workout_templates', 'trainingExperience', 'dietGoal',
  'uki-bodybuild-gender', 'ukis.bodybuild.dieta.cel-kcal', 'ukis.bodybuild.rok-urodzenia', 'dietWorkerUrl',
  'uki_workout_schedules', 'uki_schedule_exceptions', 'uki-custom-wallpaper',
];

// Klucze w sekcji `local`: wracają przy odtworzeniu jeden do jednego.
export const LOCAL_KEYS = [
  // Avatar i tapeta ze zdjęcia: identyfikatory media://, same obrazy jadą w sekcji `media`.
  'uki-bodybuild-avatar',
  'uki-bodybuild-wallpaper',
  'ukis.bodybuild.avatar-sylwetka',
  'ukis.bodybuild.plec-potwierdzona',
  // Wygląd (motyw, tło, tapeta, przyciemnienie, rozmycie) i motyw Strefy trenera.
  'ukis.bodybuild.wyglad.motyw',
  'ukis.bodybuild.wyglad.tlo',
  'ukis.bodybuild.wyglad.tapeta',
  'ukis.bodybuild.wyglad.przyciemnienie',
  'ukis.bodybuild.wyglad.przyciemnienie-min',
  'ukis.bodybuild.wyglad.rozmycie',
  'ukis.bodybuild.trener.motyw',
  'uki-bodybuild-theme',
  // Strefa trenera: włączenie, kod trenera i wybrane sekcje (sam sejf jedzie w `trainerVault`).
  'ukis.bodybuild.trener.wlaczony',
  'ukis.bodybuild.trener.kod',
  'ukis.bodybuild.trener.sekcje',
  // Zeszyt, ćwiczenia, osiągnięcia i ustawienia.
  'ukis.bodybuild.zeszyt.ustawienia',
  'uki_custom_exercises',
  'uki_achievements',
  'ukis.bodybuild.wyzwania',
  'uki-bodybuild-reminder',
  'uki-experimental-numpad',
  'uki_backup_frequency',
  'uki_bodybuild_settings',
  'dietActivity',
  'uki_ai_premium_token',
  // Zgoda na funkcje AI (aiConsent.js): decyzja użytkownika jedzie z jego danymi.
  'ukis.bodybuild.ai.zgoda',
  // Dziennik porównań Gemmy z Gemini (porownanie.js, tylko u właściciela).
  'ukis.bodybuild.ai.porownanie',
];

// Klucze świadomie pominięte: stan tego urządzenia, migracje, szkice i rzeczy tymczasowe.
export const SKIPPED_KEYS = {
  'uki-bodybuild-last-version': 'wersja widziana na tym telefonie („Co nowego”)',
  'uki-bodybuild-media-migrated-v2': 'znacznik migracji',
  'uki-bodybuild-pwa-banner-dismissed': 'baner instalacji na tym telefonie',
  'uki-bodybuild-glass': 'dawny wygląd, usunięty',
  'uki-ui-version': 'dawny przełącznik wyglądu',
  'uki-ui-welcome-seen': 'dawne powitanie wyglądu',
  'uki_exercises_migrated': 'znacznik migracji',
  'uki_kvvfs_migrated': 'znacznik migracji bazy',
  'uki_install_date': 'data instalacji tego telefonu',
  'uki_ai_paywall_last_shown': 'stan okna PRO na tym telefonie',
  'uki_error_logs': 'dziennik błędów tego telefonu',
  'uki_last_ai_analysis': 'licznik czasu analiz na tym telefonie',
  'uki_last_backup_date': 'data ostatniej kopii z tego telefonu',
  'uki_active_training_draft': 'szkic trwającego treningu',
  'tutorial_global': 'samouczek',
  'tutorial_global_v21': 'samouczek',
  'tutorial_global_v22': 'samouczek',
  'tutorial_context_training': 'samouczek',
  'tutorial_context_diet': 'samouczek',
  'errorTelemetryUrl': 'adres dziennika błędów',
  'theme': 'klucz innych aplikacji UKIS w tej domenie',
  'ukis.bodybuild.trener.ostatnia-kopia': 'data ostatniej kopii z tego telefonu',
  'ukis.bodybuild.update.later': '„Wstrzymaj” aktualizację w tej sesji',
  'ukis.bodybuild.zeszyt.niezapisane': 'szkic niezapisanego wpisu w Zeszycie',
  'ukis.bodybuild.stoper': 'stoper cardio działający na tym telefonie',
  'ukis.bodybuild.baza-zapasowa': 'nazwa zapasowej bazy IndexedDB (tryb testowy), nie klucz localStorage',
  'ukis.bodybuild.wyglad.komunikat-klasyczny': 'jednorazowy komunikat po zmianie wyglądu',
  'ukis.bodybuild.wyglad.korekta-tla-r16': 'znacznik migracji',
  'ukis.bodybuild.wyglad.z-klasycznego': 'znacznik migracji',
  'ukis.bodybuild.nowy-adres.ukryte': 'przypomnienie o nowym adresie na tym telefonie',
  'ukis.bodybuild.info-ai-bezplatne': '„Nie pokazuj więcej” okna o bezpłatnej aplikacji na tym telefonie',
  'ukis.bodybuild.wstecz.bez-pytania': '„Nie pokazuj więcej” pytania o zamknięcie aplikacji przyciskiem Wstecz na tym telefonie',
  'ukis.bodybuild.usun-wszystko': 'chwilowa flaga „Usuń wszystkie moje dane” (do przeładowania)',
  'ukis.bodybuild.regulamin': 'akceptacja regulaminu na tym telefonie (nowy telefon pyta jeszcze raz)',
  'ukis.bodybuild.ai.kod': 'kod dostępu do AI w wersji testowej na tym telefonie',
  'ukis.bodybuild.ai.urzadzenie': 'losowy identyfikator tego telefonu do dziennego limitu AI (nowy telefon dostaje nowy)',
  'ukis.bodybuild.ai.porownanie.wlaczone': 'włącznik porównywania z Gemini: na nowym telefonie właściciel włącza go sam',
  'ukis.bodybuild.ai.porownanie.dostep': 'odpowiedź serwera, czy kod na tym telefonie może porównywać',
};

// Wartości kluczy z LOCAL_KEYS, które są na tym telefonie.
export function collectLocal(storage) {
  const out = {};
  for (const key of LOCAL_KEYS) {
    const value = storage.getItem(key);
    if (value !== null) out[key] = value;
  }
  return out;
}

// Dziennik porównań bywa duży (do 500 tys. znaków) i nie jest niezbędny: gdy zabraknie na niego miejsca, odtwarzanie
// idzie dalej, bo po ustawieniach wracają jeszcze zdjęcia.
const BEZ_PRZERYWANIA = ['ukis.bodybuild.ai.porownanie'];

// Odtwarza tylko klucze z LOCAL_KEYS (obcy klucz z pliku jest pomijany); brakujących w kopii nie rusza.
export function restoreLocal(storage, local) {
  if (!local || typeof local !== 'object') return 0;
  let n = 0;
  for (const key of LOCAL_KEYS) {
    if (typeof local[key] === 'string') {
      try {
        storage.setItem(key, local[key]);
      } catch (e) {
        if (BEZ_PRZERYWANIA.includes(key)) continue;
        throw e;
      }
      n += 1;
    }
  }
  return n;
}
