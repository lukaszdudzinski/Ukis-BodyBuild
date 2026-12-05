// Karty płatności w ustawieniach Strefy (etap 1): „Cennik”, „Pakiety” i „Odwołane treningi”.
// Dane żyją w trainer_settings.billing; każda zmiana zapisuje się od razu, a nieudany zapis
// cofa wybór i pokazuje komunikat (jak w karcie „Plan i sesja”).
import { h, icon } from './dom.js';
import { priceList, formatZl, parseZl } from '../trainerPayments.js';
import { plural } from '../trainerModel.js';

const RATE_STEP = 1000;
const RATE_MIN = 1000;
const RATE_MAX = 200000;

const sizeLabel = (n) => plural(n, 'trening', 'treningi', 'treningów');
const perTraining = (p) => `${formatZl(Math.round(p.price / p.size))} za trening`;

// Karty dostają od ekranu ustawień wspólne narzędzia (kit), żeby nie importować go z powrotem.
export function priceListCards(ctx, kit) {
    const { card, radioChips, currentSettings, updateSettings, SAVE_FAILED } = kit;

    // Zapisy po kolei: szybkie zmiany nie czytają tej samej starej kopii rekordu.
    let queue = Promise.resolve();
    const save = (change) => {
        const run = async () => {
            try {
                await updateSettings(ctx, (s) => { s.billing = { ...priceList(s), ...change(priceList(s)) }; });
                return true;
            } catch (e) {
                console.error('[Strefa trenera] cennik:', e && e.message);
                ctx.toast(SAVE_FAILED);
                return false;
            }
        };
        const result = queue.then(run);
        queue = result;
        return result;
    };
    const current = () => priceList(currentSettings(ctx));

    // ---------- Cennik ----------
    let rate = current().hourRate;
    const out = h('output', { class: 'tz-pay-val', 'aria-live': 'polite' }, formatZl(rate));
    const less = h('button', { type: 'button', class: 'tz-pay-step', 'aria-label': 'Mniej' }, icon('minus'));
    const more = h('button', { type: 'button', class: 'tz-pay-step', 'aria-label': 'Więcej' }, icon('plus'));
    const paintRate = () => {
        out.textContent = formatZl(rate);
        less.disabled = rate <= RATE_MIN;
        more.disabled = rate >= RATE_MAX;
    };
    let pending = 0;
    const stepRate = async (delta) => {
        rate = Math.min(RATE_MAX, Math.max(RATE_MIN, rate + delta));
        paintRate();
        const target = rate;
        pending += 1;
        await save(() => ({ hourRate: target }));
        pending -= 1;
        // Gdy kolejka się opróżni, ekran pokazuje to, co naprawdę zapisano (także po nieudanym zapisie).
        if (pending === 0) {
            rate = current().hourRate;
            paintRate();
        }
    };
    less.addEventListener('click', () => stepRate(-RATE_STEP));
    more.addEventListener('click', () => stepRate(RATE_STEP));
    paintRate();

    const due = radioChips('Termin płatności',
        [{ id: 0, label: 'W dniu treningu' }, { id: 7, label: '7 dni' }, { id: 14, label: '14 dni' }], current().dueDays,
        (value) => save(() => ({ dueDays: Number(value) })));

    const modes = [
        { id: 'session', title: 'Z sesji, zaokrąglony do pół godziny', hint: '58 min → 1 h · 84 min → 1,5 h' },
        { id: 'fixed', title: 'Zawsze 1 godzina', hint: 'długość sesji nie ma znaczenia' },
    ];
    let mode = current().hoursMode;
    const modeName = `tz-pay-tryb-${Math.random().toString(36).slice(2, 8)}`;
    const modeInputs = [];
    const modeOptions = modes.map((m) => {
        const input = h('input', { type: 'radio', name: modeName, value: m.id, checked: m.id === mode });
        input.addEventListener('change', async () => {
            if (!input.checked) return;
            if (await save(() => ({ hoursMode: m.id }))) mode = m.id;
            else modeInputs.forEach((i) => { i.checked = i.value === mode; });
        });
        modeInputs.push(input);
        return h('label', { class: 'tz-pay-opt' }, input, h('span', { class: 'tz-pay-dot', 'aria-hidden': 'true' }),
            h('span', { class: 'tz-pay-opt-text' }, h('b', {}, m.title), h('small', {}, m.hint)));
    });

    const priceCard = card('cennik', [icon('wallet'), 'Cennik'],
        h('div', { class: 'tz-pay-field' },
            h('span', { class: 'tz-pay-l' }, 'Godzina treningu', h('small', {}, 'dla klientów bez własnej stawki')),
            h('div', { class: 'tz-pay-stepper' }, less, out, more)),
        h('hr', { class: 'tz-pay-sep' }),
        due,
        h('p', { class: 'mut' }, 'Ryczałt: od początku tygodnia lub miesiąca. Pakiet: w dniu zakupu.'),
        h('hr', { class: 'tz-pay-sep' }),
        h('fieldset', { class: 'tz-q' }, h('legend', { class: 'sub' }, 'Czas treningu z sesji'), modeOptions));
    priceCard.classList.add('tz-pay');

    // ---------- Pakiety ----------
    const packsBox = h('div', { class: 'tz-stack' });
    let editing = null; // null | 'new' | rozmiar pakietu
    const paintPacks = () => {
        const packs = current().packs.slice().sort((a, b) => a.size - b.size);
        const rows = packs.map((p) => {
            const open = editing === p.size;
            const row = h('button', { type: 'button', class: 'tz-pay-row', 'aria-expanded': String(open) },
                h('span', { class: 'tz-pay-l' }, sizeLabel(p.size), h('small', {}, perTraining(p))),
                h('span', { class: 'tz-pay-money' }, formatZl(p.price)));
            row.addEventListener('click', () => { editing = open ? null : p.size; paintPacks(); });
            return h('div', { class: 'tz-pay-pack' }, row, open ? packForm(p) : null);
        });
        const add = h('button', { type: 'button', class: 'ghost tz-pay-wide', 'aria-expanded': String(editing === 'new') }, icon('plus'), 'Dodaj pakiet');
        add.addEventListener('click', () => { editing = editing === 'new' ? null : 'new'; paintPacks(); });
        packsBox.replaceChildren(...[
            ...rows,
            packs.length ? null : h('p', { class: 'mut' }, 'Brak pakietów. Dodaj pierwszy, np. 10 treningów.'),
            editing === 'new' ? packForm(null) : null,
            add,
        ].filter(Boolean));
    };

    // Formularz jednego pakietu: pusty (nowy) albo z danymi (edycja z „Usuń”).
    function packForm(pack) {
        const sizeError = h('p', { class: 'tz-error', role: 'alert' });
        const priceError = h('p', { class: 'tz-error', role: 'alert' });
        const size = h('input', { class: 'in', type: 'text', inputmode: 'numeric', autocomplete: 'off', value: pack ? String(pack.size) : '' });
        const price = h('input', { class: 'in', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: pack ? String(pack.price / 100).replace('.', ',') : '' });
        const saveBtn = h('button', { type: 'button', class: 'btn' }, icon('check'), 'Zapisz');
        const remove = pack ? h('button', { type: 'button', class: 'ghost tz-danger' }, icon('trash'), 'Usuń') : null;

        const commit = async (change) => {
            saveBtn.disabled = true;
            if (remove) remove.disabled = true;
            const ok = await save(change);
            if (ok) { editing = null; paintPacks(); return; }
            saveBtn.disabled = false;
            if (remove) remove.disabled = false;
        };
        saveBtn.addEventListener('click', () => {
            const rawSize = size.value.trim();
            const n = /^\d+$/.test(rawSize) ? Number(rawSize) : NaN;
            const grosze = parseZl(price.value);
            sizeError.textContent = Number.isInteger(n) && n >= 1 && n <= 100 ? '' : 'Wpisz liczbę od 1 do 100.';
            priceError.textContent = grosze === null ? 'Wpisz kwotę, np. 725.' : '';
            if (sizeError.textContent || priceError.textContent) return;
            commit((b) => {
                // Pakiet o tej samej liczbie treningów zastępuje poprzedni (edycja albo nadpisanie).
                const rest = b.packs.filter((p) => p.size !== n && (!pack || p.size !== pack.size));
                return { packs: [...rest, { size: n, price: grosze }].sort((a, b2) => a.size - b2.size) };
            });
        });
        if (remove) remove.addEventListener('click', () => commit((b) => ({ packs: b.packs.filter((p) => p.size !== pack.size) })));

        return h('div', { class: 'tz-stack tz-pay-form' },
            h('label', { class: 'tz-field' }, h('span', { class: 'sub' }, 'Liczba treningów'), size), sizeError,
            h('label', { class: 'tz-field' }, h('span', { class: 'sub' }, 'Cena (zł)'), price), priceError,
            h('div', { class: 'tz-row' }, saveBtn, remove));
    }
    paintPacks();
    const packsCard = card('pakiety', [icon('package'), 'Pakiety'], packsBox);
    packsCard.classList.add('tz-pay');

    // ---------- Odwołane treningi ----------
    const b0 = current();
    const hours = radioChips('Płatny, gdy klient odwoła później niż',
        [12, 24, 48].map((n) => ({ id: n, label: `${n} h przed` })), b0.cancelHours,
        (value) => save(() => ({ cancelHours: Number(value) })));
    const fee = radioChips('Opłata za późne odwołanie',
        [{ id: 'full', label: 'Całość' }, { id: 'half', label: 'Połowa' }, { id: 'free', label: 'Bez opłaty' }], b0.cancelFee,
        (value) => save(() => ({ cancelFee: value })));
    const cancelCard = card('odwolania', [icon('calendar-x'), 'Odwołane treningi'], hours, fee,
        h('p', { class: 'mut' }, 'Przy dopisywaniu odwołania możesz to zmienić dla jednego treningu.'));
    cancelCard.classList.add('tz-pay');

    // ---------- Dane do przypomnień ----------
    // Pola zapisują się przy zmianie; wartości trafiają do gotowego tekstu przypomnienia.
    const r0 = current().remind;
    const remindField = (label, key, attrs) => {
        const input = h('input', { class: 'in', type: 'text', autocomplete: 'off', value: r0[key] || '', ...attrs });
        input.addEventListener('change', () => save((b) => ({ remind: { ...b.remind, [key]: input.value.trim() } })));
        return h('label', { class: 'tz-field' }, h('span', { class: 'sub' }, label), input);
    };
    const remindCard = card('przypomnienia', [icon('send'), 'Dane do przypomnień'],
        remindField('BLIK na telefon', 'blikPhone', { inputmode: 'tel' }),
        remindField('Numer konta', 'account'),
        remindField('Podpis', 'signature', { placeholder: 'Twój trener' }),
        h('p', { class: 'mut' }, 'Te dane trafiają do gotowego tekstu przypomnienia.'));
    remindCard.classList.add('tz-pay');

    return [priceCard, packsCard, cancelCard, remindCard,
        h('p', { class: 'mut tz-pay-note' }, 'Zmiana cennika nie zmienia kwot już zapisanych treningów.')];
}
