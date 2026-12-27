// wyglad: zar
import { DatabaseManager } from '../db/DatabaseManager.js';
import { MediaManager } from '../db/MediaManager.js';
import { MeasurementsComponent } from '../../components/MeasurementsComponent.js';
import { normalizeHeightCm } from '../diet/kcalGoal.js';
import { currentSex, saveSex } from '../body/sexConfirm.js';
import { navyBodyFat, normalizeBfPercent, normalizeCircumferenceCm, checkCircumference } from '../body/bodyMetrics.js';
import { ikona } from '../wyglad/ikony.js';
import { localDateStr } from '../notebook/notebookModel.js'; // „dziś” = data lokalna telefonu, nie UTC

// Encje HTML dla danych w innerHTML (daty i liczby z bazy, także z importu kopii).
const esc = (s) => String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
// Argument funkcji w atrybucie onclick="…": literał JS, a potem encje HTML (wzór z TrainingUI.js).
const jsArg = (v) => esc(JSON.stringify(v ?? null));

// Napis na przycisku zapisu: „Zapisz pomiary” albo „Aktualizuj” przy edycji.
const napisZapisu = (tekst) => `${ikona('check', 18)} ${tekst}`;

export const MeasurementsUI = {
    init: () => {
        const container = document.getElementById('measurements-dashboard');
        if (container) {
            container.innerHTML = MeasurementsComponent.render();
        }

        const form = document.getElementById('measurementsForm');
        if (form) {
            form.addEventListener('submit', MeasurementsUI.handleSave);
        }

        // Poprawianie błędnego obwodu: jego komunikat i aria-invalid znikają od razu przy edycji pola.
        for (const [key, id] of Object.entries(MeasurementsUI.CIRC_FIELDS)) {
            document.getElementById(id)?.addEventListener('input', () => MeasurementsUI.clearCircError(key));
        }

        const photoInput = document.getElementById('measurePhoto');
        if (photoInput) {
            photoInput.addEventListener('change', MeasurementsUI.handlePhotoPreview);
        }

        const dateInput = document.getElementById('measureDate');
        if (dateInput && !dateInput.value) {
            const today = localDateStr();
            dateInput.value = today;
        }

        // Płeć: pole bez wartości domyślnej („Wybierz płeć”); zapisujemy tylko świadomy wybór.
        const genderTabs = document.getElementById('measureGender');
        if (genderTabs) {
            MeasurementsUI.restoreGender();
            genderTabs.addEventListener('click', (e) => {
                const tab = e.target.closest('[data-plec]');
                if (!tab) return;
                MeasurementsUI.setGender(tab.dataset.plec);
                saveSex(tab.dataset.plec);
            });
        }

        // Render history on load
        MeasurementsUI.renderHistory();
        
        // Listen to tab switch to re-render if needed
        document.addEventListener('tabChanged', (e) => {
            if(e.detail && e.detail.tab === 'measurements-dashboard') {
                MeasurementsUI.renderHistory();
            }
        });
    },

    // Pole „Płeć” pokazuje zapisaną płeć albo „Wybierz płeć”, gdy jej nie ma (także po wyczyszczeniu formularza).
    restoreGender: () => MeasurementsUI.setGender(currentSex() || ''),

    // Zakładki M/K trzymają wartość w data-value ('male' | 'female' | ''), tę samą co dawne pole wyboru.
    setGender: (value) => {
        const tabs = document.getElementById('measureGender');
        if (!tabs) return;
        tabs.dataset.value = value;
        tabs.querySelectorAll('[data-plec]').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.plec === value)));
    },

    getGender: () => {
        const tabs = document.getElementById('measureGender');
        return tabs ? tabs.dataset.value || '' : '';
    },

    handlePhotoPreview: async (e) => {
        const file = e.target.files[0];
        const preview = document.getElementById('measurePhotoPreview');
        if (file) {
            try {
                const id = await MediaManager.saveMedia(file);
                const url = await MediaManager.getMediaUrl(id);
                preview.src = url;
                preview.hidden = false;
                preview.dataset.mediaId = id;
            } catch (err) {
                alert('Błąd odczytu zdjęcia');
            }
        } else {
            preview.hidden = true;
            preview.dataset.mediaId = '';
        }
    },

    // Talia, biodra i szyja do wzoru US Navy: mm przeliczamy na cm, wartość spoza zakresu blokuje zapis
    // z komunikatem przy polach (aria-invalid). Zwraca { talia, biodra, szyja } w cm albo null przy błędzie.
    CIRC_FIELDS: { waist: 'measureWaist', hips: 'measureHips', neck: 'measureNeck' },
    circErrors: {},

    renderCircErrors: () => {
        const bledy = Object.values(MeasurementsUI.circErrors);
        const box = document.getElementById('measureCircError');
        if (box) {
            box.textContent = bledy.join(' ');
            box.hidden = !bledy.length;
        }
    },

    clearCircError: (key) => {
        if (!(key in MeasurementsUI.circErrors)) return;
        delete MeasurementsUI.circErrors[key];
        document.getElementById(MeasurementsUI.CIRC_FIELDS[key])?.removeAttribute('aria-invalid');
        MeasurementsUI.renderCircErrors();
    },

    checkCircumferences: () => {
        const out = {};
        const bledy = {};
        let pierwsze = null;
        for (const [key, id] of Object.entries(MeasurementsUI.CIRC_FIELDS)) {
            const input = document.getElementById(id);
            const { value, error } = checkCircumference(key, input ? input.value : '');
            out[key] = value;
            if (!input) continue;
            if (error) {
                bledy[key] = error;
                input.setAttribute('aria-invalid', 'true');
                if (!pierwsze) pierwsze = input;
            } else {
                input.removeAttribute('aria-invalid');
            }
        }
        MeasurementsUI.circErrors = bledy;
        MeasurementsUI.renderCircErrors();
        if (pierwsze) pierwsze.focus();
        return pierwsze ? null : out;
    },

    handleSave: async (e) => {
        e.preventDefault();
        
        const preview = document.getElementById('measurePhotoPreview');
        const obwody = MeasurementsUI.checkCircumferences();
        if (!obwody) return;
        
        const data = {
            date: document.getElementById('measureDate').value,
            weight: parseFloat(document.getElementById('measureWeight').value),
            // Wzrost w metrach (1.75) lub milimetrach (1750) zapisujemy w cm.
            height: normalizeHeightCm(parseFloat(document.getElementById('measureHeight').value)),
            chest: parseFloat(document.getElementById('measureChest').value) || null,
            // Talia, biodra i szyja: sprawdzone wyżej, mm przeliczone na cm.
            waist: obwody.waist,
            hips: obwody.hips,
            thigh: parseFloat(document.getElementById('measureThigh').value) || null,
            biceps: parseFloat(document.getElementById('measureBiceps').value) || null,
            neck: obwody.neck,
            bf_measured: normalizeBfPercent(document.getElementById('measureBfMeasured').value),
            photo: preview && preview.dataset.mediaId ? preview.dataset.mediaId : null
        };

        saveSex(MeasurementsUI.getGender()); // pusty wybór niczego nie nadpisuje

        try {
            if (window.currentEditMeasurementId) {
                const q = `UPDATE measurements SET date=?, weight=?, height=?, chest=?, waist=?, hips=?, thigh=?, biceps=?, neck=?, bf_measured=?, photo=? WHERE id=?`;
                await DatabaseManager.sendMessage('exec', {
                    sql: q,
                    bind: [data.date, data.weight, data.height, data.chest, data.waist, data.hips, data.thigh, data.biceps, data.neck, data.bf_measured, data.photo, window.currentEditMeasurementId]
                });
                alert("Pomiary zaktualizowane pomyślnie!");
                window.currentEditMeasurementId = null;
                const submitBtn = e.target.querySelector('button[type="submit"]');
                if(submitBtn) submitBtn.innerHTML = napisZapisu('Zapisz pomiary');
            } else {
                await DatabaseManager.addMeasurement(data);
                alert("Pomiary zapisane pomyślnie!");
            }
            e.target.reset();
            MeasurementsUI.restoreGender();
            
            // Set date back to today after reset
            document.getElementById('measureDate').value = localDateStr();
            
            // Reset photo
            if(preview) {
                preview.hidden = true;
                preview.dataset.mediaId = '';
            }
            
            // Re-render
            MeasurementsUI.renderHistory();
        } catch (err) {
            console.error("Error saving measurement:", err);
            alert("Wystąpił błąd podczas zapisu.");
        }
    },

    renderHistory: async () => {
        const container = document.getElementById('measurements-list');
        if (!container) return;

        try {
            const records = await DatabaseManager.getMeasurements();

            if (records.length === 0) {
                container.innerHTML = '<p class="z-mut z-pomiary-pusto">Brak dodanych pomiarów.</p>';
                return;
            }

            const sex = currentSex();
            container.innerHTML = records.map((rec) => MeasurementsUI.rowHtml(rec, sex)).join('');

            records.forEach((rec) => {
                if (!rec.photo) return;
                MediaManager.getMediaUrl(rec.photo).then((url) => {
                    const box = document.getElementById(`measure-photo-${rec.id}`);
                    if (!url || !box) return;
                    const img = document.createElement('img');
                    img.src = url;
                    img.alt = 'Zdjęcie sylwetki';
                    box.hidden = false;
                    box.replaceChildren(img);
                });
            });
        } catch (err) {
            console.error("Error loading history:", err);
            container.innerHTML = '<p class="z-pomiary-blad" role="alert">Błąd ładowania historii.</p>';
        }
    },

    // Wiersz historii: miniatura 56 × 70, „data · waga”, skrót obwodów i BF% (US Navy, gdy starcza danych).
    rowHtml: (rec, sex) => {
        const id = jsArg(String(rec.id));
        const wzrost = normalizeHeightCm(rec.height) ?? rec.height;
        // Dawne wpisy z obwodami w mm pokazujemy w cm; wartość spoza zakresu zostaje, ale nie liczy BF%.
        const cm = (k) => normalizeCircumferenceCm(k, rec[k]);
        const bf = normalizeBfPercent(rec.bf_measured) ?? navyBodyFat({ sex, height: normalizeHeightCm(rec.height), waist: cm('waist'), neck: cm('neck'), hips: cm('hips') });
        const obwody = [['Wzrost', wzrost], ['Klatka', rec.chest], ['Talia', cm('waist') ?? rec.waist], ['Biodra', cm('hips') ?? rec.hips],
            ['Udo', rec.thigh], ['Biceps', rec.biceps], ['Szyja', cm('neck') ?? rec.neck]]
            .filter(([, v]) => v)
            .map(([n, v]) => `<span class="z-pomiar-obw"><span class="z-mut">${n}</span> ${esc(v)}</span>`)
            .join('');
        const przycisk = (akcja, nazwa, ikonaNazwa, klasa = '') =>
            `<button type="button" class="z-ic z-card ${klasa}" aria-label="${nazwa}" onclick="window.${akcja}(${id})">${ikona(ikonaNazwa, 18)}</button>`;
        return `
            <article class="z-card z-pomiar">
                <div id="measure-photo-${esc(rec.id)}" class="z-pomiar-foto" hidden></div>
                <div class="z-pomiar-tresc">
                    <div class="z-pomiar-gora">
                        <strong class="z-pomiar-tyt">${esc(rec.date)} · ${esc(rec.weight)} kg</strong>
                        ${bf !== null ? `<span class="z-pomiar-bf">BF ${bf.toFixed(1)}%</span>` : ''}
                    </div>
                    <div class="z-pomiar-obwody">${obwody}</div>
                </div>
                <div class="z-pomiar-akcje">
                    ${przycisk('editMeasurement', 'Edytuj pomiar', 'pencil')}
                    ${przycisk('cloneMeasurement', 'Klonuj pomiar', 'copy')}
                    ${przycisk('deleteMeasurement', 'Usuń pomiar', 'trash', 'z-danger')}
                </div>
            </article>`;
    }
};

