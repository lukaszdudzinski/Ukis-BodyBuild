// Arkusz od dołu wspólny dla Strefy: tło (tz-backdrop), karta z uchwytem, tytułem i „Zamknij”.
// Zamyka go Escape, dotknięcie tła i blokada Strefy (ctx.registerOverlay); wynik wtedy to null.
import { h, icon } from './dom.js';

let seq = 0;

// build(body, close, busy) wypełnia treść; close(wartość) zamyka arkusz i rozstrzyga obietnicę.
// busy(true) na czas zapisu: Escape, tło i „Zamknij” nic wtedy nie robią (blokada Strefy zamyka zawsze).
export function openSheet(ctx, { label, title, build }) {
    return new Promise((resolve) => {
        let unregister = () => {};
        let closed = false;
        let working = false;
        const close = (value = null) => {
            if (closed) return;
            closed = true;
            unregister();
            backdrop.remove();
            document.removeEventListener('keydown', onKey, true);
            resolve(value);
        };
        const dismiss = () => { if (!working) close(null); };
        const busy = (on) => { working = !!on; };
        const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); dismiss(); } };

        const titleEl = h('h2', { class: 'hd', id: `tz-sheet-${++seq}`, tabindex: '-1' }, title);
        const body = h('div', { class: 'tz-stack' });
        const card = h('section', { class: 'card tz-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': label },
            h('span', { class: 'tz-sheet-grab', 'aria-hidden': 'true' }),
            h('div', { class: 'tz-sheet-head' }, titleEl,
                h('button', { type: 'button', class: 'tz-icbtn-sheet', 'aria-label': 'Zamknij', onclick: dismiss }, icon('x'))),
            body);
        const backdrop = h('div', { class: 'tz-backdrop tz-sheet-wrap', onclick: (e) => { if (e.target === backdrop) dismiss(); } }, card);

        build(body, close, busy);
        unregister = ctx.registerOverlay(() => close(null), backdrop);
        if (!backdrop.isConnected) { close(null); return; }
        document.addEventListener('keydown', onKey, true);
        titleEl.focus();
    });
}
