// Płatności trenera: czysta logika rachunków (bez DOM, sejfu i Date.now()).
// Kwoty w groszach. „Dziś” i generator id przychodzą z zewnątrz.
import { toIso, parseDate, addDays, mondayOf } from './trainerPlan.js';
import { plural } from './trainerModel.js';

export const DEFAULT_PRICES = {
    hourRate: 15000, dueDays: 0, hoursMode: 'session', packs: [], cancelHours: 24, cancelFee: 'full',
    remind: { blikPhone: '', account: '', signature: 'Twój trener' },
};

const MAX_GROSZE = 10_000_000;
const isInt = (n) => Number.isInteger(n);

// Dane do przypomnień: przycięte napisy, w razie braku wartości domyślne.
export function normalizeRemind(remind) {
    const r = remind && typeof remind === 'object' ? remind : {};
    const text = (v, fallback) => (typeof v === 'string' && v.trim() ? v.trim() : fallback);
    return {
        blikPhone: text(r.blikPhone, ''),
        account: text(r.account, ''),
        signature: text(r.signature, DEFAULT_PRICES.remind.signature),
    };
}

export function priceList(settings) {
    const b = settings?.billing && typeof settings.billing === 'object' ? settings.billing : {};
    const d = DEFAULT_PRICES;
    const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
    const packs = (Array.isArray(b.packs) ? b.packs : [])
        .filter((p) => p && isInt(p.size) && p.size >= 1 && p.size <= 100 && isInt(p.price) && p.price > 0)
        .map((p) => ({ size: p.size, price: p.price }));
    const prices = {
        hourRate: isInt(b.hourRate) && b.hourRate > 0 ? b.hourRate : d.hourRate,
        dueDays: pick(b.dueDays, [0, 7, 14], d.dueDays),
        hoursMode: pick(b.hoursMode, ['session', 'fixed'], d.hoursMode),
        packs,
        cancelHours: pick(b.cancelHours, [12, 24, 48], d.cancelHours),
        cancelFee: pick(b.cancelFee, ['full', 'half', 'free'], d.cancelFee),
        remind: normalizeRemind(b.remind),
    };
    return prices;
}

// ---------- Format i odczyt kwot ----------

export function formatZl(grosze) {
    const g = Math.round(Number(grosze) || 0);
    const sign = g < 0 ? '-' : '';
    const abs = Math.abs(g);
    const zl = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    const gr = abs % 100;
    return `${sign}${zl}${gr ? `,${String(gr).padStart(2, '0')}` : ''} zł`;
}

export function parseZl(text) {
    const s = String(text ?? '').replace(/[\s ]/g, '');
    const m = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(s);
    if (!m) return null;
    const grosze = Number(m[1]) * 100 + Number((m[2] || '').padEnd(2, '0') || 0);
    return grosze > 0 && grosze <= MAX_GROSZE ? grosze : null;
}

export function formatHours(h) {
    return `${String(h).replace('.', ',')} h`;
}

// ---------- Godziny i kwoty ----------

export function hoursFromSeconds(sec, mode) {
    if (mode === 'fixed') return 1;
    return Math.max(0.5, Math.round((Number(sec) || 0) / 1800) / 2);
}

export const clientRate = (billing, prices) => billing?.rate ?? prices.hourRate;
export const chargeAmount = (hours, rate) => Math.round(hours * rate);

export function cancelAmount(fee, rate) {
    if (fee === 'full') return rate;
    if (fee === 'half') return Math.round(rate / 2);
    return 0;
}

// ---------- Okresy ----------

// Tydzień ISO (od poniedziałku, rok ISO z czwartku) albo miesiąc kalendarzowy.
export function periodOf(iso, period) {
    const pad = (n) => String(n).padStart(2, '0');
    if (period === 'week') {
        const start = mondayOf(iso);
        const thursday = parseDate(addDays(start, 3));
        const year = thursday.getFullYear();
        const dayOfYear = Math.round((Date.UTC(year, thursday.getMonth(), thursday.getDate()) - Date.UTC(year, 0, 1)) / 86400000);
        return { key: `${year}-W${pad(Math.floor(dayOfYear / 7) + 1)}`, start, end: addDays(start, 6) };
    }
    const d = parseDate(iso);
    const y = d.getFullYear();
    const mo = d.getMonth();
    return {
        key: `${y}-${pad(mo + 1)}`,
        start: toIso(new Date(y, mo, 1)),
        end: toIso(new Date(y, mo + 1, 0)),
    };
}

