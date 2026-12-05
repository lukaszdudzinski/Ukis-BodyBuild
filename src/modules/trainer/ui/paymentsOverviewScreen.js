// Płatności wszystkich klientów (trasa payments): suma do zapłaty, zaległości, wpłaty bieżącego miesiąca z podziałem
// na formy, karta „Podsumowanie miesiąca” i lista klientów z żetonami filtra. Przy otwarciu synchronizujemy pozycje
// wszystkich klientów, potem rysujemy z sejfu; zmiana filtra rysuje z pamięci, bez ponownej synchronizacji.
// Trasa payments-month (podsumowanie miesiąca z udostępnianiem i listą wpłat) jest w tym samym pliku: po jednej
// synchronizacji strzałki zmieniają miesiąc z pamięci.
import { h, icon } from './dom.js';
import { FORMS, dm, formatHours, formatZl, dueLabel } from '../trainerPayments.js';
import { syncAll, loadAllPayments } from '../trainerPaymentsStore.js';
import { overview, monthSummary, monthPayments, summaryShareText, monthKey, monthLoc, monthNom, shiftMonth } from '../trainerPaymentsSummary.js';
import { toIso } from '../trainerPlan.js';
import { initials, plural } from '../trainerModel.js';

const fullName = (c) => `${c.firstName || ''} ${c.lastName || ''}`.trim();
const pill = (kind, text, ...extra) => h('span', { class: `tz-pay-pill tz-pay-${kind}` }, ...extra, text);
const FORM_LINES = [['cash', 'Gotówka'], ['bank', 'Przelew'], ['blik', 'BLIK']];
const EMPTY = { due: 'Nikt nie ma nic do zapłaty.', late: 'Nikt nie jest po terminie.', all: 'Nie ma jeszcze żadnych płatności.' };

// Plakietka statusu wiersza: termin najstarszej otwartej pozycji, saldo na plus albo „rozliczony”.
function statusOf(row, today) {
    if (row.owed > 0) {
        const l = dueLabel(row.nextDue, today);
        return { kind: l.kind, text: l.text };
    }
    if (row.credit > 0) return { kind: 'ok', text: `na plus ${formatZl(row.credit)}` };
    return { kind: 'ok', text: 'rozliczony', check: true };
}

function clientRow(row, ctx, today) {
    const name = `${fullName(row.client)}${row.archived ? ' · archiwum' : ''}`;
    const amount = row.owed > 0 ? formatZl(row.owed) : '—';
    const st = statusOf(row, today);
    return h('button', {
        type: 'button', class: 'tz-client tz-pay-ovrow',
        'aria-label': `${name}, ${row.owed > 0 ? `do zapłaty ${amount}` : 'nic do zapłaty'}, ${st.text}`,
        onclick: () => ctx.show('client-payments', { clientId: row.client.id }),
    },
    h('span', { class: 'tz-avatar', 'aria-hidden': 'true' }, initials(row.client)),
    h('span', { class: 'tz-client-main' }, h('span', { class: 'tz-client-name' }, name), row.sub ? h('small', { class: 'mut' }, row.sub) : null),
    h('span', { class: 'tz-pay-amt' }, h('b', {}, amount), st.check ? pill(st.kind, st.text, icon('check')) : pill(st.kind, st.text)),
    icon('chevron-right'));
}

function formsBlock(forms) {
    const total = forms.cash + forms.bank + forms.blik;
    if (total <= 0) return [];
    const bar = h('div', { class: 'tz-pay-split', 'aria-hidden': 'true' },
        FORM_LINES.filter(([k]) => forms[k] > 0).map(([k]) => {
            const seg = h('i', { class: `tz-pay-f-${k}` });
            seg.style.flexGrow = String(forms[k]);
            return seg;
        }));
    const legend = h('div', { class: 'tz-pay-legend' },
        FORM_LINES.map(([k, label]) => h('span', {}, h('i', { class: `tz-pay-f-${k}`, 'aria-hidden': 'true' }), `${label} ${formatZl(forms[k])}`)));
    return [bar, legend];
}

