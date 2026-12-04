// Rozliczanie klienta (trasa client-billing { clientId }): za godzinę, pakiet albo ryczałt.
// Zapis idzie przez kolejkę płatności (enqueue), rekord billing czytamy świeżo wewnątrz zadania.
// Dane do DOM tylko przez h().
import { h, icon } from './dom.js';
import { priceList, formatZl, parseZl, periodOf, nextPeriodStart } from '../trainerPayments.js';
import { enqueue, loadClientPayments, saveRecords, syncClient } from '../trainerPaymentsStore.js';
import { toIso, parseDate } from '../trainerPlan.js';
import { plural } from '../trainerModel.js';

const SAVE_FAILED = 'Nie udało się zapisać. Spróbuj jeszcze raz.';
const fullName = (c) => `${c.firstName || ''} ${c.lastName || ''}`.trim();
const toText = (grosze) => String(grosze / 100).replace('.', ',');
const sizeLabel = (n) => plural(n, 'trening', 'treningi', 'treningów');

const MODES = [
    { id: 'hour', title: 'Za godzinę', sub: 'każdy trening' },
    { id: 'pack', title: 'Pakiet', sub: 'z góry za kilka' },
    { id: 'flat', title: 'Ryczałt', sub: 'kwota za okres' },
];

// Ta sama reguła „few” co w plural(): 2–4, 22–24…, bez 12–14.
const few = (n) => n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14);

let nameSeq = 0;