// ---------- Pakiet ----------

const byDateThenCreated = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.createdAt ?? '').localeCompare(String(b.createdAt ?? '')));

export function packUsage(charges) {
    const live = (charges || []).filter((c) => !c.deleted);
    const packs = live.filter((c) => c.type === 'pack').sort(byDateThenCreated);
    if (!packs.length) return { pack: null, used: [], size: 0, left: 0 };
    const usedOf = (p) => live.filter((c) => (c.type === 'training' || c.type === 'cancel') && c.packId === p.id);
    for (const pack of packs) {
        const used = usedOf(pack);
        if (used.length < pack.size) return { pack, used, size: pack.size, left: pack.size - used.length };
    }
    const last = packs[packs.length - 1];
    return { pack: last, used: usedOf(last), size: last.size, left: 0 };
}

// ---------- Nowe pozycje ----------

function baseCharge({ billing, type, date, due, amount, hours = null, rate = null, note = '', sessionId = null, minutes = null, packId = null, size = null, period = null, newId, now }) {
    return {
        id: newId(), kind: 'charge', clientId: billing.clientId, type, date, due, hours, amount, base: amount, rate,
        note, sessionId, minutes, packId, size, period, deleted: false, createdAt: now || new Date().toISOString(),
    };
}

// Zwraca [nowy pakiet?] oraz id pakietu, do którego idzie pozycja (zajmuje miejsce).
function packSlot({ billing, charges, date, newId, now }) {
    const usage = packUsage(charges);
    if (usage.left > 0) return { fresh: [], packId: usage.pack.id };
    const spec = billing.pack;
    if (!spec) return { fresh: [], packId: null };
    const pack = baseCharge({ billing, type: 'pack', date, due: date, amount: spec.price, size: spec.size, newId, now });
    return { fresh: [pack], packId: pack.id };
}

export function newTrainingCharges({ billing, charges, prices, date, hours, newId, sessionId = null, minutes = null, now }) {
    if (billing.mode === 'pack') {
        const { fresh, packId } = packSlot({ billing, charges, date, newId, now });
        const training = baseCharge({ billing, type: 'training', date, due: date, amount: 0, hours, sessionId, minutes, packId, newId, now });
        return [...fresh, training];
    }
    if (billing.mode !== 'hour') return [];
    const rate = clientRate(billing, prices);
    return [baseCharge({
        billing, type: 'training', date, due: addDays(date, prices.dueDays), amount: chargeAmount(hours, rate),
        hours, rate, sessionId, minutes, newId, now,
    })];
}

const CANCEL_NOTES = {
    full: 'odwołany za późno',
    half: 'odwołany za późno, połowa ceny',
    free: 'odwołany wcześniej',
    pack: 'odwołany za późno, z pakietu',
};

export function newCancelCharges({ billing, charges, prices, date, fee, newId, now }) {
    const note = CANCEL_NOTES[fee] ?? CANCEL_NOTES.free;
    if (fee === 'pack') {
        const { fresh, packId } = packSlot({ billing, charges, date, newId, now });
        return [...fresh, baseCharge({ billing, type: 'cancel', date, due: date, amount: 0, note, packId, newId, now })];
    }
    const rate = clientRate(billing, prices);
    return [baseCharge({
        billing, type: 'cancel', date, due: addDays(date, prices.dueDays), amount: cancelAmount(fee, rate),
        rate, note, newId, now,
    })];
}

export function nextPeriodStart(start, period) {
    if (period === 'week') return addDays(start, 7);
    const d = parseDate(start);
    return toIso(new Date(d.getFullYear(), d.getMonth() + 1, 1));
}

