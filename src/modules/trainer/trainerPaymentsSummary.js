// Płatności trenera: zestawienia wszystkich klientów, podsumowanie miesiąca i teksty (czysta logika).
// Wejście: data = { clients, billings, charges, payments, sessions, prices } (rekordy wszystkich klientów,
// pozycje także usunięte). „Dziś” przychodzi z zewnątrz.
import { plural } from './trainerModel.js';
import { addDays, mondayOf, parseDate } from './trainerPlan.js';
import {
    DEFAULT_PRICES, MONTHS, MONTHS_LOC, clientRate, clientStatus, creditOf, chargeTitle, chargeWhen, dueLabel,
    formatHours, formatZl, hoursFromSeconds, normalizeRemind, openCharges, owed as owedOf, packUsage, paidOf,
    paymentsNewestFirst, periodOf, remaining,
} from './trainerPayments.js';

const cmpText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const sum = (list, pick) => list.reduce((s, x) => s + pick(x), 0);
const live = (charges) => (charges || []).filter((c) => !c.deleted);
const ofClient = (list, id) => (list || []).filter((x) => x.clientId === id);

// ---------- Miesiące ----------

export const monthKey = (iso) => String(iso).slice(0, 7);
const keyParts = (key) => { const [y, m] = key.split('-').map(Number); return { y, m: m - 1 }; };
const keyOf = (y, m) => `${y}-${String(m + 1).padStart(2, '0')}`;

export function shiftMonth(key, delta) {
    const { y, m } = keyParts(key);
    const d = new Date(y, m + delta, 1);
    return keyOf(d.getFullYear(), d.getMonth());
}

export const monthNom = (key) => MONTHS[keyParts(key).m];
export const monthLoc = (key) => MONTHS_LOC[keyParts(key).m];
export function monthLabel(key) {
    const nom = monthNom(key);
    return `${nom[0].toUpperCase()}${nom.slice(1)} ${keyParts(key).y}`;
}

export function firstDataMonth(data) {
    const dates = [...live(data.charges), ...(data.payments || [])].map((x) => x.date).filter(Boolean);
    return dates.length ? monthKey(dates.reduce((a, b) => (b < a ? b : a))) : null;
}

// ---------- Wiersz klienta ----------

// Pakiet klienta: gdy żadnego jeszcze nie kupił, wolne miejsca = rozmiar pakietu z ustawień klienta.
function packLeft(billing, charges) {
    const u = packUsage(charges);
    if (u.pack) return { left: u.left, size: u.size };
    const size = billing?.pack?.size || 0;
    return { left: size, size };
}

const HOW = { hour: 'za godzinę', flat: 'ryczałt', pack: 'pakiet' };
const findBilling = (data, clientId) => (data.billings || []).find((b) => b.clientId === clientId) || null;

function flatMonthName(open, today) {
    const flat = open.find((c) => c.type === 'flat');
    return monthNom(monthKey(flat ? flat.date : today));
}

export function clientRow(data, client, today) {
    const billing = findBilling(data, client.id);
    const charges = ofClient(data.charges, client.id);
    const payments = ofClient(data.payments, client.id);
    const open = openCharges(charges, payments);
    const lateDays = open.reduce((max, c) => Math.max(max, dueLabel(c.due, today).days), 0);
    const how = billing ? HOW[billing.mode] || '' : '';
    let sub = '';
    if (billing?.mode === 'hour') {
        const n = open.filter((c) => c.type === 'training' || c.type === 'cancel').length;
        sub = n ? `${plural(n, 'trening', 'treningi', 'treningów')} · ${how}` : how;
    } else if (billing?.mode === 'flat') {
        sub = `${how} · ${flatMonthName(open, today)}`;
    } else if (billing?.mode === 'pack') {
        const u = packLeft(billing, charges);
        sub = `${how} · zostało ${u.left} z ${u.size}`;
    }
    return {
        client, billing, owed: owedOf(charges, payments), credit: creditOf(payments), status: clientStatus(charges, payments, today),
        lateDays: Math.max(0, lateDays), nextDue: open.length ? open[0].due : null, openCount: open.length,
        archived: !!client.archived, how, sub,
    };
}

const byName = (a, b) => (a.client.lastName || '').localeCompare(b.client.lastName || '', 'pl')
    || (a.client.firstName || '').localeCompare(b.client.firstName || '', 'pl');

function allRows(data, today) {
    return (data.clients || [])
        .filter((c) => findBilling(data, c.id) || live(ofClient(data.charges, c.id)).length)
        .map((c) => clientRow(data, c, today))
        .filter((r) => !r.archived || r.owed > 0);
}

const formsOf = (payments) => {
    const forms = { cash: 0, bank: 0, blik: 0 };
    for (const p of payments) if (p.form in forms) forms[p.form] += p.amount;
    return forms;
};