function renderBilling(root, params, ctx) {
    const { client, billing, charges } = loadClientPayments(ctx, params.clientId || '');
    if (!client) { ctx.show('clients', {}, { reset: true }); return; }
    const prices = priceList(ctx.vault.list('trainer_settings')[0] || null);
    const today = toIso(new Date());
    const packs = prices.packs.slice().sort((a, b) => a.size - b.size);

    // Stan formularza (wartości przeżywają przełączanie trybu).
    const own = billing && billing.pack
        && !packs.some((p) => p.size === billing.pack.size && p.price === billing.pack.price);
    const st = {
        mode: billing ? billing.mode : 'hour',
        ownRate: !!(billing && billing.rate != null),
        rate: billing && billing.rate != null ? toText(billing.rate) : '',
        packChoice: billing && billing.pack ? (own ? 'own' : String(billing.pack.size)) : (packs.length ? String(packs[0].size) : 'own'),
        packSize: billing && billing.pack ? String(billing.pack.size) : '',
        packPrice: billing && billing.pack ? toText(billing.pack.price) : '',
        period: billing && billing.flat ? billing.flat.period : 'month',
        amount: billing && billing.flat ? toText(billing.flat.amount) : '',
        from: billing && billing.flat ? billing.flat.from : '',
    };
    const fromOf = () => st.from || periodOf(today, st.period).start;

    const errors = {};
    const err = (key) => (errors[key] = errors[key] || h('p', { class: 'tz-error', role: 'alert' }));
    const clearErrors = () => Object.values(errors).forEach((e) => { e.textContent = ''; });

    const body = h('div', { class: 'tz-stack' });
    const modeBtns = MODES.map((m) => {
        const b = h('button', { type: 'button', role: 'radio', class: 'tz-pay-seg-btn', 'aria-checked': 'false' }, m.title, h('small', {}, m.sub));
        b.addEventListener('click', () => { st.mode = m.id; clearErrors(); paint(); });
        return b;
    });
    const seg = h('div', { class: 'tz-pay-seg', role: 'radiogroup', 'aria-label': 'Sposób rozliczania' }, modeBtns);

    // Opcja z kropką (radio w grupie `name`).
    const option = (name, value, checked, title, sub, onPick) => {
        const input = h('input', { type: 'radio', name, value, checked });
        input.addEventListener('change', () => { if (input.checked) onPick(); });
        return h('label', { class: 'tz-pay-opt' }, input, h('span', { class: 'tz-pay-dot', 'aria-hidden': 'true' }),
            h('span', { class: 'tz-pay-opt-text' }, h('b', {}, title), h('small', {}, sub)));
    };
    const input = (label, key, mode, errKey) => h('label', { class: 'tz-field' }, h('span', { class: 'sub' }, label),
        h('input', { class: 'in', type: 'text', inputmode: mode, autocomplete: 'off', value: st[key],
            oninput: (e) => { st[key] = e.target.value; errors[errKey] && (errors[errKey].textContent = ''); } }));

    const hourCard = () => {
        const g = `tz-pay-stawka-${++nameSeq}`;
        const cost = h('p', { class: 'mut' });
        const paintCost = () => {
            const r = st.ownRate ? parseZl(st.rate) : prices.hourRate;
            cost.textContent = r ? `Trening 1,5 h kosztuje wtedy ${formatZl(Math.round(r * 1.5))}.` : '';
        };
        paintCost();
        const rateIn = h('label', { class: 'tz-field' }, h('span', { class: 'sub' }, 'Stawka (zł za godzinę)'),
            h('input', { class: 'in', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: st.rate,
                oninput: (e) => { st.rate = e.target.value; err('rate').textContent = ''; paintCost(); } }));
        return h('section', { class: 'card tz-stack tz-pay' },
            h('h3', { class: 'hd' }, 'Cena godziny'),
            option(g, 'list', !st.ownRate, 'Z cennika ogólnego', `${formatZl(prices.hourRate)} za godzinę · zmienia się razem z cennikiem`,
                () => { st.ownRate = false; paint(); }),
            option(g, 'own', st.ownRate, 'Własna stawka', 'tylko dla tego klienta', () => { st.ownRate = true; paint(); }),
            st.ownRate ? rateIn : null, st.ownRate ? err('rate') : null,
            cost);
    };

    const packCard = () => {
        const g = `tz-pay-pakiet-${++nameSeq}`;
        return h('section', { class: 'card tz-stack tz-pay' },
            h('h3', { class: 'hd' }, 'Pakiet'),
            packs.map((p) => option(g, String(p.size), st.packChoice === String(p.size), sizeLabel(p.size),
                `${formatZl(p.price)} · ${formatZl(Math.round(p.price / p.size))} za trening`, () => { st.packChoice = String(p.size); paint(); })),
            option(g, 'own', st.packChoice === 'own', 'Własny pakiet', 'tylko dla tego klienta', () => { st.packChoice = 'own'; paint(); }),
            st.packChoice === 'own' ? h('div', { class: 'tz-stack tz-pay-form' },
                input('Liczba treningów', 'packSize', 'numeric', 'packSize'), err('packSize'),
                input('Cena (zł)', 'packPrice', 'decimal', 'packPrice'), err('packPrice')) : null,
            h('p', { class: 'mut' }, 'Pakiet płaci się z góry. Każda sesja zdejmuje jeden trening. Gdy pakiet się skończy, następny trening doda nowy pakiet do zapłaty.'));
    };

    const flatCard = () => {
        const g = `tz-pay-okres-${++nameSeq}`;
        const chip = (id, label) => {
            const i = h('input', { type: 'radio', name: g, value: id, checked: st.period === id });
            i.addEventListener('change', () => {
                if (!i.checked) return;
                // Zmiana okresu istniejącego ryczałtu: „od” = początek bieżącego okresu (bez pozycji wstecz);
                // powrót do zapisanego okresu przywraca zapisaną datę.
                if (st.period !== id && billing && billing.flat) {
                    st.from = billing.flat.period === id ? billing.flat.from : periodOf(today, id).start;
                }
                st.period = id;
                paint();
            });
            return h('label', { class: 'chip tz-yn' }, i, h('span', {}, label));
        };
        const hint = h('p', { class: 'mut' });
        const paintHint = () => {
            const first = parseDate(fromOf()) ? periodOf(fromOf(), st.period).start : null;
            const current = periodOf(today, st.period).start;
            // Liczymy tylko minione okresy bez pozycji ryczałtu (także usuniętej): tyle naprawdę powstanie.
            const have = new Set(charges.filter((c) => c.type === 'flat').map((c) => c.period));
            let n = 0;
            for (let s = first; s && s < current; s = nextPeriodStart(s, st.period)) {
                if (!have.has(periodOf(s, st.period).key)) n += 1;
            }
            hint.textContent = `Na początku każdego ${st.period === 'week' ? 'tygodnia' : 'miesiąca'} pojawi się jedna pozycja do zapłaty. Treningi w ryczałcie nie tworzą osobnych opłat.${
                n ? ` ${few(n) ? 'Powstaną' : 'Powstanie'} ${plural(n, 'pozycja', 'pozycje', 'pozycji')} do zapłaty za minione okresy.` : ''}`;
        };
        paintHint();
        const date = h('label', { class: 'tz-field' }, h('span', { class: 'sub' }, 'Od kiedy'),
            h('input', { class: 'in', type: 'date', value: fromOf(),
                oninput: (e) => { st.from = e.target.value; err('from').textContent = ''; paintHint(); } }));
        return h('section', { class: 'card tz-stack tz-pay' },
            h('h3', { class: 'hd' }, 'Ryczałt'),
            h('div', { class: 'tz-row', role: 'group', 'aria-label': 'Okres' }, chip('week', 'Za tydzień'), chip('month', 'Za miesiąc')),
            input('Kwota (zł)', 'amount', 'decimal', 'amount'), err('amount'),
            date, err('from'),
            hint);
    };

    const dueText = () => {
        if (st.mode === 'pack') return 'w dniu zakupu pakietu';
        if (st.mode === 'flat') return '7 dni od początku okresu';
        return prices.dueDays ? `${prices.dueDays} dni po treningu` : 'w dniu treningu';
    };

    function paint() {
        modeBtns.forEach((b, i) => b.setAttribute('aria-checked', String(MODES[i].id === st.mode)));
        body.replaceChildren(...[
            st.mode === 'hour' ? hourCard() : st.mode === 'pack' ? packCard() : flatCard(),
            h('section', { class: 'card tz-stack' },
                h('h3', { class: 'hd' }, 'Termin płatności'),
                h('p', { class: 'mut' }, `Teraz: ${dueText()}.`)),
        ].filter(Boolean));
    }

    // Sprawdza pola trybu; zwraca rekord bez since albo null (błędy już pokazane).
    function collect() {
        clearErrors();
        const rec = { kind: 'billing', clientId: client.id, mode: st.mode, rate: null, pack: null, flat: null };
        if (st.mode === 'hour') {
            if (st.ownRate) {
                rec.rate = parseZl(st.rate);
                if (rec.rate === null) { err('rate').textContent = 'Wpisz kwotę, np. 130.'; return null; }
            }
        } else if (st.mode === 'pack') {
            if (st.packChoice === 'own') {
                const raw = st.packSize.trim();
                const size = /^\d+$/.test(raw) ? Number(raw) : NaN;
                const price = parseZl(st.packPrice);
                let bad = false;
                if (!(size >= 1 && size <= 100)) { err('packSize').textContent = 'Wpisz liczbę od 1 do 100.'; bad = true; }
                if (price === null) { err('packPrice').textContent = 'Wpisz kwotę, np. 725.'; bad = true; }
                if (bad) return null;
                rec.pack = { size, price };
            } else {
                const p = packs.find((x) => String(x.size) === st.packChoice) || packs[0];
                rec.pack = { size: p.size, price: p.price };
            }
        } else {
            const amount = parseZl(st.amount);
            const from = fromOf();
            let bad = false;
            if (amount === null) { err('amount').textContent = 'Wpisz kwotę, np. 1200.'; bad = true; }
            if (!parseDate(from)) { err('from').textContent = 'Wybierz datę.'; bad = true; }
            if (bad) return null;
            rec.flat = { period: st.period, amount, from: periodOf(from, st.period).start };
        }
        return rec;
    }

    const save = h('button', { type: 'button', class: 'btn tz-pay-wide' }, icon('check'), 'Zapisz');
    save.addEventListener('click', async () => {
        const rec = collect();
        if (!rec) return;
        save.disabled = true;
        try {
            await enqueue(async () => {
                const fresh = loadClientPayments(ctx, client.id).billing;
                const day = toIso(new Date());
                const since = fresh && fresh.since ? fresh.since : day;
                // modeSince: od tego dnia liczą się sesje po zmianie sposobu rozliczania (bez naliczania wstecz).
                const changed = !fresh || fresh.mode !== rec.mode
                    || (rec.mode === 'flat' && (!fresh.flat || fresh.flat.period !== rec.flat.period));
                const modeSince = changed ? day : (fresh.modeSince ?? null);
                await saveRecords(ctx, [{ ...(fresh || {}), ...rec, since, modeSince }]);
            });
            await syncClient(ctx, client.id);
        } catch (e) {
            console.error('[Strefa trenera] rozliczanie:', e && e.message);
            ctx.toast(SAVE_FAILED);
            save.disabled = false;
            return;
        }
        ctx.show('client-payments', { clientId: client.id });
    });

    paint();
    root.append(h('div', { class: 'tz-stack' },
        h('section', { class: 'card tz-stack' },
            h('h2', { class: 'hd' }, 'Rozliczanie'),
            h('p', { class: 'sub' }, fullName(client)),
            seg),
        body,
        save,
        h('p', { class: 'mut tz-pay-note' }, 'Zmiana działa od następnego treningu. Zapisane kwoty zostają.')));
}

export function registerBillingScreen(register) {
    register('client-billing', renderBilling);
}