// skipFlat: nie zakładaj nowych pozycji ryczałtu (np. klient w archiwum); sesje liczą się jak zawsze.
export function syncCharges({ billing, sessions, charges, prices, today, newId, now, skipFlat }) {
    if (!billing) return [];
    const created = [];
    const all = [...(charges || [])];
    const add = (list) => { created.push(...list); all.push(...list); };

    if (billing.mode === 'flat') {
        const flat = billing.flat;
        if (skipFlat || !flat || !parseDate(flat.from)) return [];
        const have = new Set(all.filter((c) => c.type === 'flat').map((c) => c.period));
        const last = periodOf(today, flat.period).start;
        for (let start = periodOf(flat.from, flat.period).start; start <= last; start = nextPeriodStart(start, flat.period)) {
            const key = periodOf(start, flat.period).key;
            if (have.has(key)) continue;
            add([baseCharge({ billing, type: 'flat', date: start, due: addDays(start, 7), amount: flat.amount, period: key, newId, now })]);
        }
        return created;
    }

    // Sesje sprzed zmiany sposobu rozliczania (modeSince) nie dostają pozycji wstecz.
    const from = billing.modeSince && billing.modeSince > billing.since ? billing.modeSince : billing.since;
    const known = new Set(all.filter((c) => c.sessionId != null).map((c) => c.sessionId));
    const todo = (sessions || [])
        .filter((s) => s.status === 'zakonczona' && s.clientId === billing.clientId && s.date >= from && !known.has(s.id))
        .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.startedAt ?? '').localeCompare(String(b.startedAt ?? ''))));
    for (const s of todo) {
        add(newTrainingCharges({
            billing, charges: all, prices, date: s.date, hours: hoursFromSeconds(s.durationSec, prices.hoursMode),
            newId, sessionId: s.id, minutes: Math.round((s.durationSec || 0) / 60), now,
        }));
    }
    return created;
}

// ---------- Wpłaty i przydziały ----------
// Wpłata: { id, kind:'payment', clientId, date, amount, form, allocations:[{chargeId, amount}], createdAt }.
// Funkcje dostają wpłaty i pozycje jednego klienta; nic nie zmieniają w argumentach.

export const FORMS = { cash: 'Gotówka', bank: 'Przelew', blik: 'BLIK' };

const cmpText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const sumAlloc = (p) => (p.allocations || []).reduce((s, a) => s + a.amount, 0);
const paymentOrder = (a, b) => cmpText(a.date, b.date) || cmpText(String(a.createdAt ?? ''), String(b.createdAt ?? ''));
const dueOrder = (a, b) => cmpText(a.due ?? '', b.due ?? '') || cmpText(a.date, b.date) || cmpText(String(a.createdAt ?? ''), String(b.createdAt ?? ''));

export function paidOf(chargeId, payments) {
    let sum = 0;
    for (const p of payments || []) for (const a of p.allocations || []) if (a.chargeId === chargeId) sum += a.amount;
    return sum;
}

export const remaining = (charge, payments) => Math.max(0, charge.amount - paidOf(charge.id, payments));
export const isOpen = (charge, payments) => !charge.deleted && remaining(charge, payments) > 0;
export const openCharges = (charges, payments) => (charges || []).filter((c) => isOpen(c, payments)).sort(dueOrder);

export function settledCharges(charges, payments) {
    return (charges || [])
        .filter((c) => !c.deleted && !isOpen(c, payments) && !c.packId)
        .sort((a, b) => cmpText(b.date, a.date) || cmpText(String(b.createdAt ?? ''), String(a.createdAt ?? '')));
}

export const owed = (charges, payments) => openCharges(charges, payments).reduce((s, c) => s + remaining(c, payments), 0);

export const creditOf = (payments) => Math.max(0, (payments || []).reduce((s, p) => s + p.amount - sumAlloc(p), 0));

export function allocateFifo(open, amount, payments) {
    let left = Math.max(0, Math.round(amount) || 0);
    const allocations = [];
    for (const c of [...open].sort(dueOrder)) {
        if (left <= 0) break;
        const take = Math.min(remaining(c, payments), left);
        if (take > 0) { allocations.push({ chargeId: c.id, amount: take }); left -= take; }
    }
    return { allocations, credit: left };
}

