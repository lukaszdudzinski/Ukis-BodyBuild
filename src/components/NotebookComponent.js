// wyglad: zar
// Zeszyt: szablony HTML (bez logiki i zdarzeń — te są w modules/notebook/NotebookUI.js).
// Wygląd kartki: styles/zar/ekrany/zeszyt.css (tokeny motywu); tu tylko znaczniki i klasy.
import { ikona } from '../modules/wyglad/ikony.js';
import { BEZ_CZASU, formatCzas, polaCzasu, zlePolaCzasu } from '../modules/cardio/cardio.js';
import { isDropRow } from '../modules/notebook/notebookModel.js';

export const escapeHtml = (text) => String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// Ikony Lucide ze wspólnego zestawu nowego wyglądu (kreska 1,8, aria-hidden).
export const NotebookIcons = {
    prev: ikona('chevron-left', 22),
    next: ikona('chevron-right', 22),
    check: ikona('check', 14),
    trash: ikona('trash', 18),
    plus: ikona('plus', 16),
    settings: ikona('settings', 22),
    close: ikona('x', 22),
    chevronDown: ikona('chevron-down', 20),
    link: ikona('link', 14),
    linkMenu: ikona('link', 18),
    plusMenu: ikona('plus', 18),
    trashMenu: ikona('trash', 18),
    play: ikona('play', 16),
    stop: ikona('stop', 16),
};
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const badge = (k) => `<span class="nb-ab${k === 0 ? '' : ' nb-ab-o'}" data-testid="nb-letter" aria-hidden="true">${LETTERS[k] || k + 1}</span>`;

// Ciężar po polsku: przecinek dziesiętny (parsowanie przyjmuje i przecinek, i kropkę).
const weightText = (w) => (w === null || w === undefined ? '' : String(w).replace('.', ','));

// Kosz serii: pierwsze stuknięcie go uzbraja (czerwony, wypełniony kosz w tym samym miejscu i rozmiarze), drugie usuwa.
// round: kosz całej rundy superserii (usuwa serię o tym numerze u wszystkich ćwiczeń bloku).
const setBin = (armed, round = false) => {
    const id = round ? 'nb-delete-round' : 'nb-delete-set';
    return armed
        ? `<button type="button" class="nb-del nb-armed" data-testid="${id}" aria-label="Na pewno usunąć? Stuknij ponownie">${NotebookIcons.trash}</button>`
        : `<button type="button" class="nb-del" data-testid="${id}" aria-label="${round ? 'Usuń rundę' : 'Usuń serię'}">${NotebookIcons.trash}</button>`;
};

// Kosz ćwiczenia w nagłówku superserii (usuwa tylko to ćwiczenie z bloku): uzbrajany jak kosz serii.
const memberBin = (id, armed) => armed
    ? `<button type="button" class="nb-del nb-armed" data-testid="nb-delete-member" data-exercise-id="${escapeHtml(id)}" aria-label="Na pewno usunąć ćwiczenie z superserii? Stuknij ponownie">${NotebookIcons.trash}</button>`
    : `<button type="button" class="nb-del" data-testid="nb-delete-member" data-exercise-id="${escapeHtml(id)}" aria-label="Usuń ćwiczenie z superserii">${NotebookIcons.trash}</button>`;

