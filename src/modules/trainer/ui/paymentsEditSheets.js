// Arkusze pozycji płatności: „Dopisz” (trening albo odwołanie, także z pakietu) i ołówek „Zmień kwotę”
// (połowa, gratis, inna kwota, powód, godziny, usunięcie). Każdy zapis idzie przez enqueue ze świeżymi rekordami.
import { h, icon } from './dom.js';
import { openSheet } from './sheet.js';
import { formTiles, dateChips, dateOf } from './paymentsSheets.js';
import {
    formatZl, formatHours, parseZl, remaining, payCharges, applyCredit, creditAfterChange, changeCharge, deleteCharge, packUsage,
    newTrainingCharges, newCancelCharges, chargeAmount, chargeTitle, chargeWhen,
} from '../trainerPayments.js';
import { enqueue, loadClientPayments, saveRecords, newId } from '../trainerPaymentsStore.js';
import { toIso } from '../trainerPlan.js';

const SAVE_FAILED = 'Nie udało się zapisać. Spróbuj jeszcze raz.';
const BAD_AMOUNT = 'Wpisz kwotę, np. 150 albo 72,50.';
const HOURS_MIN = 0.5;
const HOURS_MAX = 4;
const fullName = (c) => `${c.firstName || ''} ${c.lastName || ''}`.trim();
const label = (txt) => h('div', { class: 'sub' }, txt);

// Stepper godzin 0,5–4 co 0,5; st.hours trzyma wartość.
function hoursStepper(st, onChange) {
    const less = h('button', { type: 'button', class: 'tz-pay-step', 'aria-label': 'Krócej' }, icon('minus'));
    const more = h('button', { type: 'button', class: 'tz-pay-step', 'aria-label': 'Dłużej' }, icon('plus'));
    const out = h('output', { class: 'tz-pay-val', 'aria-live': 'polite' });
    const move = (delta) => { st.hours = Math.min(HOURS_MAX, Math.max(HOURS_MIN, st.hours + delta)); onChange(); };
    less.addEventListener('click', () => move(-0.5));
    more.addEventListener('click', () => move(0.5));
    return {
        el: h('div', { class: 'tz-pay-field' }, h('span', { class: 'tz-pay-l' }, 'Czas'), h('div', { class: 'tz-pay-stepper' }, less, out, more)),
        update: () => {
            out.textContent = formatHours(st.hours);
            less.disabled = st.hours <= HOURS_MIN;
            more.disabled = st.hours >= HOURS_MAX;
        },
    };
}

// „Już zapłacone”: przełącznik i (po włączeniu) forma płatności.
function paidNowRow(st, onChange) {
    const sw = h('button', { type: 'button', class: 'tz-switch', role: 'switch', 'aria-checked': 'false' },
        h('span', { class: 'tz-switch-text' }, h('span', {}, 'Już zapłacone')),
        h('span', { class: 'tz-switch-knob', 'aria-hidden': 'true' }));
    sw.addEventListener('click', () => { st.paidNow = !st.paidNow; onChange(); });
    const tiles = formTiles(st, onChange);
    const wrap = h('div', { class: 'tz-stack tz-tight' }, sw, tiles.el);
    return {
        el: wrap,
        update: (visible) => {
            wrap.hidden = !visible;
            sw.setAttribute('aria-checked', String(st.paidNow));
            tiles.el.hidden = !st.paidNow;
            tiles.update();
        },
    };
}

// Opcja z kropką (radio) jak w cenniku.
function option(group, checked, title, hint, onPick) {
    const input = h('input', { type: 'radio', name: group, checked });
    input.addEventListener('change', onPick);
    return { input, el: h('label', { class: 'tz-pay-opt' }, input, h('span', { class: 'tz-pay-dot', 'aria-hidden': 'true' }),
        h('span', { class: 'tz-pay-opt-text' }, h('b', {}, title), h('small', {}, hint))) };
}

// ---------- Dopisz ----------

