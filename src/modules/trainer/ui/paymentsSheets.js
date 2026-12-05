// Arkusze płatności: „Zapłacone” (zaznaczone pozycje), „Przyjmij wpłatę” (dowolna kwota, od najstarszych)
// i „Zapłacona pozycja” (cofnięcie). Zapis wpłaty idzie przez enqueue, rekordy czytamy świeżo w zadaniu.
import { h, icon } from './dom.js';
import { openSheet } from './sheet.js';
import {
    formatZl, parseZl, FORMS, openCharges, owed, remaining, allocateFifo, payCharges, receivePayment,
    undoPreview, undoSentences, dmy, lastPaymentFor, chargeTitle, chargeWhen, paymentLines, dm,
} from '../trainerPayments.js';
import { enqueue, loadClientPayments, saveRecords, newId } from '../trainerPaymentsStore.js';
import { toIso, parseDate, addDays } from '../trainerPlan.js';
import { plural } from '../trainerModel.js';

const SAVE_FAILED = 'Nie udało się zapisać. Spróbuj jeszcze raz.';
const FORM_ICONS = { cash: 'banknote', bank: 'landmark', blik: 'smartphone' };
const fullName = (c) => `${c.firstName || ''} ${c.lastName || ''}`.trim();

// Kafelki formy płatności (aria-pressed); zwraca { el, update }.
export function formTiles(st, onChange) {
    const tiles = Object.keys(FORMS).map((id) => {
        const b = h('button', { type: 'button', class: 'tz-pay-form', 'aria-pressed': 'false' }, icon(FORM_ICONS[id]), FORMS[id]);
        b.addEventListener('click', () => { st.form = id; onChange(); });
        return { id, b };
    });
    return {
        el: h('div', { class: 'tz-pay-forms' }, tiles.map((t) => t.b)),
        update: () => tiles.forEach((t) => t.b.setAttribute('aria-pressed', String(t.id === st.form))),
    };
}

// Chipy daty: Dziś, Wczoraj, Inna… (pole daty, nie później niż dziś); st.day = 'today' | 'yest' | 'other'.
// opts.yesterday: podpis „Wczoraj” z datą (Wczoraj, d.m); opts.aria: nazwa pola daty.
export function dateChips(st, today, onChange, opts = {}) {
    const chip = (id, label) => {
        const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false' }, label);
        b.addEventListener('click', () => { st.day = id; onChange(); if (id === 'other') input.focus(); });
        return { id, b };
    };
    const chips = [chip('today', `Dziś, ${dm(today)}`), chip('yest', opts.yesterday ? `Wczoraj, ${dm(addDays(today, -1))}` : 'Wczoraj'), chip('other', 'Inna…')];
    const input = h('input', { class: 'in', type: 'date', max: today, value: st.other, 'aria-label': opts.aria || 'Data wpłaty', hidden: true });
    input.addEventListener('input', () => { st.other = input.value; onChange(); });
    return {
        el: h('div', { class: 'tz-stack tz-tight' }, h('div', { class: 'tz-row' }, chips.map((c) => c.b)), input),
        update: () => {
            chips.forEach((c) => { c.b.setAttribute('aria-pressed', String(c.id === st.day)); c.b.classList.toggle('chipon', c.id === st.day); });
            input.hidden = st.day !== 'other';
        },
    };
}

// Data wpłaty z wyboru; null, gdy „Inna…” jest pusta albo z przyszłości.
export function dateOf(st, today) {
    if (st.day === 'today') return today;
    if (st.day === 'yest') return addDays(today, -1);
    return parseDate(st.other) && st.other <= today ? st.other : null;
}

// Zapisuje wpłatę w kolejce; build(fresh) dostaje świeże rekordy klienta i zwraca wpłatę albo null.
async function savePayment(ctx, clientId, build) {
    return enqueue(async () => {
        const pay = build(loadClientPayments(ctx, clientId));
        if (!pay) return null;
        const [saved] = await saveRecords(ctx, [pay]);
        return saved;
    });
}

const label = (txt) => h('div', { class: 'sub' }, txt);