// ss (tylko w superserii): { letter, first, last } — wiersz rundy: numer rundy tylko w pierwszym wierszu, kosz rundy w ostatnim.
// Karta „Ostatnio”: domyślnie zwinięta do jednej linii (przycisk-przełącznik: napis + strzałka) z „Wpisz wszystkie” po prawej
// (gdy wszystkie serie są już wpisane z karty: „✓ wpisane”). Po rozwinięciu pod linią siatka kafelków-włączników.
const lastCard = (id, last) => {
    const eid = escapeHtml(id);
    const count = `${last.chips.length} ${last.chips.length === 1 ? 'seria' : last.chips.length < 5 ? 'serie' : 'serii'}`;
    const action = last.allOn
        ? '<span class="nb-last-ok" data-testid="nb-last-done">✓ wpisane</span>'
        : `<button type="button" class="nb-fill-btn z-ghost" data-testid="nb-fill-all" data-exercise-id="${eid}" aria-label="Wpisz wszystkie serie z ${escapeHtml(last.short)}">Wpisz<span class="nb-fill-more"> wszystkie</span></button>`;
    const toggle = `<button type="button" class="nb-last-fold" data-testid="nb-last-toggle" data-exercise-id="${eid}" aria-expanded="${last.open ? 'true' : 'false'}" aria-label="${last.open ? 'Ukryj' : 'Pokaż'} serie z ${escapeHtml(last.short)}"><span class="nb-last-title" data-testid="nb-last">Ostatnio · <b>${escapeHtml(last.dayLabel).replace(' ', '&nbsp;')}</b>&nbsp;·&nbsp;${count.replace(' ', '&nbsp;')}</span><span class="nb-last-arrow" aria-hidden="true">${NotebookIcons.chevronDown}</span></button>`;
    const chips = last.open ? `<div class="nb-chips">${last.chips.map((c, i) => `<button type="button" class="nb-chip${c.on ? ' nb-chip-on' : ''}" data-testid="nb-last-chip" data-exercise-id="${eid}" data-last-index="${i}" aria-pressed="${c.on ? 'true' : 'false'}" aria-label="${escapeHtml(c.label)}"><i>${i + 1}. seria${c.on ? ' ✓' : ''}</i><b>${escapeHtml(c.text)}</b></button>`).join('')}</div>` : '';
    return `<div class="nb-row nb-last-row"><span class="nb-margin"></span><div class="nb-body"><div class="nb-last-card${last.open ? ' nb-last-open' : ''}" data-testid="nb-last-card">
        <div class="nb-last-head">${toggle}${action}</div>
        ${chips}
    </div></div></div>`;
};

// Plan ćwiczenia pod nazwą (trening z planu klienta w Zeszycie).
const planRow = (plan, ss = false) => `
    <div class="nb-row nb-plan${ss ? ' nb-plan-ss' : ''}"><span class="nb-margin"></span><div class="nb-body"><div class="nb-plan-txt" data-testid="nb-plan"><span>Plan: ${escapeHtml(plan.tekst)}</span>${plan.uwaga ? `<span class="nb-plan-uwaga">${escapeHtml(plan.uwaga)}</span>` : ''}</div></div></div>`;

// Podpowiedź serii: wartości z planu przed wartościami z ostatniego treningu.
const mergeHint = (plan, last) => (plan || last ? { reps: plan?.reps || last?.reps || '', weight: plan?.weight || last?.weight || '' } : null);

// Numer serii w marginesie; spadek (dropset) nie ma numeru, jak na ekranie sesji.
const setNo = (ex, i) => (ex.sets[i]?.type === 'dropset' ? 'drop' : ex.sets.slice(0, i + 1).filter((s) => s.type !== 'dropset').length);

// ss.no: numer rundy albo „drop” (wiersz samych spadków).
const setRow = (ex, set, i, armed, ss = null, hint = null) => `
    <div class="nb-row nb-set${ss ? ' nb-round-row' : ''}" data-testid="nb-set" data-exercise-id="${escapeHtml(ex.id)}" data-set-index="${i}">
        ${ss && !ss.first ? '<span class="nb-margin"></span>' : `<span class="nb-margin${(ss ? ss.no : setNo(ex, i)) === 'drop' ? ' nb-margin-drop' : ''}" data-testid="nb-set-no">${ss ? ss.no : setNo(ex, i)}</span>`}
        <div class="nb-body">
            ${ss ? badge(ss.letter) : ''}
            <input class="nb-num z-in" data-testid="nb-reps" data-field="reps" type="text" inputmode="numeric" autocomplete="off" aria-label="Powtórzenia" value="${escapeHtml(set.reps ?? '')}"${hint && hint.reps ? ` placeholder="${escapeHtml(hint.reps)}"` : ''}>
            <span class="nb-x">×</span>
            <input class="nb-num z-in" data-testid="nb-weight" data-field="weight" type="text" inputmode="decimal" autocomplete="off" aria-label="Ciężar w kg" value="${escapeHtml(weightText(set.weight))}"${hint && hint.weight ? ` placeholder="${escapeHtml(hint.weight)}"` : ''}>
            <span class="nb-unit">kg</span>
            ${!ss ? setBin(armed) : ss.last ? setBin(armed, true) : ''}
        </div>
    </div>`;