async function renderOverview(root, params, ctx) {
    try { await syncAll(ctx); } catch (e) { console.error('[Strefa trenera] synchronizacja płatności:', e && e.message); }
    if (!root.isConnected) return; // po blokadzie Strefy sejf jest zamknięty

    const today = toIso(new Date());
    const data = loadAllPayments(ctx);
    const key = monthKey(today);
    const prev = monthSummary(data, shiftMonth(key, -1), today);
    let filter = 'due';

    const listCard = h('section', { class: 'card tz-stack tz-tight' });
    function paintList() {
        const ov = overview(data, today, filter);
        const chip = (id, text, n) => h('button', {
            type: 'button', class: `chip${filter === id ? ' chipon' : ''}`, 'aria-pressed': String(filter === id),
            onclick: () => { filter = id; paintList(); },
        }, `${text} `, h('b', {}, String(n)));
        listCard.replaceChildren(...[
            h('div', { class: 'tz-pay-chips' }, chip('due', 'Do zapłaty', ov.counts.due), chip('late', 'Po terminie', ov.counts.late), chip('all', 'Wszyscy', ov.counts.all)),
            ov.rows.length ? h('div', { class: 'tz-pay-list' }, ov.rows.map((r) => clientRow(r, ctx, today)))
                : h('p', { class: 'mut tz-pay-empty' }, EMPTY[filter]),
        ].filter(Boolean));
    }

    const ov = overview(data, today, 'all');
    const top = h('section', { class: 'card tz-stack' },
        h('h2', { class: 'hd' }, 'Płatności'),
        h('div', { class: 'tz-stack tz-tight' }, h('p', { class: 'mut' }, 'Do zapłaty u wszystkich'), h('div', { class: 'tz-pay-big' }, formatZl(ov.totalOwed))),
        h('div', { class: 'tz-pay-stats' },
            h('div', { class: 'tz-pay-stat tz-pay-late' }, h('span', { class: 'tz-pay-statl' }, 'Po terminie'),
                h('b', { class: 'tz-pay-mid' }, formatZl(ov.lateOwed)), h('span', { class: 'mut' }, plural(ov.lateClients, 'klient', 'klientów', 'klientów'))),
            h('div', { class: 'tz-pay-stat' }, h('span', { class: 'tz-pay-statl' }, `Wpłynęło w ${monthLoc(key)}`),
                h('b', { class: 'tz-pay-mid' }, formatZl(ov.monthPaid)), h('span', { class: 'mut' }, plural(ov.monthPayments, 'wpłata', 'wpłaty', 'wpłat')))),
        ...formsBlock(ov.monthForms));

    const monthText = `${monthNom(prev.key)}: ${formatZl(prev.due)} za ${plural(prev.trainings, 'trening', 'treningi', 'treningów')}`;
    const monthCard = h('button', { type: 'button', class: 'card tz-pay-listcard', onclick: () => ctx.show('payments-month', { key: prev.key }) },
        h('span', { class: 'tz-between' },
            h('span', { class: 'tz-pay-listhd' }, icon('trending-up'), h('span', { class: 'hd' }, 'Podsumowanie miesiąca')),
            icon('chevron-right')),
        h('span', { class: 'mut' }, monthText));

    paintList();
    root.replaceChildren(h('div', { class: 'tz-stack' }, top, monthCard, listCard));
}

// ---------- Podsumowanie miesiąca ----------

const PAGE = 20;
const FORM_LABEL = (k) => FORMS[k] || '';

// „▲ 17%” / „▼ 5%” (bez dzielenia przez zero: brak porównania, gdy poprzednia wartość = 0).
function deltaEl(cur, prev) {
    if (!prev) return null;
    const p = Math.round(((cur - prev) / prev) * 100);
    return h('span', { class: p >= 0 ? 'tz-pay-up' : 'tz-pay-down' }, `${p >= 0 ? '▲' : '▼'} ${Math.abs(p)}%`);
}

function statTile(label, value, sub) {
    return h('div', { class: 'tz-pay-stat' }, h('span', { class: 'tz-pay-statl' }, label), h('b', { class: 'tz-pay-mid' }, value), sub);
}

function dueBlock(s) {
    const cmp = !s.finished ? h('span', { class: 'mut' }, 'miesiąc trwa')
        : s.deltaDue === null ? null
            : h('span', {}, deltaEl(s.due, s.prevDue), h('span', { class: 'mut' }, ` vs ${formatZl(s.prevDue)}`));
    const bar = h('div', { class: 'tz-pay-paidbar', 'aria-hidden': 'true' },
        h('i', { class: 'tz-pay-paidpart' }), h('i', { class: 'tz-pay-restpart' }));
    bar.firstChild.style.flexGrow = String(s.paid);
    bar.lastChild.style.flexGrow = String(Math.max(s.left, 0.0001));
    return [
        h('div', { class: 'tz-stack tz-tight' }, h('p', { class: 'mut' }, 'Należne za treningi'), h('div', { class: 'tz-pay-big' }, formatZl(s.due)), cmp ? h('p', { class: 'sub' }, cmp) : null),
        bar,
        h('div', { class: 'tz-between' },
            h('span', { class: 'sub' }, 'Z tego zapłacone ', h('b', {}, formatZl(s.paid))),
            s.left > 0 ? pill('late', `zostało ${formatZl(s.left)}`) : s.due > 0 ? pill('ok', 'wszystko zapłacone', icon('check')) : null),
    ].filter(Boolean);
}