export function paySheet(ctx, { client, items: picked, payments }) {
    const today = toIso(new Date());
    const sum = picked.reduce((s, c) => s + remaining(c, payments), 0);
    const ids = new Set(picked.map((c) => c.id));
    return openSheet(ctx, {
        label: 'Oznacz jako zapłacone',
        title: 'Zapłacone',
        build: (body, close, busy) => {
            const st = { form: 'cash', day: 'today', other: today };
            const save = h('button', { type: 'button', class: 'btn tz-pay-wide' }, icon('check'), `Zapisz wpłatę ${formatZl(sum)}`);
            const tiles = formTiles(st, () => update());
            const days = dateChips(st, today, () => update());
            const update = () => { tiles.update(); days.update(); save.disabled = !dateOf(st, today); };
            save.addEventListener('click', async () => {
                const date = dateOf(st, today);
                if (!date) return;
                save.disabled = true; // od pierwszego dotknięcia
                busy(true);
                try {
                    const pay = await savePayment(ctx, client.id, (fresh) => {
                        const sel = openCharges(fresh.charges, fresh.payments).filter((c) => ids.has(c.id));
                        return sel.length ? payCharges(sel, fresh.payments, { date, form: st.form, newId }) : null;
                    });
                    close(pay);
                } catch (e) {
                    console.error('[Strefa trenera] zapis wpłaty:', e && e.message);
                    ctx.toast(SAVE_FAILED);
                    save.disabled = false;
                    busy(false);
                }
            });
            body.append(
                h('div', { class: 'tz-stack tz-tight' }, h('div', { class: 'tz-pay-big' }, formatZl(sum)),
                    h('p', { class: 'sub' }, `${plural(picked.length, 'pozycja', 'pozycje', 'pozycji')} · ${fullName(client)}`)),
                label('Forma'), tiles.el, label('Data wpłaty'), days.el, save);
            update();
        },
    });
}