// Global handlers
window.deleteMeasurement = async (rawId) => {
    const id = Number(rawId); // id z onclick przychodzi jako tekst
    if (confirm("Czy na pewno chcesz usunąć ten pomiar?")) {
        const { DatabaseManager } = await import('../db/DatabaseManager.js');
        await DatabaseManager.deleteMeasurement(id);
        const { MeasurementsUI } = await import('./MeasurementsUI.js');
        MeasurementsUI.renderHistory();
    }
};

window.populateMeasurementForm = async (rawId, isEdit) => {
    const id = Number(rawId); // id z onclick przychodzi jako tekst
    const { DatabaseManager } = await import('../db/DatabaseManager.js');
    const { MediaManager } = await import('../db/MediaManager.js');
    const records = await DatabaseManager.getMeasurements();
    const rec = records.find(r => r.id === id);
    if (!rec) return;

    if (isEdit) {
        window.currentEditMeasurementId = id;
        document.getElementById('measureDate').value = rec.date;
        const submitBtn = document.querySelector('#measurementsForm button[type="submit"]');
        if (submitBtn) submitBtn.innerHTML = napisZapisu('Aktualizuj');
    } else {
        window.currentEditMeasurementId = null;
        document.getElementById('measureDate').value = localDateStr();
        const submitBtn = document.querySelector('#measurementsForm button[type="submit"]');
        if (submitBtn) submitBtn.innerHTML = napisZapisu('Zapisz pomiary');
    }

    // Każde pole ustawiamy zawsze, także na puste: inaczej obwody z poprzednio otwartego wpisu
    // zostają w formularzu i zapisują się w tym (UBB-98).
    const ustaw = (pole, wartosc) => { document.getElementById(pole).value = wartosc || ''; };
    ustaw('measureWeight', rec.weight);
    // Dawne wpisy w mm lub m pokazujemy w cm, żeby dało się je poprawić (pole przyjmuje 100–250).
    ustaw('measureHeight', normalizeHeightCm(rec.height) ?? rec.height);
    ustaw('measureChest', rec.chest);
    // Obwody w mm z dawnych wpisów pokazujemy w cm, jak wzrost.
    ustaw('measureWaist', normalizeCircumferenceCm('waist', rec.waist) ?? rec.waist);
    ustaw('measureHips', normalizeCircumferenceCm('hips', rec.hips) ?? rec.hips);
    ustaw('measureThigh', rec.thigh);
    ustaw('measureBiceps', rec.biceps);
    ustaw('measureNeck', normalizeCircumferenceCm('neck', rec.neck) ?? rec.neck);
    ustaw('measureBfMeasured', rec.bf_measured);
    // Komunikaty o błędnych obwodach dotyczyły poprzedniej zawartości pól.
    for (const key of Object.keys(MeasurementsUI.circErrors)) MeasurementsUI.clearCircError(key);

    const preview = document.getElementById('measurePhotoPreview');
    if (preview) {
        // Zdjęcie przypisujemy od razu, a podgląd pokazujemy po wczytaniu. Gdy pliku nie da się
        // wczytać, zapis nie odpina zdjęcia od wpisu.
        preview.hidden = true;
        preview.dataset.mediaId = rec.photo || '';
        const url = rec.photo ? await MediaManager.getMediaUrl(rec.photo) : null;
        // W czasie wczytywania można było otworzyć inny wpis albo wybrać nowe zdjęcie.
        if (url && preview.dataset.mediaId === rec.photo) {
            preview.src = url;
            preview.hidden = false;
        }
    }

    // Scroll to top
    document.getElementById('measurements-dashboard').scrollIntoView({ behavior: 'smooth' });
};

window.editMeasurement = (id) => {
    window.populateMeasurementForm(id, true);
};

window.cloneMeasurement = (id) => {
    window.populateMeasurementForm(id, false);
};