// Cardio: przycisk stopera; przy wpisanym czasie „Dalej” (stoper dolicza do niego).
const startButton = (ex) => `<button type="button" class="nb-cardio-btn z-ghost" data-testid="nb-cardio-start" data-exercise-id="${escapeHtml(ex.id)}" aria-label="${ex.sec ? 'Dalej: włącz stoper i dolicz czas do' : 'Stoper: włącz dla'} ${escapeHtml(ex.name)}">${NotebookIcons.play}${ex.sec ? 'Dalej' : 'Stoper'}</button>`;

// Wiersz cardio: jeden czas (minuty i sekundy) i stoper, a gdy stoper działa: czas na żywo i „Stop”.
// miejsce: gdzie działa stoper (cardio/stoper.js sam odświeża [data-stoper]); bez miejsca nie ma przycisku stopera.
// hint: szara podpowiedź w pustych polach, czas z ostatniego treningu (bez niego „0” i „00”).
// zle: { min, sek } — teksty pól ze złą wartością, jeszcze niepoprawione (zamiast czasu z `ex.sec`).
const cardioRow = (ex, { miejsce = null, liveSec = 0, hint = BEZ_CZASU, zle = null } = {}) => {
    const eid = escapeHtml(ex.id);
    const name = escapeHtml(ex.name);
    const fields = zle || polaCzasu(ex.sec);
    const invalid = zlePolaCzasu(fields.min, fields.sek);
    const field = (testid, pole, maxlength, label) => `<input class="nb-czas z-in${invalid[pole] ? ' nb-invalid' : ''}" data-testid="${testid}" type="text" inputmode="numeric" maxlength="${maxlength}" autocomplete="off" aria-label="${label}, czas ćwiczenia ${name}" value="${escapeHtml(fields[pole])}" placeholder="${hint[pole]}">`;
    const body = ex.biegnie
        ? `<span class="nb-cardio-live"><span class="nb-cardio-dot" aria-hidden="true"></span><span data-testid="nb-cardio-czas" data-stoper="${escapeHtml(miejsce)}:${eid}">${formatCzas(liveSec)}</span></span>
            <button type="button" class="nb-cardio-btn z-btn" data-testid="nb-cardio-stop" data-exercise-id="${eid}" aria-label="Stop: zatrzymaj stoper i wpisz czas ${name}">${NotebookIcons.stop}Stop</button>`
        : `<span class="nb-cardio-pola">${field('nb-cardio-min', 'min', 3, 'Minuty')}<span class="nb-unit">min</span>${field('nb-cardio-sek', 'sek', 2, 'Sekundy')}<span class="nb-unit">s</span></span>
            ${miejsce ? startButton(ex) : ''}`;
    return `<div class="nb-row nb-set nb-cardio" data-testid="nb-cardio" data-exercise-id="${eid}"><span class="nb-margin"></span><div class="nb-body">
            ${body}
        </div></div>`;
};

// Margines wiersza nazwy ćwiczenia (akcent motywu): „seria” nad numerami serii, przy cardio „czas”.
const headMargin = (ex) => `<span class="nb-margin nb-margin-head"><span class="nb-series-label" data-testid="nb-series-label">${ex.type === 'cardio' ? 'czas' : 'seria'}</span></span>`;

// Margines nazwy ćwiczenia w superserii: „SS” (zamiast „seria”) w pierwszym wierszu bloku.
const ssMargin = (first) => first
    ? '<span class="nb-margin nb-margin-head"><span class="nb-series-label" data-testid="nb-series-label">SS</span></span>'
    : '<span class="nb-margin"></span>';