function newPayment({ clientId, date, amount, form, allocations, newId, now }) {
    return { id: newId(), kind: 'payment', clientId, date, amount, form, allocations, createdAt: now || new Date().toISOString() };
}

export function payCharges(selected, payments, { date, form, newId, now }) {
    const allocations = selected
        .map((c) => ({ chargeId: c.id, amount: remaining(c, payments) }))
        .filter((a) => a.amount > 0);
    const amount = allocations.reduce((s, a) => s + a.amount, 0);
    return newPayment({ clientId: selected[0]?.clientId ?? null, date, amount, form, allocations, newId, now });
}

export function receivePayment(charges, payments, { amount, date, form, newId, now, clientId }) {
    const { allocations } = allocateFifo(openCharges(charges, payments), amount, payments);
    return newPayment({
        clientId: clientId ?? charges?.[0]?.clientId ?? payments?.[0]?.clientId ?? null,
        date, amount, form, allocations, newId, now,
    });
}

// Wolna kwota wpłat (od najstarszej wpłaty) pokrywa podane pozycje po kolei. Zwraca zmienione wpłaty.
function spendCredit(list, payments, needOf) {
    const work = new Map();
    const sorted = [...(payments || [])].sort(paymentOrder);
    const free = new Map(sorted.map((p) => [p.id, p.amount - sumAlloc(p)]));
    for (const c of list) {
        let need = needOf(c);
        if (!(need > 0)) continue;
        for (const p of sorted) {
            if (need <= 0) break;
            const room = free.get(p.id);
            if (!(room > 0)) continue;
            const take = Math.min(room, need);
            const cur = work.get(p.id) || { ...p, allocations: (p.allocations || []).map((a) => ({ ...a })) };
            const hit = cur.allocations.find((a) => a.chargeId === c.id);
            if (hit) hit.amount += take; else cur.allocations.push({ chargeId: c.id, amount: take });
            work.set(p.id, cur);
            free.set(p.id, room - take);
            need -= take;
        }
    }
    return [...work.values()];
}

// Nadpłata pokrywa nowe pozycje (całą kwotę).
export function applyCredit(newCharges, charges, payments) {
    return spendCredit(newCharges || [], payments, (c) => c.amount);
}

// Nadpłata pokrywa wszystkie otwarte pozycje od najstarszego terminu, według tego, co zostało do zapłaty.
export function applyCreditToOpen(charges, payments) {
    return spendCredit(openCharges(charges, payments), payments, (c) => remaining(c, payments));
}

// Po zmianie albo usunięciu pozycji: zmienione wpłaty (changed) plus nadpłata na otwarte pozycje.
// Zwraca pełną listę wpłat do zapisania.
export function creditAfterChange(charges, payments, changed = []) {
    const pays = (payments || []).map((p) => changed.find((x) => x.id === p.id) || p);
    const byId = new Map(changed.map((p) => [p.id, p]));
    for (const p of applyCreditToOpen(charges, pays)) byId.set(p.id, p);
    return [...byId.values()];
}

export function changeCharge(charge, { amount, hours, note, reason }, payments) {
    const hoursChanged = hours !== undefined && hours !== charge.hours;
    const base = hoursChanged ? chargeAmount(hours, charge.rate) : charge.base;
    const next = {
        ...charge,
        amount: amount ?? (hoursChanged ? base : charge.amount),
        base,
        hours: hours !== undefined ? hours : charge.hours,
        note: note !== undefined ? note : charge.note,
        ...(reason !== undefined ? { reason } : {}),
    };
    let excess = paidOf(charge.id, payments) - next.amount;
    const changed = [];
    if (excess > 0) {
        const newest = (payments || [])
            .filter((p) => (p.allocations || []).some((a) => a.chargeId === charge.id))
            .sort((a, b) => paymentOrder(b, a));
        for (const p of newest) {
            if (excess <= 0) break;
            const mine = p.allocations.find((a) => a.chargeId === charge.id);
            const cut = Math.min(mine.amount, excess);
            excess -= cut;
            changed.push({
                ...p,
                allocations: p.allocations
                    .map((a) => (a.chargeId === charge.id ? { ...a, amount: a.amount - cut } : { ...a }))
                    .filter((a) => a.amount > 0),
            });
        }
    }
    return { charge: next, payments: changed };
}

