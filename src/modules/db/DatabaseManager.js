import { TRAINER_TABLES_SQL, exportVaultRaw, vaultExists, vaultImportQueries } from '../trainer/trainerVault.js';
import { isCatalogExercise } from '../../data/ExerciseCatalog.js';
import { isTestMode } from '../trainer/trainerAccess.js';
import { KCAL_GOAL_KEY, BIRTH_YEAR_KEY, importKcalGoal, reportKcalIncident, saveBirthYear } from '../diet/kcalGoal.js';
import { MediaManager } from './MediaManager.js';
import { collectLocal, restoreLocal } from './backupScope.js';
import { localDateStr, zmienNazwyCwiczen } from '../notebook/notebookModel.js'; // „dziś” = data lokalna telefonu, nie UTC

let worker = null;
let isReady = false;
let initPromise = null;
let msgId = 0;
const resolvers = {};

function sendMessage(action, payload = {}) {
    return new Promise((resolve, reject) => {
        const id = ++msgId;
        resolvers[id] = { resolve, reject };
        worker.postMessage({ id, action, payload });
    });
}

// `exec` dla sejfu Strefy trenera: jedno polecenie, wiersze jako obiekty.
async function execRows(sql, bind) {
    return (await sendMessage('exec', { sql, bind, rowMode: 'object' })).result;
}

// Jedyna lista kolumn pomiaru (bez `id` i `created_at`). Z niej powstaje SQL w addMeasurement, updateMeasurement
// i w imporcie kopii, żeby nowej kolumny nie dało się dopisać w jednym miejscu, a zapomnieć w innym.
// Nowa kolumna: dopisz ją tutaj i dodaj ALTER TABLE do listy migracji w createTables.
// Skład ciała z wagi (plan Tanita, zadanie 2): fat_kg … visceral to liczby z wydruku, sklad_json to dodatki
// ({ zrodlo, odczyt_ai, poprawione, przeliczone, segmenty }), nieużywane w wykresach.
export const MEASUREMENT_COLUMNS = Object.freeze([
    'date', 'weight', 'chest', 'waist', 'hips', 'thigh', 'biceps', 'photo', 'height', 'neck', 'bf_measured',
    'fat_kg', 'ffm_kg', 'muscle_kg', 'water_kg', 'water_pct', 'bone_kg', 'bmr_kcal', 'visceral', 'sklad_json'
]);

// Wartość kolumny pomiaru do zapisu: brak → null, `sklad_json` podany jako obiekt → tekst JSON.
function measurementValue(col, v) {
    if (v === undefined) return null;
    if (col === 'sklad_json' && v !== null && typeof v === 'object') return JSON.stringify(v);
    return v;
}

