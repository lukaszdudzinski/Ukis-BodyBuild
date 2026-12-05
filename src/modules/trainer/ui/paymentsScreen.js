// Płatności klienta (trasa client-payments { clientId }): do zapłaty, zaznaczanie i „Zapłacone”,
// „Przyjmij wpłatę”, rozliczone z cofaniem. Stan zaznaczenia trzyma ekran; po każdym zapisie
// rysujemy go od nowa z sejfu. Wszystkie zapisy i usunięcia wpłat idą przez enqueue.
import { h, icon } from './dom.js';
import { paySheet, receiveSheet, settledSheet, paymentSheet } from './paymentsSheets.js';
import { addSheet, editSheet } from './paymentsEditSheets.js';
import { reminderSheet } from './reminderSheet.js';
import {
    formatZl, formatHours, FORMS, openCharges, settledCharges, owed, creditOf, remaining, paidOf, lastPaymentFor,
    priceList, dueLabel, clientStatus, paymentLines, paymentsNewestFirst, dmy, dm, applyCreditToOpen, chargeTitle, chargeSub, flatMonthInfo, clientRate, packUsage,
} from '../trainerPayments.js';
import { enqueue, loadClientPayments, saveRecords, syncClient } from '../trainerPaymentsStore.js';
import { toIso } from '../trainerPlan.js';
import { plural } from '../trainerModel.js';

const SAVE_FAILED = 'Nie udało się zapisać. Spróbuj jeszcze raz.';
const FORM_ICONS = { cash: 'banknote', bank: 'landmark', blik: 'smartphone' };
const SETTLED_LIMIT = 20;
const PAYMENTS_LIMIT = 20;
const fullName = (c) => `${c.firstName || ''} ${c.lastName || ''}`.trim();
const pill = (kind, text, ...extra) => h('span', { class: `tz-pay-pill tz-pay-${kind}` }, ...extra, text);

function rateLine(billing, prices, ctx, client) {
    let text;
    if (billing.mode === 'flat' && billing.flat) {
        text = ['Ryczałt · ', h('b', {}, formatZl(billing.flat.amount)), ` za ${billing.flat.period === 'week' ? 'tydzień' : 'miesiąc'}`];
    } else if (billing.mode === 'pack' && billing.pack) {
        text = ['Pakiet · ', h('b', {}, `${plural(billing.pack.size, 'trening', 'treningi', 'treningów')} za ${formatZl(billing.pack.price)}`)];
    } else {
        text = ['Za godzinę · ', h('b', {}, formatZl(clientRate(billing, prices))), ` (${billing.rate != null ? 'własna stawka' : 'cennik ogólny'})`];
    }
    return h('div', { class: 'tz-pay-rateline' }, icon('wallet'), h('span', { class: 'tz-pay-grow' }, text),
        h('button', { type: 'button', class: 'ghost tz-pay-sm', onclick: () => ctx.show('client-billing', { clientId: client.id }) }, 'Zmień'));
}