export function overview(data, today, filter) {
    const rows = allRows(data, today);
    const lateOwed = sum(rows, (r) => sum(
        openCharges(ofClient(data.charges, r.client.id), ofClient(data.payments, r.client.id)).filter((c) => dueLabel(c.due, today).days > 0),
        (c) => remaining(c, ofClient(data.payments, r.client.id)),
    ));
    const month = (data.payments || []).filter((p) => monthKey(p.date) === monthKey(today));
    const pick = { due: (r) => r.owed > 0, late: (r) => r.lateDays > 0 }[filter] || (() => true);
    return {
        totalOwed: sum(rows, (r) => r.owed), lateOwed, lateClients: rows.filter((r) => r.lateDays > 0).length,
        monthPaid: sum(month, (p) => p.amount), monthPayments: month.length, monthForms: formsOf(month),
        rows: rows.filter(pick).sort((a, b) => b.lateDays - a.lateDays || b.owed - a.owed || byName(a, b)),
        counts: { due: rows.filter((r) => r.owed > 0).length, late: rows.filter((r) => r.lateDays > 0).length, all: rows.length },
    };
}

export function listBadge(data, client, today) {
    const billing = findBilling(data, client.id);
    if (!billing) return null;
    const row = clientRow(data, client, today);
    if (row.owed > 0) {
        const l = dueLabel(row.nextDue, today);
        const amount = formatZl(row.owed);
        if (l.kind === 'late') return { kind: 'late', text: `${amount} · ${plural(l.days, 'dzień', 'dni', 'dni')}` };
        if (l.kind === 'today') return { kind: 'today', text: `${amount} · dziś` };
        const d = parseDate(row.nextDue);
        return { kind: 'soon', text: `${amount} · do ${d.getDate()}.${d.getMonth() + 1}` };
    }
    if (row.credit > 0) return { kind: 'ok', text: `na plus ${formatZl(row.credit)}` };
    if (billing.mode === 'pack') return { kind: 'ok', text: `pakiet · zostało ${packLeft(billing, ofClient(data.charges, client.id)).left}` };
    return { kind: 'ok', text: 'rozliczony' };
}

export function listCard(data, today) {
    const ov = overview(data, today, 'all');
    return {
        show: (data.clients || []).some((c) => findBilling(data, c.id)),
        totalOwed: ov.totalOwed, lateClients: ov.lateClients,
    };
}

// ---------- Podsumowanie miesiąca ----------

// Treningi miesiąca: pozycje „training” (także z pakietu) i sesje ryczałtowe: zakończone, bez żadnej pozycji,
// gdy klient ma nieusuniętą pozycję ryczałtu, której okres (tydzień albo miesiąc) obejmuje dzień sesji.
function trainingsOf(data, key) {
    const prices = data.prices || DEFAULT_PRICES;
    const items = live(data.charges)
        .filter((c) => c.type === 'training' && monthKey(c.date) === key)
        .map((c) => ({ clientId: c.clientId, date: c.date, hours: Number(c.hours) || 0 }));
    const known = new Set((data.charges || []).filter((c) => c.sessionId != null).map((c) => c.sessionId));
    const covers = (s) => live(data.charges).some((c) => {
        if (c.type !== 'flat' || c.clientId !== s.clientId) return false;
        const p = periodOf(c.date, /W/.test(c.period || '') ? 'week' : 'month');
        return s.date >= p.start && s.date <= p.end;
    });
    for (const s of data.sessions || []) {
        if (s.status === 'zakonczona' && monthKey(s.date) === key && !known.has(s.id) && covers(s)) {
            items.push({ clientId: s.clientId, date: s.date, hours: hoursFromSeconds(s.durationSec, prices.hoursMode) });
        }
    }
    return items;
}

const dueOfMonth = (data, key) => live(data.charges).filter((c) => monthKey(c.date) === key);
const paidOfCharge = (c, payments) => Math.min(paidOf(c.id, payments), c.amount);

function weeksOf(key, items) {
    const { y, m } = keyParts(key);
    const last = new Date(y, m + 1, 0).getDate();
    const first = `${key}-01`;
    const end = `${key}-${String(last).padStart(2, '0')}`;
    const weeks = [];
    for (let start = mondayOf(first); start <= end; start = addDays(start, 7)) {
        const from = start < first ? first : start;
        const stop = addDays(start, 6) > end ? end : addDays(start, 6);
        const a = parseDate(from).getDate();
        const b = parseDate(stop).getDate();
        weeks.push({
            label: a === b ? String(a) : `${a}–${b}`,
            hours: sum(items.filter((i) => i.date >= from && i.date <= stop), (i) => i.hours),
        });
    }
    return weeks;
}

function howOf(data, clientId, prices, charges) {
    const billing = findBilling(data, clientId);
    if (billing?.mode === 'flat') return 'ryczałt';
    if (billing?.mode === 'pack') {
        const packs = live(charges).filter((c) => c.type === 'pack').sort((a, b) => cmpText(a.date, b.date) || cmpText(String(a.createdAt ?? ''), String(b.createdAt ?? '')));
        const size = packs.length ? packs[packs.length - 1].size : billing.pack?.size;
        return size ? `pakiet ${size}` : 'pakiet';
    }
    return `${formatZl(clientRate(billing, prices))}/h`;
}