export function addSheet(ctx, { client }) {
    const today = toIso(new Date());
    const first = loadClientPayments(ctx, client.id);
    const pack = first.billing && first.billing.mode === 'pack';
    const cancelHours = first.prices.cancelHours;
    return openSheet(ctx, {
        label: pack ? 'Dopisz trening z pakietu' : 'Dopisz',
        title: pack ? 'Dopisz trening' : 'Dopisz',
        build: (body, close, busy) => {
            const st = {
                type: 'training', hours: 1, day: 'today', other: today, paidNow: false, form: 'cash',
                fee: pack ? (first.prices.cancelFee === 'free' ? 'free' : 'pack') : first.prices.cancelFee,
            };
            const make = (d, date, idGen) => (st.type === 'training'
                ? newTrainingCharges({ billing: d.billing, charges: d.charges, prices: d.prices, date, hours: st.hours, newId: idGen })
                : newCancelCharges({ billing: d.billing, charges: d.charges, prices: d.prices, date, fee: st.fee, newId: idGen }));

            const types = [['training', 'Trening'], ['cancel', 'Odwołany trening']].map(([id, text]) => {
                const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false' }, text);
                b.addEventListener('click', () => { st.type = id; update(); });
                return { id, b };
            });
            const days = dateChips(st, today, () => update(), { yesterday: true, aria: 'Data pozycji' });
            const stepper = hoursStepper(st, () => update());
            const paidNow = paidNowRow(st, () => update());
            const info = h('div', { class: 'tz-pay-rateline' });
            const feeBox = h('div', { class: 'tz-stack tz-tight' });
            const save = h('button', { type: 'button', class: 'btn tz-pay-wide' });

            const fees = (pack
                ? [['pack', 'Zużywa trening z pakietu', `odwołany później niż ${cancelHours} h przed treningiem`], ['free', 'Bez opłaty', 'odwołany wcześniej albo z ważnego powodu']]
                : [['full', null, `odwołany później niż ${cancelHours} h przed treningiem`], ['half', null, 'np. pierwsze takie odwołanie'], ['free', 'Bez opłaty', 'odwołany wcześniej albo z ważnego powodu']]
            ).map(([id, title, hint]) => ({ id, title, hint, opt: null }));
            const rebuildFees = (d) => {
                const rate = d.billing ? (d.billing.rate ?? d.prices.hourRate) : 0;
                fees.forEach((f) => {
                    const title = f.title || (f.id === 'full' ? `Płatny w całości · ${formatZl(rate)}` : `Połowa ceny · ${formatZl(Math.round(rate / 2))}`);
                    f.opt = option('add-fee', f.id === st.fee, title, f.hint, () => { st.fee = f.id; update(); });
                });
                feeBox.replaceChildren(label('Opłata'), ...fees.map((f) => f.opt.el));
            };
            rebuildFees(first);

            const update = () => {
                const d = loadClientPayments(ctx, client.id);
                const date = dateOf(st, today);
                const made = d.billing ? make(d, date || today, () => 'podglad') : [];
                const amount = made.reduce((s, c) => s + c.amount, 0);
                const cancel = st.type === 'cancel';
                types.forEach((t) => { t.b.setAttribute('aria-pressed', String(t.id === st.type)); t.b.classList.toggle('chipon', t.id === st.type); });
                days.update();
                stepper.el.hidden = cancel;
                stepper.update();
                feeBox.hidden = !cancel;
                fees.forEach((f) => { f.opt.input.checked = f.id === st.fee; });

                const uses = pack && (!cancel || st.fee === 'pack');
                const rate = d.billing ? (d.billing.rate ?? d.prices.hourRate) : 0;
                let line = '';
                if (uses) {
                    const usage = packUsage(d.charges);
                    if (made.length > 1) line = `Nowy pakiet do zapłaty · ${formatZl(made[0].amount)}`;
                    else if (made[0] && made[0].packId) line = `Z pakietu · zostanie ${usage.left - 1} z ${usage.size}`;
                    else line = 'Ten klient nie ma ustawionego pakietu.';
                } else if (!pack && !cancel) line = `${formatHours(st.hours)} × ${formatZl(rate)} = ${formatZl(amount)}`;
                info.hidden = !line;
                info.replaceChildren(...(line ? [icon(pack ? 'package' : 'wallet'), h('span', { class: 'tz-pay-grow' }, line)] : []));

                paidNow.update(amount > 0);
                save.replaceChildren(icon('plus'), pack ? (cancel && st.fee === 'free' ? 'Dopisz, bez opłaty' : cancel ? 'Dopisz odwołanie' : 'Dopisz trening')
                    : amount > 0 ? `Dopisz ${formatZl(amount)}` : 'Dopisz, bez opłaty');
                save.disabled = !date || !d.billing;
            };

            save.addEventListener('click', async () => {
                const date = dateOf(st, today);
                if (!date) return;
                save.disabled = true; // od pierwszego dotknięcia
                busy(true);
                let written = false; // pozycje już zapisane: ponowna próba zdublowałaby je
                try {
                    await enqueue(async () => {
                        const d = loadClientPayments(ctx, client.id);
                        if (!d.billing) throw new Error('brak rozliczania klienta');
                        const created = await saveRecords(ctx, make(d, date, newId));
                        written = true;
                        const changed = applyCredit(created, d.charges, d.payments);
                        if (changed.length) await saveRecords(ctx, changed);
                        const pays = d.payments.map((p) => changed.find((x) => x.id === p.id) || p);
                        const rest = st.paidNow ? created.filter((c) => remaining(c, pays) > 0) : [];
                        if (rest.length) await saveRecords(ctx, [payCharges(rest, pays, { date, form: st.form, newId })]);
                    });
                    ctx.toast('Dopisano.');
                    close(true);
                } catch (e) {
                    console.error('[Strefa trenera] dopisanie pozycji:', e && e.message);
                    if (written) {
                        ctx.toast('Dopisano, ale nie udało się zapisać wpłaty.');
                        close(true);
                        return;
                    }
                    ctx.toast(SAVE_FAILED);
                    save.disabled = false;
                    busy(false);
                }
            });
            body.append(h('div', { class: 'tz-row' }, types.map((t) => t.b)),
                label('Kiedy'), days.el, stepper.el, feeBox, info, paidNow.el, save);
            update();
        },
    });
}

