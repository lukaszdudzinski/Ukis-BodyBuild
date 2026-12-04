// Płatności trenera: zapis w sejfie. Wszystkie zapisy idą jedną kolejką,
// a rekordy czytamy świeżo już wewnątrz zadania (dwie synchronizacje naraz
// nie mogą obie uznać, że sesja nie ma jeszcze pozycji).
import { toIso } from './trainerPlan.js';
import { priceList, syncCharges, applyCreditToOpen } from './trainerPayments.js';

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

export function syncClient(ctx, clientId, today = toIso(new Date())) {
    return enqueue(async () => {
        const { billing, charges, payments, sessions, prices } = loadClientPayments(ctx, clientId);
        if (!billing) return 0;
        const fresh = syncCharges({ billing, sessions, charges, prices, today, newId });
        if (fresh.length) await saveRecords(ctx, fresh);
        // Nadpłata pokrywa wszystkie otwarte pozycje, także te sprzed tej synchronizacji.
        const changed = applyCreditToOpen([...charges, ...fresh], payments);
        if (changed.length) await saveRecords(ctx, changed);
        return fresh.length;
    });
}