// Pole nazwy (nowe ćwiczenie albo zmiana nazwy) z miejscem na podpowiedzi.
// member: { letter, first } dla ćwiczenia w superserii (margines „SS” w pierwszym, litera przed polem).
// ex: ćwiczenie, którego nazwę zmieniamy (null: nowe).
const nameEditor = (value, ex, confirmDelete, member = null) => `
    <div class="nb-row nb-name-row">
        ${member ? ssMargin(member.first) : ex ? headMargin(ex) : '<span class="nb-margin"></span>'}
        <div class="nb-body">
            ${member ? badge(member.letter) : ''}
            <input class="nb-name z-in" data-testid="nb-name-input" type="text" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" placeholder="${member ? `Ćwiczenie ${LETTERS[member.letter] || ''}` : 'Nazwa ćwiczenia'}" aria-label="Nazwa ćwiczenia" value="${escapeHtml(value)}">
            ${ex ? `<button type="button" class="nb-del-ex z-ghost z-danger" data-testid="nb-delete-exercise" data-exercise-id="${escapeHtml(ex.id)}">${confirmDelete ? 'Na pewno usunąć?' : `${NotebookIcons.trash}<span>Usuń</span>`}</button>` : ''}
            <div class="nb-suggestions"></div>
        </div>
    </div>`;

