// Płatności trenera: zapis w sejfie. Wszystkie zapisy idą jedną kolejką,
// a rekordy czytamy świeżo już wewnątrz zadania (dwie synchronizacje naraz
// nie mogą obie uznać, że sesja nie ma jeszcze pozycji).
import { toIso } from './trainerPlan.js';
import { priceList, syncCharges, applyCreditToOpen, periodOf } from './trainerPayments.js';

let tail = Promise.resolve();

export function enqueue(fn) {
    const run = tail.then(fn);
    tail = run.catch(() => {});
    return run;
}

export const newId = () => crypto.randomUUID();

export function loadClientPayments(ctx, clientId) {
    const settings = ctx.vault.list('trainer_settings')[0] || null;
    return {
        client: ctx.vault.get(clientId) || null,
        billing: ctx.vault.list('billing', clientId)[0] || null,
        charges: ctx.vault.list('charge', clientId),
        payments: ctx.vault.list('payment', clientId),
        sessions: ctx.vault.list('session', clientId),
        prices: priceList(settings),
    };
}

export async function saveRecords(ctx, records) {
    const saved = [];
    for (const rec of records) saved.push(await ctx.vault.put(rec));
    return saved;
}

// Rekordy płatności wszystkich klientów (także z archiwum) w kształcie dla zestawień.
export function loadAllPayments(ctx) {
    const settings = ctx.vault.list('trainer_settings')[0] || null;
    return {
        clients: ctx.vault.list('client'),
        billings: ctx.vault.list('billing'),
        charges: ctx.vault.list('charge'),
        payments: ctx.vault.list('payment'),
        sessions: ctx.vault.list('session'),
        prices: priceList(settings),
    };
}

// Synchronizacja jednego klienta. Wołana tylko wewnątrz zadania w kolejce.
async function syncOne(ctx, clientId, today) {
    const { client, billing, charges, payments, sessions, prices } = loadClientPayments(ctx, clientId);
    if (!billing) return 0;
    // Klient w archiwum nie dostaje nowych pozycji ryczałtu (sesje nadal się liczą).
    const fresh = syncCharges({ billing, sessions, charges, prices, today, newId, skipFlat: !!client?.archived });
    if (fresh.length) await saveRecords(ctx, fresh);
    // Nadpłata pokrywa wszystkie otwarte pozycje, także te sprzed tej synchronizacji.
    const changed = applyCreditToOpen([...charges, ...fresh], payments);
    if (changed.length) await saveRecords(ctx, changed);
    return fresh.length;
}

export function syncClient(ctx, clientId, today = toIso(new Date())) {
    return enqueue(() => syncOne(ctx, clientId, today));
}

// Jedno zadanie w kolejce dla wszystkich klientów z rozliczeniem; zwraca liczbę nowych pozycji.
export function syncAll(ctx, today = toIso(new Date())) {
    return enqueue(async () => {
        let total = 0;
        for (const billing of ctx.vault.list('billing')) {
            // Błąd jednego klienta nie blokuje pozostałych ani ekranu.
            try { total += await syncOne(ctx, billing.clientId, today); } catch (e) { console.error('Synchronizacja płatności klienta nie powiodła się', e); }
        }
        return total;
    });
}

// Powrót z archiwum: ryczałt liczymy dopiero od bieżącego okresu, bez zaległości za czas
// w archiwum. Istniejące pozycje zostają; inne sposoby rozliczania bez zmian.
export function resumeFlatAfterArchive(ctx, clientId, today = toIso(new Date())) {
    return enqueue(async () => {
        const billing = ctx.vault.list('billing', clientId)[0];
        if (!billing || billing.mode !== 'flat' || !billing.flat) return false;
        const start = periodOf(today, billing.flat.period).start;
        if (!(billing.flat.from < start)) return false;
        await ctx.vault.put({ ...billing, flat: { ...billing.flat, from: start } });
        return true;
    });
}