export function deleteCharge(charge, payments) {
    const changed = (payments || [])
        .filter((p) => (p.allocations || []).some((a) => a.chargeId === charge.id))
        .map((p) => ({ ...p, allocations: p.allocations.filter((a) => a.chargeId !== charge.id).map((a) => ({ ...a })) }));
    return { charge: { ...charge, deleted: true }, payments: changed };
}

// Ile pozycji wróci do „do zapłaty” po usunięciu tej wpłaty.
export function undoEffect(payment, charges, payments) {
    const rest = (payments || []).filter((p) => p.id !== payment.id);
    let n = 0;
    for (const a of payment.allocations || []) {
        const c = (charges || []).find((x) => x.id === a.chargeId);
        if (c && !c.deleted && !isOpen(c, payments) && isOpen(c, rest)) n++;
    }
    return n;
}

// Skutek cofnięcia wpłaty po ponownym rozdaniu nadpłaty (tak jak zrobi to ekran):
// reopened = pozycje, które naprawdę zostaną do zapłaty, coveredByCredit = pozycje od razu
// pokryte inną nadpłatą, creditLost = część tej wpłaty, która była „na plus”.
export function undoPreview(payment, charges, payments) {
    const rest = (payments || []).filter((p) => p.id !== payment.id);
    const changed = applyCreditToOpen(charges, rest);
    const after = rest.map((p) => changed.find((x) => x.id === p.id) || p);
    let reopened = 0;
    let coveredByCredit = 0;
    for (const a of payment.allocations || []) {
        const c = (charges || []).find((x) => x.id === a.chargeId);
        if (!c || c.deleted || isOpen(c, payments) || !isOpen(c, rest)) continue;
        if (isOpen(c, after)) reopened++; else coveredByCredit++;
    }
    return { reopened, coveredByCredit, creditLost: Math.max(0, payment.amount - sumAlloc(payment)) };
}

// Zdania o skutku cofnięcia (puste, gdy nic się nie zmienia).
export function undoSentences({ reopened, coveredByCredit, creditLost }) {
    const items = (n) => plural(n, 'pozycja', 'pozycje', 'pozycji');
    const few = (n) => { const a = Math.abs(n); return a % 10 >= 2 && a % 10 <= 4 && !(a % 100 >= 12 && a % 100 <= 14); };
    const out = [];
    if (reopened) out.push(`Do zapłaty ${few(reopened) ? 'wrócą' : 'wróci'} ${items(reopened)}.`);
    if (coveredByCredit) out.push(`Nadpłata od razu pokryje ${coveredByCredit === 1 ? '1 pozycję' : items(coveredByCredit)}.`);
    if (creditLost) out.push(`Zniknie też ${formatZl(creditLost)} na plus.`);
    return out;
}

// Data bez roku (d.m); z rokiem (d.m.rrrr), gdy to nie bieżący rok.
export const dmy = (iso, today) => {
    const d = parseDate(iso);
    return d && today && d.getFullYear() !== parseDate(today).getFullYear() ? `${dm(iso)}.${d.getFullYear()}` : dm(iso);
};

export function lastPaymentFor(chargeId, payments) {
    const list = (payments || []).filter((p) => (p.allocations || []).some((a) => a.chargeId === chargeId && a.amount > 0));
    return list.sort((a, b) => paymentOrder(b, a))[0] || null;
}

// Co pokryła wpłata: pozycje (od najstarszej) z kwotami i część, która została „na plus”.
// Przydział do pozycji, której już nie ma, nie trafia na listę, ale nie zostaje też „na plus”.
export function paymentLines(payment, charges) {
    const lines = [];
    for (const a of payment.allocations || []) {
        const charge = (charges || []).find((c) => c.id === a.chargeId && !c.deleted);
        if (charge && a.amount > 0) lines.push({ charge, amount: a.amount });
    }
    lines.sort((x, y) => dueOrder(x.charge, y.charge));
    return { lines, credit: Math.max(0, payment.amount - sumAlloc(payment)) };
}