export const NotebookComponent = {
    setBin,
    memberBin,
    cardioRow,
    startButton,
    // nazwa: tytuł „Zeszyt · <nazwa>” nad datą (Zeszyt klienta), z miejscem na dodatek (np. zegar sesji).
    // idp: przedrostek id arkusza ustawień (dwie kartki naraz w DOM nie mają tych samych id).
    render: ({ nazwa = null, idp = 'nb' } = {}) => `
        <section class="nb">
            ${nazwa ? `<div class="nb-title-row"><h2 class="nb-title z-hd" data-testid="nb-title">Zeszyt · ${escapeHtml(nazwa)}</h2><span class="nb-title-extra"></span></div>` : ''}
            <div class="nb-head">
                <button type="button" class="nb-arrow z-ic z-card" data-testid="nb-prev" aria-label="Poprzedni dzień">${NotebookIcons.prev}</button>
                <div class="nb-day">
                    <span class="nb-day-label z-hd" data-testid="nb-day-label"></span>
                    <input type="date" data-testid="nb-date" aria-label="Wybierz dzień">
                </div>
                <button type="button" class="nb-arrow z-ic z-card" data-testid="nb-next" aria-label="Następny dzień">${NotebookIcons.next}</button>
            </div>
            <div class="nb-status" data-testid="nb-status" role="status" aria-live="polite"></div>
            <div class="nb-sheet" data-font="normal">
                <button type="button" class="nb-gear z-ic" data-testid="nb-settings" aria-label="Ustawienia Zeszytu" aria-haspopup="dialog" aria-expanded="false" aria-controls="${idp}-settings-panel">${NotebookIcons.settings}</button>
                <!-- Zasłona z arkuszem ustawień: kartka (notebook/kartka.js) przenosi ją do <body>. -->
                <div class="z-sheet-scrim nb-settings-scrim" data-testid="nb-settings-scrim" hidden>
                    <div class="z-sheet nb-panel" id="${idp}-settings-panel" data-testid="nb-settings-panel" role="dialog" aria-modal="true" aria-labelledby="${idp}-settings-title">
                        <div class="z-sheet-grip" aria-hidden="true"></div>
                        <div class="z-sheet-head">
                            <h2 class="z-hd" id="${idp}-settings-title">Ustawienia Zeszytu</h2>
                            <button type="button" class="z-ic" data-testid="nb-settings-close" aria-label="Zamknij">${NotebookIcons.close}</button>
                        </div>
                        <div class="nb-panel-title" id="${idp}-new-set-title">Nowa seria</div>
                        <div role="group" aria-labelledby="${idp}-new-set-title">
                            <label class="z-check nb-opt"><span>Kopiuj liczbę powtórzeń z poprzedniej serii</span><input type="checkbox" data-testid="nb-opt-copy-reps" data-option="copyReps"></label>
                            <label class="z-check nb-opt"><span>Kopiuj ciężar z poprzedniej serii</span><input type="checkbox" data-testid="nb-opt-copy-weight" data-option="copyWeight"></label>
                        </div>
                        <div class="nb-panel-title" id="${idp}-new-ex-title">Nowe ćwiczenie</div>
                        <div role="group" aria-labelledby="${idp}-new-ex-title">
                            <label class="z-check nb-opt"><span>Wpisuj wyniki z ostatniego treningu</span><input type="checkbox" data-testid="nb-opt-auto-last" data-option="autoFillLast"></label>
                        </div>
                        <hr class="z-sep">
                        <div class="nb-panel-title" id="${idp}-font-title">Wielkość pisma</div>
                        <div class="z-tabs nb-font-choice" role="group" aria-labelledby="${idp}-font-title">
                            <button type="button" class="z-tab nb-font-btn z-on" data-testid="nb-font-normal" data-font-size="normal" aria-pressed="true">Mała</button>
                            <button type="button" class="z-tab nb-font-btn" data-testid="nb-font-large" data-font-size="large" aria-pressed="false">Średnia</button>
                            <button type="button" class="z-tab nb-font-btn" data-testid="nb-font-xlarge" data-font-size="xlarge" aria-pressed="false">Duża</button>
                        </div>
                        <div class="z-card nb-preview" data-testid="nb-font-preview" data-font="normal"><span class="z-hi nb-preview-no">1</span> 12 × 80 kg <span class="z-mut">— podgląd</span></div>
                    </div>
                </div>
                <div class="nb-list"></div>
                <div class="nb-row"><span class="nb-margin"></span><div class="nb-body nb-actions">
                    <button type="button" class="nb-btn nb-btn-set z-btn" data-testid="nb-add-set" hidden>${NotebookIcons.plus}seria</button>
                    <button type="button" class="nb-btn nb-btn-ex z-ghost" data-testid="nb-add-exercise">${NotebookIcons.plus}ćwiczenie</button>
                    <button type="button" class="nb-btn nb-btn-ss z-ghost" data-testid="nb-add-ss" aria-label="Dodaj superserię">${NotebookIcons.plus}SS</button>
                </div></div>
            </div>
        </section>`,

    // Lista ćwiczeń i serii (przyciski „+ seria”/„+ ćwiczenie”, koło zębate i arkusz ustawień są stałe
    // w render(), żeby ponowne rysowanie listy przy opuszczeniu pola nazwy nie zjadało stuknięcia w nie).
    // view: { page, editing: null | { id: string|null, value }, confirmDeleteId }
    // confirmSet: { exerciseId, setIndex } uzbrojonego kosza serii; isToday: czy kartka jest dzisiejsza.
    // lasts: { [exerciseId]: { dayLabel, chips: [{ text, label, on }], allOn, collapsed } } — karta „Ostatnio” pod zwykłym ćwiczeniem.
    // cardioView(ex): dane wiersza cardio (opcje cardioRow).
    renderSheet: ({ page, editing, confirmDeleteId, confirmMemberId, confirmSet, isToday, menu, hints, lasts, plans, cardioView }) => {
        if (!page) return '';
        const parts = [];
        const armedAt = (id, i) => !!confirmSet && confirmSet.exerciseId === id && confirmSet.setIndex === i;
        for (const ex of page.exercises) {
            if (ex.type === 'superset') {
                const rounds = ex.exercises.reduce((n, m) => Math.max(n, m.sets.length), 0);
                const hint = hints && hints[ex.id];
                parts.push(`<div class="nb-row nb-ss-head"><span class="nb-margin"></span><div class="nb-body"><span class="nb-ss-chip" data-testid="nb-ss-chip">${NotebookIcons.link}Superseria</span></div></div>`);
                ex.exercises.forEach((m, k) => {
                    if (editing && editing.id === m.id) {
                        parts.push(nameEditor(editing.value, m, confirmDeleteId === m.id, { letter: k, first: k === 0 }));
                    } else {
                        parts.push(`
    <div class="nb-row nb-ss-name">${ssMargin(k === 0)}<div class="nb-body">${badge(k)}
        <button type="button" class="nb-ex-name${m.name ? '' : ' nb-ex-empty'}" data-testid="nb-exercise" data-exercise-id="${escapeHtml(m.id)}">${m.name ? escapeHtml(m.name) : `Wybierz ćwiczenie ${LETTERS[k] || ''}…`}</button>${memberBin(m.id, confirmMemberId === m.id)}
    </div></div>`);
                    }
                    if (plans && plans[m.id]) parts.push(planRow(plans[m.id], true));
                });
                if (hint) {
                    parts.push(`<div class="nb-row nb-pair"><span class="nb-margin"></span><div class="nb-body">
        <button type="button" class="nb-pair-btn z-ghost" data-testid="nb-pair-hint" data-ss-id="${escapeHtml(ex.id)}" data-name="${escapeHtml(hint.name)}">Ostatnio w parze: ${escapeHtml(hint.name)}</button>${hint.antagonist ? '<span class="nb-ss-chip" data-testid="nb-antagonist">antagonistyczna</span>' : ''}
    </div></div>`);
                }
                // Runda (wiersze A, B…) w jednym bloku: podświetlenie pola z fokusem obejmuje całą rundę (zeszyt.css).
                let runda = 0;
                for (let r = 0; r < rounds; r++) {
                    const no = isDropRow(ex, r) ? 'drop' : ++runda;
                    const widoczne = ex.exercises.filter((m) => !m.sets[r]?.brak);
                    parts.push(`<div class="nb-round" data-testid="nb-round">`);
                    ex.exercises.forEach((m, k) => {
                        const set = m.sets[r] || { reps: null, weight: null };
                        if (set.brak) return; // to ćwiczenie nie ma spadku w tej rundzie
                        parts.push(setRow(m, set, r, armedAt(m.id, r), { letter: k, first: m === widoczne[0], last: m === widoczne[widoczne.length - 1], no }, plans && plans[m.id] ? mergeHint(plans[m.id].hints[r]) : null));
                    });
                    parts.push('</div>');
                }
                continue;
            }
            if (editing && editing.id === ex.id) {
                parts.push(nameEditor(editing.value, ex, confirmDeleteId === ex.id));
            } else {
                parts.push(`
    <div class="nb-row">${headMargin(ex)}<div class="nb-body">
        <button type="button" class="nb-ex-name" data-testid="nb-exercise" data-exercise-id="${escapeHtml(ex.id)}">${escapeHtml(ex.name)}</button>
    </div></div>`);
                if (menu && menu.exerciseId === ex.id) {
                    parts.push(`<div class="nb-row"><span class="nb-margin"></span><div class="nb-body"><div class="nb-menu" role="menu" data-testid="nb-menu">
        ${menu.canJoin ? `<button type="button" role="menuitem" class="nb-mi" data-testid="nb-menu-join" data-exercise-id="${escapeHtml(ex.id)}">${NotebookIcons.linkMenu}<span>Połącz z następnym w superserię</span></button>` : ''}
        <button type="button" role="menuitem" class="nb-mi" data-testid="nb-menu-change" data-exercise-id="${escapeHtml(ex.id)}">${NotebookIcons.plusMenu}<span>Zmień ćwiczenie</span></button>
        <button type="button" role="menuitem" class="nb-mi nb-mi-danger" data-testid="nb-menu-delete" data-exercise-id="${escapeHtml(ex.id)}">${NotebookIcons.trashMenu}<span>Usuń ćwiczenie</span></button>
    </div></div></div>`);
                }
            }
            const plan = plans && plans[ex.id];
            if (plan) parts.push(planRow(plan));
            if (ex.type === 'cardio') {
                parts.push(cardioRow(ex, cardioView(ex)));
                continue;
            }
            const last = lasts && lasts[ex.id];
            if (last && !(editing && editing.id === ex.id)) parts.push(lastCard(ex.id, last));
            ex.sets.forEach((set, i) => parts.push(setRow(ex, set, i, armedAt(ex.id, i), null, mergeHint(plan && plan.hints[i], last && last.hints[i]))));
        }
        if (editing && editing.id === null) parts.push(nameEditor(editing.value, null, false));
        if (!page.exercises.length && !editing) {
            const hint = isToday ? 'Zapisz dzisiejszy trening: dodaj pierwsze ćwiczenie.' : 'Dodaj pierwsze ćwiczenie na ten dzień.';
            parts.push(`<div class="nb-row"><span class="nb-margin"></span><div class="nb-body nb-empty">${hint}</div></div>`);
        }
        return parts.join('');
    },

    renderSuggestions: (names) => names
        .map((n) => `<button type="button" class="nb-suggestion" data-testid="nb-suggestion" data-name="${escapeHtml(n)}">${escapeHtml(n)}</button>`)
        .join(''),
};