export function monthSummary(data, key, today) {
    const prices = data.prices || DEFAULT_PRICES;
    const payments = data.payments || [];
    const charges = dueOfMonth(data, key);
    const due = sum(charges, (c) => c.amount);
    const paid = sum(charges, (c) => paidOfCharge(c, payments));
    const items = trainingsOf(data, key);
    const hours = sum(items, (i) => i.hours);
    const finished = key < monthKey(today);
    const prevKey = shiftMonth(key, -1);
    const prevDue = sum(dueOfMonth(data, prevKey), (c) => c.amount);
    const prevItems = finished ? trainingsOf(data, prevKey) : null;
    const first = firstDataMonth(data);
    const ids = [...new Set([...charges.map((c) => c.clientId), ...items.map((i) => i.clientId)])];
    const rows = ids
        .map((id) => ({ client: (data.clients || []).find((c) => c.id === id), id }))
        .filter((x) => x.client)
        .map(({ client, id }) => {
            const mine = charges.filter((c) => c.clientId === id);
            const its = items.filter((i) => i.clientId === id);
            return {
                client, trainings: its.length, hours: sum(its, (i) => i.hours), how: howOf(data, id, prices, ofClient(data.charges, id)), mode: findBilling(data, id)?.mode || null,
                due: sum(mine, (c) => c.amount), paid: sum(mine, (c) => paidOfCharge(c, payments)),
            };
        })
        .sort((a, b) => b.due - a.due);
    const forms = formsOf(payments.filter((p) => monthKey(p.date) === key));
    const next = shiftMonth(key, 1);
    return {
        key, label: monthLabel(key), due, paid, left: due - paid, prevDue,
        deltaDue: finished && prevDue > 0 ? Math.round(((due - prevDue) / prevDue) * 100) : null,
        trainings: items.length, hours, prevTrainings: prevItems ? prevItems.length : null,
        prevHours: prevItems ? sum(prevItems, (i) => i.hours) : null,
        clients: new Set(charges.map((c) => c.clientId)).size, avgPerHour: hours > 0 ? Math.round(due / hours) : null,
        weeks: weeksOf(key, items), forms, formsTotal: forms.cash + forms.bank + forms.blik, rows, finished,
        prev: first && prevKey >= first ? prevKey : null, next: next <= monthKey(today) ? next : null,
    };
}

// Wpłaty z danego miesiąca od wszystkich klientów (także z archiwum), od najnowszej;
// credit = część wpłaty, która nie trafiła do żadnej pozycji („na plus”).
export function monthPayments(data, key) {
    const mine = (data.payments || []).filter((p) => monthKey(p.date) === key);
    return paymentsNewestFirst(mine)
        .map((payment) => ({
            payment, client: (data.clients || []).find((c) => c.id === payment.clientId) || null, credit: Math.max(0, payment.amount - sum(payment.allocations || [], (a) => a.amount)),
        }))
        .filter((x) => x.client);
}

// ---------- Teksty ----------

export function summaryShareText(s) {
    const lines = [
        `Podsumowanie: ${s.label}`,
        `Należne za treningi: ${formatZl(s.due)}`,
        `Zapłacone: ${formatZl(s.paid)}`,
        `Zostało: ${formatZl(s.left)}`,
        `Treningi: ${s.trainings}, godziny: ${formatHours(s.hours)}`,
        `Wpłaty: gotówka ${formatZl(s.forms.cash)}, przelew ${formatZl(s.forms.bank)}, BLIK ${formatZl(s.forms.blik)}`,
    ];
    if (s.rows.length) {
        lines.push('', 'Klienci:');
        for (const r of s.rows) lines.push(`• ${r.client.firstName} ${r.client.lastName}: należne ${formatZl(r.due)}, zapłacone ${formatZl(r.paid)}`);
    }
    return lines.join('\n');
}

export function reminderText({ client, charges, payments, remind }) {
    const r = normalizeRemind(remind);
    const open = openCharges(charges, payments);
    const pay = [r.blikPhone && `BLIK na telefon: ${r.blikPhone}`, r.account && `Przelew: ${r.account}`].filter(Boolean);
    return [
        `Cześć ${client.firstName}!`,
        'Przypominam o płatności za treningi:',
        ...open.map((c) => `• ${chargeWhen(c)}: ${chargeTitle(c).toLowerCase()}, ${formatZl(remaining(c, payments))}`),
        `Razem: ${formatZl(owedOf(charges, payments))}.`,
        '',
        ...(pay.length ? [...pay, ''] : []),
        'Dzięki!',
        r.signature,
    ].join('\n');
}

export const smsHref = (phone, text) => {
    const p = String(phone ?? '').replace(/\s/g, '');
    return p ? `sms:${p}?&body=${encodeURIComponent(text)}` : null;
};

export const mailHref = (email, text) => {
    const e = String(email ?? '').trim();
    return e ? `mailto:${e}?subject=${encodeURIComponent('Płatność za treningi')}&body=${encodeURIComponent(text)}` : null;
};
