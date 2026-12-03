// Stoper kreatora treningu: czysta logika bez DOM. Pozycję w osi czasu liczy z zegara (`now`), a nie z liczby
// tyknięć, więc po zablokowaniu ekranu (setInterval staje) następne odczytanie od razu pokazuje właściwy odcinek.
// Oś czasu pochodzi z timeline() w trainerWorkout.js: odcinki { phase, secs, name, info, block }.

export function createRunner(segments, now = () => Date.now()) {
    const segs = Array.isArray(segments) ? segments.filter((s) => s && s.secs > 0) : [];
    const starts = [];
    let sum = 0;
    for (const s of segs) { starts.push(sum); sum += s.secs * 1000; }
    const total = sum;
    let base = 0; // zebrany czas pracy stopera (ms)
    let since = null; // chwila ostatniego startu/wznowienia; null = pauza

    const elapsed = () => Math.min(total, base + (since === null ? 0 : now() - since));

    function position() {
        const e = elapsed();
        const done = e >= total;
        let index = segs.length - 1;
        if (!done) {
            index = 0;
            for (let k = 0; k < segs.length; k++) if (starts[k] <= e) index = k;
        }
        const end = done ? total : starts[index] + segs[index].secs * 1000;
        return {
            index,
            done,
            paused: since === null,
            left: Math.max(0, Math.ceil((end - e) / 1000)),
            elapsed: e,
            total,
            segment: segs[index] || null,
            next: done ? null : segs[index + 1] || null,
        };
    }

    return {
        segments: segs,
        total,
        position,
        start() { if (since === null) since = now(); },
        pause() { if (since !== null) { base = elapsed(); since = null; } },
        resume() { if (since === null && base < total) since = now(); },
        toggle() { if (since === null) this.resume(); else this.pause(); },
        // Przeskakuje na początek następnego odcinka (z ostatniego kończy trening).
        skip() {
            const p = position();
            base = p.done || !segs[p.index + 1] ? total : starts[p.index + 1];
            if (since !== null) since = now();
        },
    };
}

export function formatClock(secs) {
    const t = Math.max(0, Math.floor(secs));
    return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}