export const DatabaseManager = {
    sendMessage: async (action, payload = {}) => { await DatabaseManager.init(); return sendMessage(action, payload); },
    runMediaMigrationAndCleanup: async () => {
        try {
            const isMigrated = localStorage.getItem('uki-bodybuild-media-migrated-v2');
            if (!isMigrated) {
                console.log("Starting DB Media Migration...");
                const { MediaManager } = await import('./MediaManager.js');
                
                // 1. Measurements
                const measResp = await sendMessage('exec', { sql: "SELECT id, photo FROM measurements WHERE photo LIKE 'data:image%'", rowMode: 'object' });
                if (measResp.result && measResp.result.length > 0) {
                    for (let m of measResp.result) {
                        try {
                            const id = await MediaManager.saveMedia(m.photo);
                            await sendMessage('exec', { sql: "UPDATE measurements SET photo = ? WHERE id = ?", bind: [id, m.id] });
                        } catch(e) { console.error(e); }
                    }
                }
                
                // 2. Diet Logs
                const dietResp = await sendMessage('exec', { sql: "SELECT id, thumbnail FROM diet_logs WHERE thumbnail LIKE 'data:image%'", rowMode: 'object' });
                if (dietResp.result && dietResp.result.length > 0) {
                    for (let d of dietResp.result) {
                        try {
                            const id = await MediaManager.saveMedia(d.thumbnail);
                            await sendMessage('exec', { sql: "UPDATE diet_logs SET thumbnail = ? WHERE id = ?", bind: [id, d.id] });
                        } catch(e) { console.error(e); }
                    }
                }
                
                // 3. Trainings (social photos)
                const trainResp = await sendMessage('exec', { sql: "SELECT id, social_photos_json FROM trainings WHERE social_photos_json LIKE '%data:image%'", rowMode: 'object' });
                if (trainResp.result && trainResp.result.length > 0) {
                    for (let t of trainResp.result) {
                        try {
                            let photos = JSON.parse(t.social_photos_json);
                            let newPhotos = [];
                            for (let p of photos) {
                                if (p.startsWith('data:image')) {
                                    const id = await MediaManager.saveMedia(p);
                                    newPhotos.push(id);
                                } else {
                                    newPhotos.push(p);
                                }
                            }
                            await sendMessage('exec', { sql: "UPDATE trainings SET social_photos_json = ? WHERE id = ?", bind: [JSON.stringify(newPhotos), t.id] });
                        } catch(e) { console.error(e); }
                    }
                }

                // Vacuum to reclaim space!
                try {
                    await sendMessage('exec', { sql: "VACUUM" });
                    console.log("Database vacuumed successfully.");
                } catch(e) { console.error("Vacuum failed (maybe not enough space), but migration done.", e); }

                localStorage.setItem('uki-bodybuild-media-migrated-v2', 'true');
            }

            // Automatyczne usuwanie miniatur diety zostało przeniesione do ręcznego Storage Managera w DiagnosticsUI

        } catch(err) {
            console.error("Migration error", err);
        }
    },

    init: async () => {
        if (isReady) return true;
        if (initPromise) return initPromise;

        initPromise = new Promise(async (resolve, reject) => {
            try {
                if (!worker) {
                    // Adres bez query: service worker ma ten plik w CORE_ASSETS, więc baza startuje także offline.
                    worker = new Worker(new URL('./dbWorker.js', import.meta.url));
                    worker.onmessage = (e) => {
                        const { id, success, result, lastInsertId, error } = e.data;
                        if (resolvers[id]) {
                            if (success) {
                                resolvers[id].resolve({ result, lastInsertId });
                            } else {
                                resolvers[id].reject(new Error(error));
                            }
                            delete resolvers[id];
                        }
                    };
                }
                
                // Zapasowa baza w IndexedDB (bez OPFS) wyłącznie w trybie testowym; u użytkowników błąd OPFS przerywa start.
                await sendMessage('init', { allowIdbFallback: isTestMode() });
                
                await DatabaseManager.createTables();
                DatabaseManager.runMediaMigrationAndCleanup().catch(e => console.error(e));
                isReady = true;
                resolve(true);
            } catch (err) {
                console.error('Failed to initialize SQLite Worker:', err);
                // Bez tego jedna nieudana próba (np. plik bazy chwilowo zajęty) blokowałaby bazę do przeładowania.
                initPromise = null;
                reject(err);
            }
        });
        return initPromise;
    },

    migrateFromKvvfsIfNeeded: async () => {
        if (localStorage.getItem('uki_kvvfs_migrated')) return;
        
        try {
            console.log("Checking for legacy KVvfs data...");
            const sqlite3InitModule = (await import('../../../libs/sqlite/sqlite3.mjs')).default;
            const sqlite3 = await sqlite3InitModule({ print: console.log, printErr: console.error });
            
            const db = new sqlite3.oo1.DB('local', 'c', 'kvvfs');
            
            const res = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='trainings'", {rowMode: 'array'});
            if (res && res.length > 0) {
                console.log("Found legacy KVvfs database! Migrating to OPFS...");
                const byteArray = sqlite3.capi.sqlite3_js_db_export(db.pointer);
                if (byteArray && byteArray.byteLength > 0) {
                    await sendMessage('import_raw', { buffer: byteArray.buffer });
                    console.log("Migration successful!");
                }
                if (byteArray && sqlite3.wasm && sqlite3.wasm.dealloc) {
                    sqlite3.wasm.dealloc(byteArray);
                }
            } else {
                console.log("No legacy KVvfs data found.");
            }
            db.close();
            localStorage.setItem('uki_kvvfs_migrated', 'true');
        } catch (e) {
            console.warn("Migration from KVvfs failed or not applicable:", e);
            localStorage.setItem('uki_kvvfs_migrated', 'failed');
        }
    },

    createTables: async () => {
        const queries = [
            { sql: `CREATE TABLE IF NOT EXISTS measurements (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                date TEXT NOT NULL,
                weight REAL NOT NULL,
                chest REAL,
                waist REAL,
                hips REAL,
                thigh REAL,
                biceps REAL,
                photo TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );` },
            { sql: `CREATE TABLE IF NOT EXISTS trainings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                date TEXT NOT NULL,
                duration_seconds INTEGER NOT NULL,
                exercises_json TEXT NOT NULL,
                name TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );` },
            { sql: `CREATE TABLE IF NOT EXISTS diet_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                date TEXT NOT NULL,
                meal_type TEXT NOT NULL,
                food_name TEXT NOT NULL,
                calories INTEGER DEFAULT 0,
                protein INTEGER DEFAULT 0,
                carbs INTEGER DEFAULT 0,
                fat INTEGER DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );` },
            { sql: `CREATE TABLE IF NOT EXISTS ai_analyses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                date TEXT NOT NULL,
                type TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );` },
            ...TRAINER_TABLES_SQL.map((sql) => ({ sql }))
        ];

        await sendMessage('exec_multiple', { queries });

        // Migracje — bezpieczne: try/catch ignoruje błąd jeśli kolumna już istnieje (nowe bazy)
        // MUSZĄ być tu dla starszych baz danych które nie miały tych kolumn w CREATE TABLE
        const migrations = [
            `ALTER TABLE trainings ADD COLUMN name TEXT;`,
            `ALTER TABLE trainings ADD COLUMN type TEXT;`,
            `ALTER TABLE trainings ADD COLUMN social_photos_json TEXT;`,
            `ALTER TABLE trainings ADD COLUMN smartwatch_json TEXT;`,
            `ALTER TABLE measurements ADD COLUMN height REAL;`,
            `ALTER TABLE measurements ADD COLUMN neck REAL;`,
            `ALTER TABLE measurements ADD COLUMN bf_measured REAL;`,
            // Skład ciała z wagi (plan Tanita, zatwierdzone przez właściciela 2026-12-22). Stare wpisy: NULL.
            `ALTER TABLE measurements ADD COLUMN fat_kg REAL;`,
            `ALTER TABLE measurements ADD COLUMN ffm_kg REAL;`,
            `ALTER TABLE measurements ADD COLUMN muscle_kg REAL;`,
            `ALTER TABLE measurements ADD COLUMN water_kg REAL;`,
            `ALTER TABLE measurements ADD COLUMN water_pct REAL;`,
            `ALTER TABLE measurements ADD COLUMN bone_kg REAL;`,
            `ALTER TABLE measurements ADD COLUMN bmr_kcal REAL;`,
            `ALTER TABLE measurements ADD COLUMN visceral REAL;`,
            `ALTER TABLE measurements ADD COLUMN sklad_json TEXT;`,
            `ALTER TABLE diet_logs ADD COLUMN thumbnail TEXT;`
        ];

        for (let m of migrations) {
            try {
                await sendMessage('exec', { sql: m });
            } catch (e) {
                // column might already exist
            }
        }

        await DatabaseManager.ensureSourceColumn();
    },

    // Kolumna `source` (np. 'zeszyt') — dodawana tylko gdy jej brak, żeby nie sypać błędów "duplicate column" w konsoli.
    ensureSourceColumn: async () => {
        const info = await sendMessage('exec', { sql: `PRAGMA table_info(trainings)`, rowMode: 'object' });
        if (!info.result.some(col => col.name === 'source')) {
            await sendMessage('exec', { sql: `ALTER TABLE trainings ADD COLUMN source TEXT` });
        }
    },

    addMeasurement: async (data) => {
        await DatabaseManager.init();
        // Data i waga jak podane; pozostałe pola: pusta wartość (także 0) → NULL, jak dotąd.
        const bind = MEASUREMENT_COLUMNS.map(col =>
            (col === 'date' || col === 'weight') ? data[col] : measurementValue(col, data[col] || null));
        const response = await sendMessage('exec', {
            sql: `INSERT INTO measurements (${MEASUREMENT_COLUMNS.join(', ')}) VALUES (${MEASUREMENT_COLUMNS.map(() => '?').join(', ')})`,
            bind,
            needLastInsertId: true
        });
        return { ...data, id: response.lastInsertId };
    },

    // Zmienia tylko kolumny z MEASUREMENT_COLUMNS obecne w `data` (undefined → NULL). Pozostałe zostają,
    // więc formularz bez sekcji składu nie zeruje pól składu. Klucze spoza listy są pomijane.
    updateMeasurement: async (id, data) => {
        await DatabaseManager.init();
        const cols = MEASUREMENT_COLUMNS.filter(col => Object.prototype.hasOwnProperty.call(data, col));
        if (cols.length === 0) return;
        await sendMessage('exec', {
            sql: `UPDATE measurements SET ${cols.map(col => `${col}=?`).join(', ')} WHERE id=?`,
            bind: [...cols.map(col => measurementValue(col, data[col])), id]
        });
    },
    
    addTraining: async (data) => {
        await DatabaseManager.init();
        const response = await sendMessage('exec', {
            sql: `INSERT INTO trainings (date, duration_seconds, exercises_json, name, type, social_photos_json, smartwatch_json, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            bind: [
                data.date, 
                isNaN(data.duration_seconds) ? 0 : data.duration_seconds, 
                JSON.stringify(data.exercises),
                data.name || '',
                data.type || 'strength',
                data.socialPhotos ? JSON.stringify(data.socialPhotos) : null,
                data.smartwatch ? JSON.stringify(data.smartwatch) : null,
                data.source ?? null
            ],
            needLastInsertId: true
        });
        return { ...data, id: response.lastInsertId };
    },

    updateTraining: async (data) => {
        await DatabaseManager.init();
        await sendMessage('exec', {
            sql: `UPDATE trainings SET duration_seconds = ?, exercises_json = ?, name = ?, type = ?, social_photos_json = ?, smartwatch_json = ?, source = COALESCE(?, source) WHERE id = ?`,
            bind: [
                isNaN(data.duration_seconds) ? 0 : data.duration_seconds, 
                JSON.stringify(data.exercises),
                data.name || '',
                data.type || 'strength',
                data.socialPhotos ? JSON.stringify(data.socialPhotos) : null,
                data.smartwatch ? JSON.stringify(data.smartwatch) : null,
                data.source ?? null,
                data.id
            ]
        });
        return data;
    },

    getTrainings: async () => {
        await DatabaseManager.init();
        const response = await sendMessage('exec', {
            sql: `SELECT * FROM trainings ORDER BY date DESC, created_at DESC`,
            rowMode: 'object'
        });
        return response.result.map(DatabaseManager._mapTrainingRow);
    },

    _mapTrainingRow: (row) => ({
        ...row,
        exercises: JSON.parse(row.exercises_json),
        socialPhotos: row.social_photos_json ? JSON.parse(row.social_photos_json) : [],
        smartwatch: row.smartwatch_json ? JSON.parse(row.smartwatch_json) : { calories: null, hr: null }
    }),

    // Kartka Zeszytu z danego dnia (trening z source = 'zeszyt') albo null.
    getNotebookTraining: async (date) => {
        await DatabaseManager.init();
        const response = await sendMessage('exec', {
            sql: `SELECT * FROM trainings WHERE date = ? AND source = 'zeszyt' ORDER BY id LIMIT 1`,
            bind: [date],
            rowMode: 'object'
        });
        return response.result.length ? DatabaseManager._mapTrainingRow(response.result[0]) : null;
    },

    // id === null → nowa kartka (zwraca nowe id); inaczej aktualizuje listę ćwiczeń kartki i zwraca id.
    saveNotebookTraining: async ({ id, date, exercises }) => {
        await DatabaseManager.init();
        if (id === null) {
            const response = await sendMessage('exec', {
                sql: `INSERT INTO trainings (date, duration_seconds, exercises_json, name, type, source) VALUES (?, 0, ?, 'Zeszyt', 'strength', 'zeszyt')`,
                bind: [date, JSON.stringify(exercises)],
                needLastInsertId: true
            });
            return response.lastInsertId;
        }
        await sendMessage('exec', {
            sql: `UPDATE trainings SET exercises_json = ? WHERE id = ?`,
            bind: [JSON.stringify(exercises), id]
        });
        return id;
    },

    // Asystent Mapowania: zmienia tylko nazwy ćwiczeń (mapa: Map stara → nowa) w świeżo odczytanych treningach i zwraca
    // liczbę zmienionych. Zapis przechodzi tylko, gdy ćwiczenia są nadal takie, jakie odczytano. Jeśli ktoś w tej
    // chwili dopisał serię, trening jest czytany jeszcze raz, więc nic nie ginie.
    renameExercises: async (mapa) => {
        await DatabaseManager.init();
        const zmienione = new Set();
        for (let proba = 0; proba < 5; proba++) {
            const { result } = await sendMessage('exec', { sql: `SELECT id, exercises_json FROM trainings`, rowMode: 'object' });
            let ponow = false;
            for (const { id, exercises_json: zapis } of result) {
                if (zmienione.has(id)) continue;
                const cwiczenia = JSON.parse(zapis);
                if (!Array.isArray(cwiczenia)) continue;
                const nowe = zmienNazwyCwiczen(cwiczenia, mapa);
                if (nowe === cwiczenia) continue;
                const zapisane = await sendMessage('exec', {
                    sql: `UPDATE trainings SET exercises_json = ? WHERE id = ? AND exercises_json = ? RETURNING id`,
                    bind: [JSON.stringify(nowe), id, zapis]
                });
                if (zapisane.result.length) zmienione.add(id);
                else ponow = true;
            }
            if (!ponow) return zmienione.size;
        }
        throw new Error('NAZWY_NIEZMIENIONE');
    },

    deleteTraining: async (id) => {
        await DatabaseManager.init();
        await sendMessage('exec', {
            sql: `DELETE FROM trainings WHERE id = ?`,
            bind: [id]
        });
    },

    migrateExercises: async () => {
        const migratedFlag = localStorage.getItem('uki_exercises_migrated');
        if (migratedFlag) return;

        const mapping = {
            "Klatka płaska": "Klatka - Wyciskanie sztangi - Ławka płaska",
            "Wyciskanie leżąc": "Klatka - Wyciskanie sztangi - Ławka płaska",
            "Wyciskanie hantli skos": "Klatka - Wyciskanie hantli - Skos dodatni",
            "Rozpiętki": "Klatka - Rozpiętki - Hantle (ławka płaska)",
            "Dipsy": "Klatka - Pompki na poręczach (Dipsy) - Wersja na klatkę",
            "Martwy ciąg": "Plecy - Martwy ciąg - Klasyczny",
            "Podciąganie": "Plecy - Podciąganie na drążku - Nachwyt szeroki",
            "Wiosłowanie sztangą": "Plecy - Wiosłowanie sztangą - Opad tułowia",
            "Ściąganie drążka": "Plecy - Ściąganie drążka wyciągu górnego - Szeroko",
            "Przysiad": "Nogi - Przysiad ze sztangą - Tył (Back Squat)",
            "Przysiady": "Nogi - Przysiad ze sztangą - Tył (Back Squat)",
            "Suwnica": "Nogi - Suwnica - Wypychanie (szerokie ustawienie stóp)",
            "Hip thrust": "Pośladki - Hip Thrust - Ze sztangą",
            "Wykroki": "Nogi - Wykroki - Z hantlami",
            "Wyciskanie żołnierskie": "Barki - Wyciskanie sztangi (Żołnierskie) - Stojąc",
            "Wznosy bokiem": "Barki - Wznosy hantli bokiem - Stojąc",
            "Face pulls": "Barki - Face Pulls - Wyciąg górny z liną",
            "Uginanie sztangi": "Biceps - Uginanie ramion - Sztanga prosta",
            "Uginanie hantli": "Biceps - Uginanie ramion - Hantle",
            "Francuz": "Triceps - Wyciskanie francuskie - Sztanga łamana (leżąc)",
            "Prostowanie na wyciągu": "Triceps - Prostowanie ramion na wyciągu - Uchwyt prosty"
        };

        try {
            const trainings = await DatabaseManager.getTrainings();
            let count = 0;
            for (let t of trainings) {
                let changed = false;
                if (t.exercises && t.exercises.length > 0) {
                    t.exercises.forEach(ex => {
                        if (ex.name) {
                            const trimmedName = ex.name.trim();
                            // Nazwa, która jest dziś nazwą główną katalogu (np. „Martwy ciąg”), zostaje bez zmian.
                            if (isCatalogExercise(trimmedName)) return;
                            const oldNameKey = Object.keys(mapping).find(key => key.toLowerCase() === trimmedName.toLowerCase());
                            if (oldNameKey) {
                                ex.name = mapping[oldNameKey];
                                changed = true;
                            }
                        }
                    });
                }
                if (changed) {
                    await DatabaseManager.updateTraining(t);
                    count++;
                }
            }
            console.log(`Migrated ${count} trainings to new exercise names.`);
            localStorage.setItem('uki_exercises_migrated', 'true');
        } catch (err) {
            console.error('Migration failed:', err);
        }
    },

    getMeasurements: async () => {
        await DatabaseManager.init();
        const response = await sendMessage('exec', {
            sql: `SELECT * FROM measurements ORDER BY date DESC, created_at DESC`,
            rowMode: 'object'
        });
        return response.result;
    },

    deleteMeasurement: async (id) => {
        await DatabaseManager.init();
        await sendMessage('exec', {
            sql: `DELETE FROM measurements WHERE id = ?`,
            bind: [id]
        });
    },

    addDietLog: async (data) => {
        await DatabaseManager.init();
        const response = await sendMessage('exec', {
            sql: `INSERT INTO diet_logs (date, meal_type, food_name, calories, protein, carbs, fat, thumbnail) 
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            bind: [
                data.date, 
                data.meal_type, 
                data.food_name, 
                data.calories || 0, 
                data.protein || 0, 
                data.carbs || 0, 
                data.fat || 0,
                data.thumbnail || null
            ],
            needLastInsertId: true
        });
        return { ...data, id: response.lastInsertId };
    },

    getDietLogs: async (date = null) => {
        await DatabaseManager.init();
        let query = `SELECT * FROM diet_logs ORDER BY date DESC, created_at DESC`;
        let bindParams = [];
        
        if (date) {
            query = `SELECT * FROM diet_logs WHERE date = ? ORDER BY created_at DESC`;
            bindParams = [date];
        }

        const response = await sendMessage('exec', {
            sql: query,
            bind: bindParams,
            rowMode: 'object'
        });
        return response.result;
    },

    deleteDietLog: async (id) => {
        await DatabaseManager.init();
        await sendMessage('exec', {
            sql: `DELETE FROM diet_logs WHERE id = ?`,
            bind: [id]
        });
    },

    getDietLogsHistory: async (days = 30) => {
        await DatabaseManager.init();
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - days);
        const cutoffStr = localDateStr(cutoffDate);

        const response = await sendMessage('exec', {
            sql: `SELECT date, SUM(calories) as total_calories FROM diet_logs WHERE date >= ? GROUP BY date ORDER BY date ASC`,
            bind: [cutoffStr],
            rowMode: 'object'
        });
        return response.result;
    },

    exportDatabase: async () => {
        await DatabaseManager.init();
        const measurements = await DatabaseManager.getMeasurements();
        const trainings = await DatabaseManager.getTrainings();
        
        let dietLogs = [];
        try {
            const resp = await sendMessage('exec', { sql: "SELECT * FROM diet_logs ORDER BY date DESC, created_at DESC", rowMode: 'object' });
            dietLogs = resp.result;
        } catch(e) {}
        
        let aiAnalyses = [];
        try {
            const resp = await sendMessage('exec', { sql: "SELECT * FROM ai_analyses ORDER BY created_at DESC, id DESC", rowMode: 'object' });
            aiAnalyses = resp.result;
        } catch(e) {}

        const settings = {
            nickname: localStorage.getItem("uki-nickname") || localStorage.getItem("userNick") || "",
            avatar: localStorage.getItem("uki-avatar") || "",
            templates: localStorage.getItem("uki_workout_templates") || "[]",
            trainingExperience: localStorage.getItem("trainingExperience") || "",
            dietGoal: localStorage.getItem("dietGoal") || "",
            gender: localStorage.getItem("uki-bodybuild-gender") || "",
            kcalGoal: localStorage.getItem(KCAL_GOAL_KEY) || "",
            birthYear: localStorage.getItem(BIRTH_YEAR_KEY) || "",
            dietWorkerUrl: localStorage.getItem("dietWorkerUrl") || "",
            schedules: localStorage.getItem("uki_workout_schedules") || "[]",
            // Wyjątki harmonogramu: pominięte, przełożone i przełożone na dzień (R17).
            scheduleExceptions: localStorage.getItem("uki_schedule_exceptions") || "[]",
            customWallpaper: localStorage.getItem("uki-custom-wallpaper") || ""
        };

        // Sejf Strefy trenera jedzie w kopii zaszyfrowany (null, gdy go nie ma).
        const trainerVault = await exportVaultRaw(execRows);
        // Pozostałe ustawienia (backupScope.js) i pliki zdjęć z bazy mediów (same identyfikatory media:// są w wierszach).
        const local = collectLocal(localStorage);
        let media = [];
        try {
            media = await MediaManager.exportAll();
        } catch (e) {
            // Lepsza kopia bez zdjęć niż żadna; reszta danych jedzie dalej.
            console.error('Kopia: nie udało się odczytać zdjęć', e);
        }
        const exportDate = new Date().toISOString();

        const json = JSON.stringify({
            app: "Uki's BodyBuild",
            exportDate,
            measurements: measurements || [],
            trainings: trainings || [],
            dietLogs: dietLogs || [],
            aiAnalyses: aiAnalyses || [],
            settings: settings,
            local,
            media,
            trainerVault,
            version: "2.1"
        }, null, 2);
        localStorage.setItem('ukis.bodybuild.trener.ostatnia-kopia', exportDate);
        return json;
    },

    // replaceTrainerVault: true zastępuje sejf z telefonu sejfem z kopii, false go zostawia.
    // Bez tej opcji, gdy kopia i telefon mają sejf, rzuca SEJF_ISTNIEJE, zanim cokolwiek zmieni.
    importDatabase: async (jsonString, { replaceTrainerVault } = {}) => {
        await DatabaseManager.init();
        try {
            const data = JSON.parse(jsonString);
            
            if (!data.measurements || !data.trainings) {
                throw new Error("Nieprawidłowy format pliku archiwum bazy.");
            }

            // Kopia bez sejfu (stara albo z telefonu bez Strefy) nie rusza tabel trenera.
            let vaultQueries = [];
            if (data.trainerVault != null) {
                const exists = await vaultExists(execRows);
                if (exists && typeof replaceTrainerVault !== 'boolean') throw new Error('SEJF_ISTNIEJE');
                if (!exists || replaceTrainerVault === true) vaultQueries = vaultImportQueries(data.trainerVault);
            }

            const queries = [];
            queries.push({ sql: `DELETE FROM measurements` });
            queries.push({ sql: `DELETE FROM trainings` });
            queries.push({ sql: `DELETE FROM diet_logs` });
            queries.push({ sql: `DELETE FROM ai_analyses` });

            (data.measurements || []).forEach(m => {
                // Kopia ze starszej wersji nie ma części pól (np. składu ciała): wchodzą jako NULL.
                const cols = ['id', 'created_at', ...MEASUREMENT_COLUMNS];
                queries.push({
                    sql: `INSERT INTO measurements (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
                    bind: cols.map(col => measurementValue(col, m[col]))
                });
            });

            (data.trainings || []).forEach(t => {
                let exJson = t.exercises ? (typeof t.exercises === 'string' ? t.exercises : JSON.stringify(t.exercises)) : (t.exercises_json || '[]');
                let spJson = t.socialPhotos ? JSON.stringify(t.socialPhotos) : (t.social_photos_json || null);
                let swJson = t.smartwatch ? JSON.stringify(t.smartwatch) : (t.smartwatch_json || null);
                
                queries.push({
                    sql: `INSERT INTO trainings (id, date, duration_seconds, exercises_json, name, type, social_photos_json, smartwatch_json, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    bind: [
                        t.id, 
                        t.date, 
                        t.duration_seconds || 0, 
                        exJson, 
                        t.name,
                        t.type || 'strength',
                        spJson,
                        swJson,
                        t.source ?? null
                    ].map(v => v === undefined ? null : v)
                });
            });
            
            if (data.dietLogs && Array.isArray(data.dietLogs)) {
                data.dietLogs.forEach(d => {
                    queries.push({
                        sql: `INSERT INTO diet_logs (id, date, meal_type, food_name, calories, protein, carbs, fat, thumbnail, created_at) 
                              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        bind: [
                            d.id, 
                            d.date, 
                            d.meal_type || 'Inne', 
                            d.food_name || '', 
                            d.calories || 0, 
                            d.protein || 0, 
                            d.carbs || 0, 
                            d.fat || 0, 
                            d.thumbnail,
                            d.created_at || new Date().toISOString()
                        ].map(v => v === undefined ? null : v)
                    });
                });
            }
            
            if (data.aiAnalyses && Array.isArray(data.aiAnalyses)) {
                data.aiAnalyses.forEach(a => {
                    queries.push({
                        sql: `INSERT INTO ai_analyses (id, date, type, content, created_at) VALUES (?, ?, ?, ?, ?)`,
                        bind: [a.id, a.date, a.type, a.content, a.created_at || new Date().toISOString()].map(v => v === undefined ? null : v)
                    });
                });
            }

            queries.push(...vaultQueries);
            
            // Execute all as a transaction in the worker!
            await sendMessage('exec_multiple', { queries });
            
            if (data.settings) {
                if (data.settings.nickname) {
                    localStorage.setItem("uki-nickname", data.settings.nickname);
                    localStorage.setItem("userNick", data.settings.nickname);
                }
                if (data.settings.avatar) localStorage.setItem("uki-avatar", data.settings.avatar);
                if (data.settings.templates) localStorage.setItem("uki_workout_templates", typeof data.settings.templates === 'string' ? data.settings.templates : JSON.stringify(data.settings.templates));
                if (data.settings.trainingExperience) localStorage.setItem("trainingExperience", data.settings.trainingExperience);
                if (data.settings.dietGoal) localStorage.setItem("dietGoal", data.settings.dietGoal);
                if (data.settings.gender === "male" || data.settings.gender === "female") localStorage.setItem("uki-bodybuild-gender", data.settings.gender);
                // Cel kaloryczny z kopii przechodzi przez strażnika wiarygodności (błędny nie trafia do pamięci).
                if (data.settings.kcalGoal) {
                    const incident = importKcalGoal(data.settings.kcalGoal);
                    if (incident) reportKcalIncident(incident);
                }
                if (data.settings.birthYear) saveBirthYear(data.settings.birthYear); // błędny rok jest pomijany
                if (data.settings.dietWorkerUrl) localStorage.setItem("dietWorkerUrl", data.settings.dietWorkerUrl);
                if (data.settings.schedules) localStorage.setItem("uki_workout_schedules", typeof data.settings.schedules === 'string' ? data.settings.schedules : JSON.stringify(data.settings.schedules));
                // Stara kopia bez tego pola nie rusza wyjątków z telefonu.
                if (data.settings.scheduleExceptions) localStorage.setItem("uki_schedule_exceptions", typeof data.settings.scheduleExceptions === 'string' ? data.settings.scheduleExceptions : JSON.stringify(data.settings.scheduleExceptions));
                if (data.settings.customWallpaper) localStorage.setItem("uki-custom-wallpaper", data.settings.customWallpaper);
            }
            // Kopie od v2026.12.4.02: reszta ustawień i pliki zdjęć. Starsza kopia bez tych pól niczego tu nie rusza.
            if (data.local) restoreLocal(localStorage, data.local);
            if (Array.isArray(data.media)) await MediaManager.importAll(data.media);

            return true;
        } catch (e) {
            // SEJF_ISTNIEJE to pytanie do użytkownika, nie błąd.
            if (e?.message !== 'SEJF_ISTNIEJE') console.error("Błąd podczas importu bazy:", e);
            throw e;
        }
    },

    importRawDatabase: async (arrayBuffer) => {
        await DatabaseManager.init();
        await sendMessage('import_raw', { buffer: arrayBuffer });
    },

    getDietLogsByDateRange: async (startDate, endDate) => {
        await DatabaseManager.init();
        let query = `SELECT * FROM diet_logs WHERE date >= ? AND date <= ? ORDER BY date DESC, created_at DESC`;
        const response = await sendMessage('exec', {
            sql: query,
            bind: [startDate, endDate],
            rowMode: 'object'
        });
        return response.result;
    },

    saveAiAnalysis: async (type, content) => {
        await DatabaseManager.init();
        const dateStr = localDateStr();
        await sendMessage('exec', {
            sql: `INSERT INTO ai_analyses (date, type, content) VALUES (?, ?, ?)`,
            bind: [dateStr, type, content]
        });
        const timestamp = new Date().getTime();
        localStorage.setItem('uki_last_ai_analysis', timestamp.toString());
    },

    getAiAnalyses: async () => {
        await DatabaseManager.init();
        const response = await sendMessage('exec', {
            sql: `SELECT * FROM ai_analyses ORDER BY created_at DESC, id DESC`,
            rowMode: 'object'
        });
        return response.result;
    },

    deleteAiAnalysis: async (id) => {
        await DatabaseManager.init();
        await sendMessage('exec', {
            sql: `DELETE FROM ai_analyses WHERE id = ?`,
            bind: [id]
        });
    }
};

window.DatabaseManager = DatabaseManager;
// Patch to ensure diet_logs works properly
window.debugDietLogs = async () => {
    const logs = await DatabaseManager.getDietLogs(localDateStr());
    console.log("Current diet logs:", logs);
};