// ---------- Ołówek ----------

const plain = (g) => String(g / 100).replace('.', ',');

export function editSheet(ctx, { client, charge }) {
    const isCancel = charge.type === 'cancel';
    const amountChips = !charge.packId;
    const hasHours = charge.type === 'training' && (charge.rate != null || !!charge.packId);
    return openSheet(ctx, {
        label: 'Zmień kwotę',
        title: chargeTitle(charge),
        build: (body, close, busy) => {
            const startHalf = charge.base > 0 && Math.round(charge.base / 2) === charge.amount;
            const st = {
                hours: charge.hours,
                amt: charge.amount === charge.base ? 'full' : startHalf ? 'half' : charge.amount === 0 ? 'free' : 'custom',
                text: plain(charge.amount),
                note: isCancel ? (charge.reason || '') : (charge.note || ''),
            };
            const baseOf = () => (hasHours && st.hours !== charge.hours ? chargeAmount(st.hours, charge.rate) : charge.base);
            const amountFor = (base) => (st.amt === 'full' ? base : st.amt === 'half' ? Math.round(base / 2) : st.amt === 'free' ? 0 : parseZl(st.text));

            const big = h('div', { class: 'tz-pay-big' });
            const was = h('span', { class: 'mut' });
            const chipDefs = [['full', ''], ['half', 'Połowa'], ['free', 'Gratis'], ['custom', 'Inna…']].map(([id, text]) => {
                const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false' }, text);
                b.addEventListener('click', () => { st.amt = id; update(); if (id === 'custom') input.focus(); });
                return { id, b };
            });
            const input = h('input', { class: 'in', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': 'Kwota (zł)', hidden: true, value: st.text });
            input.addEventListener('input', () => { st.text = input.value; update(); });
            const error = h('p', { class: 'tz-error', role: 'alert' });
            const stepper = hasHours ? hoursStepper(st, () => update()) : null;
            const note = h('input', { class: 'in', type: 'text', autocomplete: 'off', placeholder: 'np. pierwszy trening gratis', value: st.note });
            note.addEventListener('input', () => { st.note = note.value; });
            const save = h('button', { type: 'button', class: 'btn tz-pay-wide' }, icon('check'), 'Zapisz');
            const del = h('button', { type: 'button', class: 'ghost tz-danger tz-pay-wide' }, icon('trash'), 'Usuń pozycję');

            const update = () => {
                const base = baseOf();
                const amount = amountFor(base);
                chipDefs.forEach((c) => { c.b.setAttribute('aria-pressed', String(c.id === st.amt)); c.b.classList.toggle('chipon', c.id === st.amt); });
                chipDefs[0].b.textContent = `Pełna · ${formatZl(base)}`;
                input.hidden = st.amt !== 'custom';
                const bad = st.amt === 'custom' && amount === null;
                error.textContent = bad ? BAD_AMOUNT : '';
                big.textContent = formatZl(amount || 0);
                was.replaceChildren(...(amount !== null && amount !== base ? [h('s', {}, formatZl(base))] : []));
                if (stepper) stepper.update();
                save.disabled = bad;
            };

            save.addEventListener('click', async () => {
                save.disabled = true;
                busy(true);
                try {
                    const ok = await enqueue(async () => {
                        const d = loadClientPayments(ctx, client.id);
                        const fc = d.charges.find((c) => c.id === charge.id);
                        if (!fc || fc.deleted) return false;
                        const hours = hasHours ? st.hours : undefined;
                        const base = hours !== undefined && hours !== fc.hours ? chargeAmount(hours, fc.rate) : fc.base;
                        const amount = amountChips ? amountFor(base) : undefined;
                        if (amount === null) return false;
                        const typed = st.note.trim();
                        const res = changeCharge(fc, isCancel ? { amount, hours, reason: typed } : { amount, hours, note: typed }, d.payments);
                        // Najpierw wpłaty (z nadpłatą na otwarte pozycje), potem pozycja: przerwa nie gubi nadpłaty.
                        const next = d.charges.map((c) => (c.id === res.charge.id ? res.charge : c));
                        const pays = creditAfterChange(next, d.payments, res.payments);
                        if (pays.length) await saveRecords(ctx, pays);
                        await saveRecords(ctx, [res.charge]);
                        return true;
                    });
                    if (ok) ctx.toast('Zapisano.');
                    close(ok);
                } catch (e) {
                    console.error('[Strefa trenera] zmiana pozycji:', e && e.message);
                    ctx.toast(SAVE_FAILED);
                    save.disabled = false;
                    busy(false);
                }
            });
            // Pakiet z zajętymi miejscami: usunięcie ukryłoby treningi, a następna sesja kupiłaby nowy pakiet.
            const packUsed = (d) => charge.type === 'pack'
                && d.charges.some((c) => !c.deleted && (c.type === 'training' || c.type === 'cancel') && c.packId === charge.id);
            const PACK_BLOCKED = 'Najpierw usuń treningi z tego pakietu.';
            del.addEventListener('click', async () => {
                if (packUsed(loadClientPayments(ctx, client.id))) { ctx.toast(PACK_BLOCKED); return; }
                const sure = await ctx.confirm({ title: 'Usunąć pozycję?', text: 'Wpłaty za nią zostaną na plus.', okLabel: 'Usuń', danger: true });
                if (!sure) return;
                del.disabled = true;
                busy(true);
                try {
                    const done = await enqueue(async () => {
                        const d = loadClientPayments(ctx, client.id);
                        const fc = d.charges.find((c) => c.id === charge.id);
                        if (!fc || fc.deleted) return true;
                        if (packUsed(d)) return false;
                        const res = deleteCharge(fc, d.payments);
                        const next = d.charges.map((c) => (c.id === res.charge.id ? res.charge : c));
                        const pays = creditAfterChange(next, d.payments, res.payments);
                        if (pays.length) await saveRecords(ctx, pays);
                        await saveRecords(ctx, [res.charge]);
                        return true;
                    });
                    if (!done) {
                        ctx.toast(PACK_BLOCKED);
                        del.disabled = false;
                        busy(false);
                        return;
                    }
                    ctx.toast('Usunięto pozycję.');
                    close(true);
                } catch (e) {
                    console.error('[Strefa trenera] usunięcie pozycji:', e && e.message);
                    ctx.toast(SAVE_FAILED);
                    del.disabled = false;
                    busy(false);
                }
            });

            body.append(...[
                h('p', { class: 'sub' }, `${chargeWhen(charge)} · ${fullName(client)}`),
                stepper && stepper.el,
                amountChips ? h('div', { class: 'tz-pay-between' }, h('div', { class: 'tz-stack tz-tight' }, h('p', { class: 'mut' }, 'Kwota'), big), was) : null,
                amountChips ? h('div', { class: 'tz-row' }, chipDefs.map((c) => c.b)) : null,
                amountChips ? input : null,
                amountChips ? error : null,
                h('label', { class: 'tz-stack tz-tight' }, h('span', { class: 'sub' }, 'Powód (widzisz tylko Ty)'), note),
                save, del,
            ].filter(Boolean));
            update();
        },
    });
}