function weeksCard(s) {
    const max = Math.max(...s.weeks.map((w) => w.hours), 0) || 1;
    return h('section', { class: 'card tz-stack' },
        h('h2', { class: 'hd' }, 'Godziny w tygodniach'),
        h('div', { class: 'tz-pay-bars' }, s.weeks.map((w) => {
            const col = h('i', {});
            col.style.height = `${(w.hours / max) * 100}%`;
            return h('div', { class: 'tz-pay-bar', role: 'img', 'aria-label': `${w.label}: ${w.hours ? formatHours(w.hours) : 'brak godzin'}` },
                h('span', { class: 'tz-pay-barv' }, w.hours ? formatHours(w.hours).replace(/\s*h$/, '') : '–'), col, h('span', { class: 'tz-pay-barl' }, w.label));
        })));
}

function clientsCard(s, ctx) {
    const status = (r) => (!r.due ? (r.mode === 'pack' ? { text: 'w pakiecie', kind: 'soon' } : { text: 'bez opłat', kind: 'soon' }) : r.paid >= r.due ? { text: 'zapłacone', kind: 'ok', check: true } : { text: `brak ${formatZl(r.due - r.paid)}`, kind: 'late' });
    return h('section', { class: 'card tz-stack tz-tight' },
        h('h2', { class: 'hd' }, 'Klienci'),
        s.rows.length ? h('div', { class: 'tz-pay-list' }, s.rows.map((r) => {
            const st = status(r);
            const sub = `${plural(r.trainings, 'trening', 'treningi', 'treningów')} · ${formatHours(r.hours)} · ${r.how}`;
            return h('button', {
                type: 'button', class: 'tz-client tz-pay-ovrow', onclick: () => ctx.show('client-payments', { clientId: r.client.id }),
                'aria-label': `${fullName(r.client)}, ${sub}, należne ${formatZl(r.due)}, ${st.text}`,
            },
            h('span', { class: 'tz-avatar', 'aria-hidden': 'true' }, initials(r.client)),
            h('span', { class: 'tz-client-main' }, h('span', { class: 'tz-client-name' }, fullName(r.client)), h('small', { class: 'mut' }, sub)),
            h('span', { class: 'tz-pay-amt' }, h('b', {}, formatZl(r.due)), st.check ? pill(st.kind, st.text, icon('check')) : pill(st.kind, st.text)),
            icon('chevron-right'));
        })) : h('p', { class: 'mut tz-pay-empty' }, 'W tym miesiącu nie ma pozycji.'));
}

// Lista wpłat miesiąca od wszystkich klientów: pierwsze 20, reszta po „Pokaż wszystkie”.
function paymentsList(list, ctx) {
    if (!list.length) return h('p', { class: 'mut tz-pay-empty' }, 'W tym miesiącu nie ma wpłat.');
    const row = ({ payment, client, credit }) => {
        const name = fullName(client);
        const amount = formatZl(payment.amount);
        const form = FORM_LABEL(payment.form);
        const sub = credit > 0 ? `${form} · na plus ${formatZl(credit)}` : form;
        return h('button', {
            type: 'button', class: 'tz-client tz-pay-ovrow', onclick: () => ctx.show('client-payments', { clientId: client.id }),
            'aria-label': `${dm(payment.date)}, ${name}, ${sub}, ${amount}`,
        },
        h('span', { class: 'tz-client-main' }, h('span', { class: 'tz-client-name' }, `${dm(payment.date)} · ${name}`), h('small', { class: 'mut' }, sub)),
        h('span', { class: 'tz-pay-amt' }, h('b', {}, amount)),
        icon('chevron-right'));
    };
    const box = h('div', { class: 'tz-pay-list tz-pay-paylist' }, list.slice(0, PAGE).map(row));
    const more = list.length > PAGE ? h('button', {
        type: 'button', class: 'ghost tz-pay-sm',
        onclick: () => { box.replaceChildren(...list.map(row)); more.remove(); },
    }, `Pokaż wszystkie (${list.length})`) : null;
    return h('div', { class: 'tz-stack tz-tight' }, box, more);
}