async function renderPayments(root, params, ctx) {
    const clientId = params.clientId || '';
    const first = loadClientPayments(ctx, clientId);
    if (!first.client) { ctx.show('clients', {}, { reset: true }); return; }
    if (!first.billing) { ctx.show('client-billing', { clientId }); return; }
    try { await syncClient(ctx, clientId); } catch (e) { console.error('[Strefa trenera] synchronizacja płatności:', e && e.message); }
    if (!root.isConnected) return;

    const sel = new Set();
    let showAll = false;
    let showAllPays = false;
    const today = toIso(new Date());

    // Ołówek: zmiana kwoty, zniżka, gratis, godziny i usunięcie pozycji. Wołają go „Zmień kwotę” przy
    // otwartej pozycji, dotknięcie rozliczonej pozycji bez opłaty i wiersze karty pakietu.
    async function onEditCharge(c) {
        const d = loadClientPayments(ctx, clientId);
        const fresh = d.charges.find((x) => x.id === c.id);
        if (!fresh || fresh.deleted) { paint(); return; }
        if (await editSheet(ctx, { client: d.client, charge: fresh })) refresh();
    }

    async function onAdd() {
        const d = loadClientPayments(ctx, clientId);
        if (await addSheet(ctx, { client: d.client })) refresh();
    }

    // Po zapisie albo cofnięciu: czyścimy zaznaczenie i rysujemy ekran z sejfu.
    function refresh() { sel.clear(); if (root.isConnected) paint(); }

    // Zwraca usuniętą wpłatę albo null, gdy jej już nie było (świeży odczyt w kolejce).
    async function removePayment(find) {
        return enqueue(async () => {
            const p = find(loadClientPayments(ctx, clientId));
            if (!p || !ctx.vault.get(p.id)) return null;
            await ctx.vault.remove(p.id);
            // Zwolniona kwota i cudza nadpłata od razu pokrywają otwarte pozycje (bez syncClient: jesteśmy w kolejce).
            const d = loadClientPayments(ctx, clientId);
            const changed = applyCreditToOpen(d.charges, d.payments);
            if (changed.length) await saveRecords(ctx, changed);
            return p;
        });
    }

    function saved(pay) {
        if (!pay) { if (root.isConnected) paint(); return; } // zamknięty bez zapisu: zaznaczenie zostaje
        refresh();
        ctx.toast(`Zapisano wpłatę ${formatZl(pay.amount)}.`, {
            action: {
                label: 'Cofnij',
                onClick: () => undoPayment((d) => d.payments.find((p) => p.id === pay.id)),
            },
        });
    }

    const openRow = (c, d) => {
        const on = sel.has(c.id);
        const paid = paidOf(c.id, d.payments);
        const due = dueLabel(c.due, today);
        const toggle = h('button', { type: 'button', class: 'tz-pay-selpart', role: 'checkbox', 'aria-checked': String(on), dataset: { id: c.id } },
            h('span', { class: 'tz-pay-box' }, icon('check')),
            h('span', { class: 'tz-pay-what' }, h('b', {}, chargeTitle(c)), h('small', {}, chargeSub(c))));
        toggle.addEventListener('click', () => {
            if (sel.has(c.id)) sel.delete(c.id); else sel.add(c.id);
            paint(c.id);
        });
        return h('div', { class: `tz-pay-it${on ? ' tz-pay-on' : ''}` }, toggle,
            h('button', { type: 'button', class: 'tz-pay-amtbtn', 'aria-label': `Zmień kwotę, ${formatZl(remaining(c, d.payments))}`, onclick: () => onEditCharge(c) },
                h('span', { class: 'tz-pay-amt' },
                    h('b', {}, formatZl(remaining(c, d.payments))),
                    c.base !== c.amount ? h('small', { class: 'mut' }, h('s', {}, formatZl(c.base))) : null,
                    paid > 0 ? h('small', { class: 'mut' }, `zapłacone ${formatZl(paid)} z ${formatZl(c.amount)}`) : null,
                    pill(due.kind, due.text)),
                icon('pencil')));
    };

    const settledRow = (c, d) => {
        const free = c.amount === 0;
        const last = free ? null : lastPaymentFor(c.id, d.payments);
        const sub = `${chargeSub(c)}${last ? ` · zapłacone ${dm(last.date)}` : ''}`;
        const badge = free ? pill('soon', 'bez opłaty')
            : last ? pill('ok', FORMS[last.form] || '', icon(FORM_ICONS[last.form] || 'check')) : null;
        return h('button', { type: 'button', class: 'tz-pay-it tz-pay-paid', onclick: () => openSettled(c) },
            h('span', { class: 'tz-pay-mark' }, icon(free ? 'minus' : 'check')),
            h('span', { class: 'tz-pay-what' }, h('b', {}, chargeTitle(c)), h('small', {}, sub)),
            h('span', { class: 'tz-pay-amt' },
                h('b', {}, c.base !== c.amount ? [h('s', {}, formatZl(c.base)), ' '] : null, formatZl(c.amount)), badge));
    };

    // Karta „Pakiet”: ile zostało, kropki zużycia, lista treningów z pakietu (wiersz otwiera ołówek).
    function packSection(charges) {
        const { pack, used, size, left } = packUsage(charges);
        const rows = used.map((u, k) => h('button', { type: 'button', class: 'tz-pay-it tz-pay-paid tz-pay-pk', onclick: () => onEditCharge(u) },
            h('span', { class: 'tz-pay-mark tz-pay-num' }, String(k + 1)),
            h('span', { class: 'tz-pay-what' }, h('b', {}, chargeTitle(u)), h('small', {}, chargeSub(u))))).reverse();
        return h('section', { class: 'card tz-stack tz-tight' },
            h('div', { class: 'tz-pay-between' }, h('h3', { class: 'hd' }, 'Pakiet'),
                pack ? pill(left <= 1 ? 'today' : 'ok', `zostało ${left} z ${size}`) : null),
            pack ? h('div', { class: 'tz-pay-dots', role: 'img', 'aria-label': `Wykorzystane ${used.length} z ${size}` },
                Array.from({ length: size }, (_, k) => h('i', { class: k < used.length ? 'tz-pay-dot-on' : '' }))) : null,
            pack && left <= 1 ? h('p', { class: 'tz-pay-hint' }, `${left ? 'Został ostatni trening z pakietu.' : 'Pakiet się skończył.'} Następny trening doda nowy pakiet do zapłaty.`) : null,
            rows.length ? h('div', { class: 'tz-pay-list' }, rows) : null,
            h('button', { type: 'button', class: 'ghost tz-pay-wide', onclick: onAdd }, icon('plus'), 'Dopisz trening z pakietu'));
    }

    // Wspólne cofnięcie wpłaty (z rozliczonej pozycji i z karty „Wpłaty”): świeży odczyt w kolejce.
    async function undoPayment(find) {
        let removed;
        try { removed = await removePayment(find); } catch (e) {
            console.error('[Strefa trenera] cofnięcie wpłaty:', e && e.message);
            ctx.toast(SAVE_FAILED);
            return;
        }
        refresh();
        ctx.toast(removed ? `Cofnięto wpłatę ${formatZl(removed.amount)}.` : 'Tej wpłaty już nie ma.');
    }

    async function openSettled(c) {
        if (c.amount === 0) { onEditCharge(c); return; }
        const d = loadClientPayments(ctx, clientId);
        const payId = await settledSheet(ctx, { client: d.client, charge: c, payments: d.payments, charges: d.charges });
        if (!payId) return;
        await undoPayment((fresh) => fresh.payments.find((x) => x.id === payId));
    }

    async function openPayment(p) {
        const d = loadClientPayments(ctx, clientId);
        const fresh = d.payments.find((x) => x.id === p.id);
        if (!fresh) { paint(); return; }
        const res = await paymentSheet(ctx, { payment: fresh, charges: d.charges, payments: d.payments });
        if (res !== 'undo') return;
        await undoPayment((fresh) => fresh.payments.find((x) => x.id === p.id));
    }

    const paymentRow = (p, d) => {
        const { lines, credit } = paymentLines(p, d.charges);
        const n = lines.length;
        const sub = [n ? `na ${n === 1 ? '1 pozycję' : plural(n, 'pozycja', 'pozycje', 'pozycji')}` : '', credit ? `na plus ${formatZl(credit)}` : ''].filter(Boolean).join(' · ');
        return h('button', { type: 'button', class: 'tz-pay-wp', onclick: () => openPayment(p) },
            h('span', { class: 'tz-pay-mark' }, icon(FORM_ICONS[p.form] || 'banknote')),
            h('span', { class: 'tz-pay-what' }, h('b', {}, `${dmy(p.date, today)} · ${FORMS[p.form] || ''}`), sub ? h('small', {}, sub) : null),
            h('span', { class: 'tz-pay-amt' }, h('b', {}, formatZl(p.amount))));
    };

    function paint(focusId) {
        if (!root.isConnected) return; // po blokadzie Strefy sejf jest zamknięty
        const d = loadClientPayments(ctx, clientId);
        const { client, billing, charges, payments, sessions, prices } = d;
        const open = openCharges(charges, payments);
        for (const id of [...sel]) if (!open.some((c) => c.id === id)) sel.delete(id);
        const due = owed(charges, payments);
        const credit = creditOf(payments);
        const status = clientStatus(charges, payments, today);
        const picked = open.filter((c) => sel.has(c.id));
        const pickedSum = picked.reduce((s, c) => s + remaining(c, payments), 0);
        const settled = settledCharges(charges, payments);
        const shown = showAll ? settled : settled.slice(0, SETTLED_LIMIT);

        const top = h('section', { class: 'card tz-stack' },
            h('h2', { class: 'hd' }, 'Płatności'),
            h('p', { class: 'sub' }, fullName(client)),
            h('div', { class: 'tz-pay-between' },
                h('div', { class: 'tz-stack tz-tight' },
                    h('p', { class: 'mut' }, 'Do zapłaty'),
                    h('div', { class: 'tz-pay-big' }, formatZl(due)),
                    h('p', { class: 'sub' }, `${plural(open.length, 'pozycja', 'pozycje', 'pozycji')}${credit ? ` · na plus ${formatZl(credit)}` : ''}`)),
                h('span', { class: `tz-pay-pill tz-pay-status tz-pay-${status.kind === 'credit' ? 'ok' : status.kind}` }, status.text)),
            rateLine(billing, prices, ctx, client),
            h('button', { type: 'button', class: 'btn tz-pay-wide', onclick: async () => saved(await receiveSheet(ctx, { client, charges, payments })) },
                icon('banknote'), 'Przyjmij wpłatę'),
            due > 0 ? h('button', { type: 'button', class: 'ghost tz-pay-wide', onclick: () => {
                const fresh = loadClientPayments(ctx, clientId);
                const settings = ctx.vault.list('trainer_settings')[0] || {};
                reminderSheet(ctx, { client: fresh.client, charges: fresh.charges, payments: fresh.payments, remind: priceList(settings).remind });
            } }, icon('send'), 'Przypomnij') : null);

        let flatNote = null;
        if (billing.mode === 'flat') {
            const info = flatMonthInfo(sessions, prices, today);
            flatNote = h('div', { class: 'tz-pay-incl' }, icon('calendar'),
                h('span', {}, `W ${info.monthLoc}: ${plural(info.n, 'trening', 'treningi', 'treningów')} · ${formatHours(info.hours)} w ryczałcie. Treningi nie tworzą osobnych opłat.`));
        }
        const packCard = billing.mode === 'pack' ? packSection(charges) : null;
        const allOn = open.length > 0 && picked.length === open.length;
        const list = h('section', { class: 'card tz-stack tz-tight' },
            h('div', { class: 'tz-pay-between' }, h('h3', { class: 'hd' }, 'Do zapłaty'),
                open.length > 1 ? h('button', { type: 'button', class: 'ghost tz-pay-sm', onclick: () => {
                    if (allOn) sel.clear(); else open.forEach((c) => sel.add(c.id));
                    paint();
                } }, allOn ? 'Odznacz' : 'Zaznacz wszystkie') : null),
            flatNote,
            open.length ? h('div', { class: 'tz-pay-list' }, open.map((c) => openRow(c, d))) : h('p', { class: 'mut tz-pay-empty' }, 'Wszystko zapłacone.'),
            billing.mode === 'hour' ? h('button', { type: 'button', class: 'ghost tz-pay-wide', onclick: onAdd }, icon('plus'), 'Dopisz trening albo odwołanie') : null,
            open.length ? h('p', { class: 'mut' }, 'Kółko zaznacza do wpłaty. Ołówek przy kwocie: zniżka, gratis albo usunięcie.') : null);

        const bar = picked.length ? h('div', { class: 'tz-pay-selbar' },
            h('span', { class: 'tz-pay-grow' }, `${plural(picked.length, 'zaznaczona', 'zaznaczone', 'zaznaczonych')} · `, h('b', {}, formatZl(pickedSum))),
            h('button', { type: 'button', class: 'btn', onclick: async () => saved(await paySheet(ctx, { client, items: picked, payments })) },
                icon('check'), 'Zapłacone')) : null;

        const done = settled.length ? h('section', { class: 'card tz-stack tz-tight' },
            h('h3', { class: 'hd' }, 'Rozliczone'),
            h('div', { class: 'tz-pay-list' }, shown.map((c) => settledRow(c, d))),
            settled.length > shown.length ? h('button', { type: 'button', class: 'ghost tz-pay-wide', onclick: () => { showAll = true; paint(); } }, 'Pokaż wszystkie') : null) : null;

        const history = paymentsNewestFirst(payments);
        const shownPays = showAllPays ? history : history.slice(0, PAYMENTS_LIMIT);
        const pays = history.length ? h('section', { class: 'card tz-stack tz-tight' },
            h('h3', { class: 'hd' }, 'Wpłaty'),
            h('div', { class: 'tz-pay-list' }, shownPays.map((p) => paymentRow(p, d))),
            history.length > shownPays.length ? h('button', { type: 'button', class: 'ghost tz-pay-wide', onclick: () => { showAllPays = true; paint(); } }, 'Pokaż wszystkie') : null) : null;

        const main = root.closest('.tz-main');
        const top0 = main ? main.scrollTop : 0;
        root.replaceChildren(...[top, packCard, list, bar, done, pays].filter(Boolean));
        if (main) main.scrollTop = top0;
        if (focusId) root.querySelector(`[data-id="${focusId}"]`)?.focus();
    }

    paint();
}

export function registerPaymentsScreen(register) {
    register('client-payments', renderPayments);
}
