import { DatabaseManager } from '../db/DatabaseManager.js';
import { shouldPromptBackup } from './backupPolicy.js';
import { localDateStr } from '../notebook/notebookModel.js'; // „dziś” = data lokalna telefonu, nie UTC

export const BackupUI = {
    init: () => {
        setTimeout(BackupUI.checkDailyBackup, 5000); // 5 sec delay to not block UI
    },
    
    checkDailyBackup: async () => {
        // Strona instalacji w karcie przeglądarki: przypomnienie należy do zainstalowanej aplikacji.
        if (window.UkiAppStart && !window.UkiAppStart.isAppMode()) return;
        const freq = localStorage.getItem('uki_backup_frequency') || 'activity';
        if (freq === 'never') return;

        const today = localDateStr();
        const lastBackup = localStorage.getItem('uki_last_backup_date');
        
        let hasData = false;
        let hadActivity = false;
        try {
            if (!lastBackup) {
                // Bez daty kopii pytamy tylko, gdy w aplikacji są już jakieś dane. Błąd odczytu = nie pytamy.
                const [trainings, measurements, dietLogs] = await Promise.all([
                    DatabaseManager.getTrainings(),
                    DatabaseManager.getMeasurements(),
                    DatabaseManager.getDietLogs()
                ]);
                hasData = trainings.length > 0 || measurements.length > 0 || dietLogs.length > 0;
            } else if (freq === 'activity') {
                // Sprawdź czy po dacie ostatniego backupu był jakiś trening
                const trainings = await DatabaseManager.getTrainings();
                hadActivity = trainings.some(t => t.date >= lastBackup && t.date < today);
            }
        } catch(e) {}

        const shouldPrompt = shouldPromptBackup({ lastBackup, freq, today, hasData, hadActivity });

        if (shouldPrompt) {
            const nickname = localStorage.getItem('uki-nickname') || 'Uki';
            if (confirm(`Witaj ${nickname}! Zauważyłem, że przydałaby się nowa kopia zapasowa (archiwum bazy danych). Czy utworzyć archiwum teraz?`)) {
                try {
                    const dataStr = await DatabaseManager.exportDatabase();
                    const blob = new Blob([dataStr], {type: "application/json"});
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    const now = new Date();
                    const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '-');
                    const cleanNick = nickname.replace(/[^a-zA-Z0-9]/g, '');
                    a.download = `bodybuild_backup_${cleanNick}_${today}_${timeStr}.json`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                    
                    localStorage.setItem('uki_last_backup_date', today);
                    alert("Kopia utworzona i pobrana. Zapisz ją w bezpiecznym miejscu (np. iCloud/Dysk Google)!");
                } catch (err) {
                    alert("Błąd podczas eksportu: " + err.message);
                }
            } else {
                localStorage.setItem('uki_last_backup_date', today);
            }
        }
    }
};