async function shareSummary(s, ctx) {
    const text = summaryShareText(s);
    if (navigator.share) {
        try { await navigator.share({ title: `Podsumowanie: ${s.label}`, text }); return; } catch (e) {
            if (e && e.name === 'AbortError') return; // anulowane przez trenera
        }
    }
    try {
        await navigator.clipboard.writeText(text);
        ctx.toast('Skopiowano.');
    } catch (e) { ctx.toast('Nie udało się skopiować.'); }
}

async function renderMonth(root, params, ctx) {
    try { await syncAll(ctx); } catch (e) { console.error('[Strefa trenera] synchronizacja płatności:', e && e.message); }
    if (!root.isConnected) return;

    const today = toIso(new Date());
    const data = loadAllPayments(ctx);
    let key = params && params.key ? params.key : shiftMonth(monthKey(today), -1);

    const navBtn = (iconName, label, onclick) => h('button', { type: 'button', class: 'tz-icbtn', 'aria-label': label, onclick }, icon(iconName));
    const prevBtn = navBtn('chevron-left', 'Poprzedni miesiąc', () => go('prev'));
    const nextBtn = navBtn('chevron-right', 'Następny miesiąc', () => go('next'));
    const label = h('h2', { class: 'hd tz-pay-monthlbl', 'aria-live': 'polite' });
    const dueBox = h('div', { class: 'tz-stack' });
    const rest = h('div', { class: 'tz-stack' });
    let cur = null;

    function paint() {
        const s = monthSummary(data, key, today);
        cur = s;
        label.textContent = s.label;
        prevBtn.disabled = !s.prev;
        nextBtn.disabled = !s.next;
        dueBox.replaceChildren(...dueBlock(s));
        const tiles = h('div', { class: 'tz-pay-stats' },
            statTile('Treningi', String(s.trainings), s.finished ? deltaEl(s.trainings, s.prevTrainings) : null),
            statTile('Godziny', formatHours(s.hours), s.finished ? deltaEl(s.hours, s.prevHours) : null),
            statTile('Klienci', String(s.clients), h('span', { class: 'mut' }, 'z pozycjami')),
            statTile('Średnio za godzinę', s.avgPerHour === null ? '—' : formatZl(s.avgPerHour), h('span', { class: 'mut' }, 'z ryczałtem i pakietami')));
        const forms = h('section', { class: 'card tz-stack' },
            h('h2', { class: 'hd' }, 'Wpłaty w miesiącu'),
            h('p', { class: 'mut' }, 'Wszystko, co wpłynęło w tym miesiącu, także za wcześniejsze treningi.'),
            s.formsTotal > 0 ? h('div', { class: 'tz-pay-split', 'aria-hidden': 'true' }, FORM_LINES.filter(([k]) => s.forms[k] > 0).map(([k]) => {
                const seg = h('i', { class: `tz-pay-f-${k}` });
                seg.style.flexGrow = String(s.forms[k]);
                return seg;
            })) : null,
            h('div', { class: 'tz-pay-formrows' }, FORM_LINES.map(([k, name]) => h('div', { class: 'tz-between' },
                h('span', { class: 'tz-pay-legend' }, h('span', {}, h('i', { class: `tz-pay-f-${k}`, 'aria-hidden': 'true' }), name)),
                h('span', {}, h('b', {}, formatZl(s.forms[k])), h('span', { class: 'mut' }, ` ${s.formsTotal > 0 ? Math.round((s.forms[k] / s.formsTotal) * 100) : 0}%`))))),
            paymentsList(monthPayments(data, key), ctx));
        rest.replaceChildren(...[
            tiles, weeksCard(s), forms, clientsCard(s, ctx),
            h('button', { type: 'button', class: 'ghost tz-pay-wide', onclick: () => shareSummary(cur, ctx) }, icon('share'), 'Udostępnij podsumowanie'),
            h('p', { class: 'mut tz-pay-note' }, 'Tekst z kwotami i godzinami, bez danych o zdrowiu.'),
        ].filter(Boolean));
    }
    function go(dir) {
        const next = cur && cur[dir];
        if (!next) return;
        key = next;
        paint();
    }

    const head = h('section', { class: 'card tz-stack' }, h('div', { class: 'tz-between' }, prevBtn, label, nextBtn), dueBox);
    paint();
    root.replaceChildren(h('div', { class: 'tz-stack' }, head, rest));
}

export function registerPaymentsOverviewScreens(register) {
    register('payments', renderOverview);
    register('payments-month', renderMonth);
}
