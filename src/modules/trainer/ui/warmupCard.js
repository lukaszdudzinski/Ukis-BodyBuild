// Karta „Rozgrzewka” z treningu planu do odhaczania (UBB-100, UBB-103): ta sama na ekranie sesji i nad kartką Zeszytu.
// Wiersz z katalogu mobility rozwija opis wykonania. Odhaczenia są tylko w pamięci (klucz → numery wierszy), nie w sesji.
import { h } from './dom.js';
import { parseWarmup } from '../trainerMobility.js';

const checked = new Map();

// Wypełnia `box` rozgrzewką treningu albo go ukrywa. open: rozwinięta, dopóki nie wszystko jest odhaczone.
export function paintWarmup(box, key, workout, { open = true } = {}) {
    const lines = parseWarmup(workout && workout.warmup);
    box.hidden = !lines.length;
    if (!lines.length) { box.replaceChildren(); return; }
    if (!checked.has(key)) checked.set(key, new Set());
    const done = checked.get(key);
    const count = h('span', { class: 'mut' });
    const showCount = () => { count.textContent = `${done.size} z ${lines.length}`; };
    showCount();
    box.replaceChildren(h('details', { open: open && done.size < lines.length },
        h('summary', {}, h('span', { class: 'hd tz-set-hd' }, 'Rozgrzewka'), count),
        lines.map((l, i) => h('div', { class: 'tz-mob' },
            h('label', { class: 'tz-mob-box' }, h('input', { type: 'checkbox', checked: done.has(i), 'aria-label': l.text, onchange: (e) => {
                if (e.target.checked) done.add(i); else done.delete(i);
                showCount();
            } })),
            l.how ? h('details', {}, h('summary', {}, l.text), h('p', { class: 'sub' }, l.how)) : h('span', { class: 'tz-mob-txt' }, l.text)))));
}
