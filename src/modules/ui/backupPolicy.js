// Kiedy aplikacja pyta o kopię zapasową. Czysta funkcja, bez dostępu do bazy i localStorage.
// lastBackup: data RRRR-MM-DD albo pusta; today: RRRR-MM-DD; hasData: użytkownik ma własne dane
// (trening, pomiar albo wpis diety); hadActivity: po dacie ostatniej kopii był trening.
export function shouldPromptBackup({ lastBackup, freq, today, hasData, hadActivity }) {
    if (freq === 'never') return false;
    // Pierwsze uruchomienie bez danych: nie ma jeszcze czego kopiować, więc nie pytamy.
    if (!lastBackup) return !!hasData;

    const diffDays = Math.floor((new Date(today) - new Date(lastBackup)) / (1000 * 60 * 60 * 24));
    if (freq === 'daily') return diffDays >= 1;
    if (freq === 'weekly') return diffDays >= 7;
    if (freq === 'monthly') return diffDays >= 30;
    if (freq === 'bimonthly') return diffDays >= 60;
    if (freq === 'activity') return diffDays >= 1 && !!hadActivity;
    return false;
}