export function receiveSheet(ctx, { client, charges, payments }) {
    const today = toIso(new Date());
    const open = openCharges(charges, payments);
    const due = owed(charges, payments);
    return openSheet(ctx, {
        label: 'Przyjmij wpłatę',
        title: 'Przyjmij wpłatę',
        build: (body, close, busy) => {
            // amt: 'all' | liczba groszy | 'other' (kwota z pola)
            const st = { amt: due > 0 ? 'all' : null, text: '', form: 'cash', day: 'today', other: today };
            const amountOf = () => (st.amt === 'all' ? due : st.amt === 'other' ? parseZl(st.text) : st.amt);
            const big = h('div', { class: 'tz-pay-big' });
            const sub = h('p', { class: 'sub' }, `${fullName(client)}${due ? ` · do zapłaty ${formatZl(due)}` : ''}`);
            const preview = h('div', { class: 'tz-pay-hint' });
            const error = h('p', { class: 'tz-error', role: 'alert' });
            const input = h('input', { class: 'in', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': 'Kwota (zł)', hidden: true });
            input.addEventListener('input', () => { st.text = input.value; update(); });
            const chip = (value, text) => {
                const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false' }, text);
                b.addEventListener('click', () => { st.amt = value; update(); if (value === 'other') input.focus(); });
                return { value, b };
            };
            const chips = [
                due > 0 ? chip('all', `Całość ${formatZl(due)}`) : null,
                ...[20000, 30000, 60000].map((g) => chip(g, formatZl(g))),
                chip('other', 'Inna…'),
            ].filter(Boolean);
            const tiles = formTiles(st, () => update());
            const days = dateChips(st, today, () => update());
            const save = h('button', { type: 'button', class: 'btn tz-pay-wide' });

            const update = () => {
                const amount = amountOf();
                chips.forEach((c) => { c.b.setAttribute('aria-pressed', String(c.value === st.amt)); c.b.classList.toggle('chipon', c.value === st.amt); });
                input.hidden = st.amt !== 'other';
                error.textContent = st.amt === 'other' && st.text.trim() && amount === null ? 'Wpisz kwotę, np. 150 albo 72,50.' : '';
                big.textContent = formatZl(amount || 0);
                save.replaceChildren(icon('check'), amount ? `Zapisz wpłatę ${formatZl(amount)}` : 'Zapisz wpłatę');
                save.disabled = !amount || !dateOf(st, today);
                // Podgląd: od najstarszych, a nadwyżka zostaje na plus.
                const { allocations, credit } = amount ? allocateFifo(open, amount, payments) : { allocations: [], credit: 0 };
                const lines = allocations.map((a) => {
                    const c = open.find((x) => x.id === a.chargeId);
                    return h('div', {}, `${chargeWhen(c)}, ${chargeTitle(c).toLowerCase()}: ${a.amount >= remaining(c, payments) ? 'całość' : 'część'} ${formatZl(a.amount)}`);
                });
                if (credit) lines.push(h('div', {}, `Na plus zostanie ${formatZl(credit)}. Odliczy się od następnych treningów.`));
                preview.hidden = !lines.length;
                preview.replaceChildren(...(lines.length ? [h('b', {}, 'Rozliczy od najstarszych:'), ...lines] : []));
                tiles.update(); days.update();
            };
            save.addEventListener('click', async () => {
                const amount = amountOf();
                const date = dateOf(st, today);
                if (!amount || !date) return;
                save.disabled = true;
                busy(true);
                try {
                    const pay = await savePayment(ctx, client.id, (fresh) => receivePayment(fresh.charges, fresh.payments, {
                        amount, date, form: st.form, newId, clientId: client.id,
                    }));
                    close(pay);
                } catch (e) {
                    console.error('[Strefa trenera] zapis wpłaty:', e && e.message);
                    ctx.toast(SAVE_FAILED);
                    save.disabled = false;
                    busy(false);
                }
            });
            body.append(
                h('div', { class: 'tz-stack tz-tight' }, big, sub),
                h('div', { class: 'tz-row' }, chips.map((c) => c.b)),
                input, error, preview,
                label('Forma'), tiles.el, label('Data wpłaty'), days.el, save);
            update();
        },
    });
}

// „Zapłacona pozycja”: zwraca id pokazanej wpłaty po „Cofnij wpłatę” albo null. Samo cofnięcie robi ekran.
export function settledSheet(ctx, { client, charge, payments, charges }) {
    const pay = lastPaymentFor(charge.id, payments);
    return openSheet(ctx, {
        label: 'Zapłacona pozycja',
        title: chargeTitle(charge),
        build: (body, close) => {
            if (!pay) {
                body.append(h('p', { class: 'sub' }, `${chargeWhen(charge)} · ${formatZl(charge.amount)} · ${fullName(client)}`));
                return;
            }
            const effect = undoSentences(undoPreview(pay, charges, payments));
            const differs = pay.amount !== charge.amount;
            body.append(
                h('p', { class: 'sub' }, `${chargeWhen(charge)} · ${formatZl(charge.amount)} · ${FORMS[pay.form] || ''} · zapłacone ${dm(pay.date)}`),
                h('button', { type: 'button', class: 'ghost tz-pay-wide', onclick: () => close(pay.id) }, icon('undo'), differs ? `Cofnij wpłatę ${formatZl(pay.amount)}` : 'Cofnij wpłatę'),
                h('p', { class: 'mut' }, `${differs ? `Cofnie całą wpłatę ${formatZl(pay.amount)}. ` : ''}${effect.length ? effect.join(' ') : 'Żadna pozycja nie wróci do zapłaty.'}`));
        },
    });
}

// „Wpłata {kwota}”: co pokryła i „Cofnij wpłatę”; zwraca 'undo' albo null. Cofnięcie robi ekran
// (tą samą funkcją co przy rozliczonej pozycji), bo wpłata może nie mieć rozliczonej pozycji.
export function paymentSheet(ctx, { payment, charges, payments }) {
    const { lines, credit } = paymentLines(payment, charges);
    const effectLines = undoSentences(undoPreview(payment, charges, payments));
    const today = toIso(new Date());
    return openSheet(ctx, {
        label: `Wpłata ${formatZl(payment.amount)}`,
        title: `Wpłata ${formatZl(payment.amount)}`,
        build: (body, close) => {
            const effect = effectLines.join(' ');
            body.append(...[
                h('p', { class: 'sub' }, `${dmy(payment.date, today)} · ${FORMS[payment.form] || ''}`),
                lines.length || credit ? h('div', { class: 'tz-pay-lines' },
                    lines.map((l) => h('div', { class: 'tz-pay-line' }, `${chargeWhen(l.charge)} · ${chargeTitle(l.charge)}: ${formatZl(l.amount)}`)),
                    credit ? h('div', { class: 'tz-pay-line' }, `Na plus: ${formatZl(credit)}`) : null) : null,
                effect ? h('p', { class: 'mut' }, effect) : null,
                h('button', { type: 'button', class: 'ghost tz-pay-wide', onclick: () => close('undo') }, icon('undo'), 'Cofnij wpłatę'),
            ].filter(Boolean));
        },
    });
}
