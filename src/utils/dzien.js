// Dzień kalendarzowy z zapisu: trening ma datę lokalną RRRR-MM-DD, a dawny zapis z godziną przeliczamy na datę lokalną.
export function czesciDaty(date) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date ?? ''));
    if (m) return m.slice(1).map(Number);
    const chwila = date ? new Date(date) : null;
    if (!chwila || isNaN(chwila)) return null;
    return [chwila.getFullYear(), chwila.getMonth() + 1, chwila.getDate()];
}

// Numer dnia (kolejne dni różnią się o 1, także przy zmianie czasu); null, gdy daty nie da się odczytać.
export function numerDnia(date) {
    const d = czesciDaty(date);
    return d && Date.UTC(d[0], d[1] - 1, d[2]) / 86400000;
}

// Dzień tygodnia numeru dnia: 0 = poniedziałek (dzień 0, 1.01.1970, to czwartek).
export const dzienTygodnia = (nr) => (((nr + 3) % 7) + 7) % 7;