// Wpłaty od najnowszej: data malejąco, potem czas zapisu malejąco.
export const paymentsNewestFirst = (payments) => [...(payments || [])].sort((a, b) => paymentOrder(b, a));

// ---------- Terminy i statusy ----------

const dayNumber = (iso) => {
    const d = parseDate(iso);
    return d ? Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000) : NaN;
};
export const dm = (iso) => { const d = parseDate(iso); return `${d.getDate()}.${d.getMonth() + 1}`; };

// days = dziś minus termin (dodatnie: po terminie).
export function dueLabel(due, today) {
    const days = dayNumber(today) - dayNumber(due);
    if (days > 0) return { kind: 'late', days, text: `${plural(days, 'dzień', 'dni', 'dni')} po terminie` };
    if (days === 0) return { kind: 'today', days, text: 'termin dziś' };
    return { kind: 'soon', days, text: `termin ${dm(due)}` };
}

export function clientStatus(charges, payments, today) {
    const open = openCharges(charges, payments);
    if (open.length) {
        const l = dueLabel(open[0].due, today);
        return { kind: l.kind, text: l.kind === 'late' ? `najstarszy ${l.text}` : l.text };
    }
    const credit = creditOf(payments);
    if (credit > 0) return { kind: 'credit', text: `na plus ${formatZl(credit)}` };
    return { kind: 'ok', text: 'rozliczony' };
}

// ---------- Opisy pozycji ----------

const WEEKDAYS = ['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'sb'];
export const MONTHS = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'];
export const MONTHS_LOC = ['styczniu', 'lutym', 'marcu', 'kwietniu', 'maju', 'czerwcu', 'lipcu', 'sierpniu', 'wrześniu', 'październiku', 'listopadzie', 'grudniu'];

const isWeekPeriod = (c) => /-W\d+$/.test(c.period || '');

export function chargeTitle(c) {
    if (c.type === 'cancel') return 'Odwołany trening';
    if (c.type === 'pack') return `Pakiet ${plural(c.size, 'trening', 'treningi', 'treningów')}`;
    if (c.type === 'flat') {
        if (isWeekPeriod(c)) return `Ryczałt · tydzień ${dm(c.date)}–${dm(addDays(c.date, 6))}`;
        return `Ryczałt · ${MONTHS[parseDate(c.date).getMonth()]}`;
    }
    return `Trening ${formatHours(c.hours)}`;
}

export function chargeWhen(c) {
    if (c.type === 'pack') return `kupiony ${dm(c.date)}`;
    if (c.type === 'flat') {
        if (isWeekPeriod(c)) return `${dm(c.date)}–${dm(addDays(c.date, 6))}`;
        const end = periodOf(c.date, 'month').end;
        return `${parseDate(c.date).getDate()}–${dm(end)}`;
    }
    return `${WEEKDAYS[parseDate(c.date).getDay()]} ${dm(c.date)}`;
}

export function chargeSub(c) {
    let sub = chargeWhen(c);
    if (c.type === 'cancel') {
        if (c.note) sub += ` · ${c.note}`;
        if (c.reason) sub += ` · ${c.reason}`;
        return sub;
    }
    if (c.type === 'training') {
        if (c.packId) sub += ' · z pakietu';
        else if (c.sessionId != null) sub += c.minutes != null ? ` · z sesji, ${c.minutes} min` : ' · z sesji';
        else sub += ' · dopisany ręcznie';
    }
    if (c.note && c.amount !== c.base) sub += ` · ${c.note}`;
    return sub;
}

// Ryczałt: ile sesji i godzin w bieżącym miesiącu (sesje jednego klienta).
export function flatMonthInfo(sessions, prices, today) {
    const key = periodOf(today, 'month').key;
    const done = (sessions || []).filter((s) => s.status === 'zakonczona' && periodOf(s.date, 'month').key === key);
    return {
        monthLoc: MONTHS_LOC[parseDate(today).getMonth()],
        n: done.length,
        hours: done.reduce((s, x) => s + hoursFromSeconds(x.durationSec, prices.hoursMode), 0),
    };
}
