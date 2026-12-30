// wyglad: zar
// Ekran „Odznaki” (#odznaki-panel, wejście z Profilu): wyzwania miesiąca, zdobyte miesiące, rekordy cardio i odznaki.
// Dotknięcie medalu otwiera arkusz z opisem i udostępnianiem.
import { medalHtml } from '../gamification/medaleObrazy.js';
import { postepOdznak } from '../gamification/odznakiModel.js';
import { biezacyMiesiac, czytajWyzwania, medalMiesiaca, nazwaMiesiaca, postepWpisu, zmienMaszyne } from '../gamification/Wyzwania.js';
import { MASZYNY, minutyMaszyny, rekordyCardio } from '../gamification/wyzwaniaModel.js';
import { localDateStr } from '../notebook/notebookModel.js';
import { otworzUdostepnianie } from '../udostepnianie/arkusz.js';
import { daneOdznak } from '../udostepnianie/dane.js';
import { ikona } from '../wyglad/ikony.js';

const PANEL = 'odznaki-panel';
const PROFIL = 'settings-panel';
const DOPELNIACZ = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dataSlownie = (d) => `${Number(d.slice(8))} ${DOPELNIACZ[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const dniSlowo = (n) => (n === 1 ? 'Został 1 dzień' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? `Zostały ${n} dni` : `Zostało ${n} dni`);
const minut = (n) => `${n} ${n === 1 ? 'minuta' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'minuty' : 'minut'}`;

const BRAK = { orbitrek: 'orbitreka', ergometr: 'ergometru', skierg: 'SkiErga', bieznia: 'bieżni', rowerek: 'rowerka', schody: 'schodów' };

// Paski miesiąca i napis na obrazek, np. „12 treningów · 6 × orbitrek” (tylko zaliczone wyzwania).
const paski = (w, p) => pasek('Treningi w miesiącu', p.treningi) + pasek(`${MASZYNY[w.maszyna].nazwa} ${minutyMaszyny(w.maszyna, w.minuty)} minut`, p.maszyna, ' dni');
const treningow = (n) => `${n} ${n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'treningi' : 'treningów'}`;
const zrobione = (w, p) => [w.zaliczone?.includes('treningi') && treningow(p.treningi.cel),
    w.zaliczone?.includes('maszyna') && `${p.maszyna.cel} × ${w.maszyna === 'skierg' ? 'SkiErg' : MASZYNY[w.maszyna].nazwa.toLowerCase()}`].filter(Boolean).join(' · ');

function pasek(nazwa, p, co = '') {
    return `<div class="odz-pasek"><span>${esc(nazwa)}</span><strong>${p.ile} z ${p.cel}${co}</strong>
        <span class="odz-tor" aria-hidden="true"><i data-procent="${Math.round((100 * p.ile) / p.cel)}"></i></span></div>`;
}

// Wszystko, co jest na ekranie, z danych; `pozycje` to medale do dotknięcia.
function zbierz(trainings, dzis) {
    const { miesiac, zapowiedz, ...w } = biezacyMiesiac(trainings, dzis);
    const pozycja = (m, x) => {
        const p = postepWpisu(trainings, m, x, dzis);
        const oba = x.stopien === 'zloto';
        return {
            id: `miesiac-${m}`, title: nazwaMiesiaca(m), krotko: oba ? 'Oba wyzwania' : 'Jedno wyzwanie', medal: medalMiesiaca(m, x), ma: !!x.stopien, data: x.data, paski: paski(x, p),
            description: oba ? 'Oba wyzwania wykonane' : x.stopien ? 'Jedno wyzwanie wykonane' : 'Jedno wyzwanie daje srebrny medal, oba złoty.',
            napisy: { nad: `Wyzwania ${DOPELNIACZ[Number(m.slice(5)) - 1]}`, glowny: 'Zrobione!', dodatek: zrobione(x, p) },
        };
    };
    const ach = window.AchievementsSystem;
    const zdobyte = ach.getEarnedAchievements();
    const postep = postepOdznak(trainings, dzis);
    const rekordy = rekordyCardio(trainings, dzis);
    const miesiace = Object.entries(czytajWyzwania()).filter(([m, x]) => x.stopien && m !== miesiac).sort(([a], [b]) => b.localeCompare(a)).map(([m, x]) => pozycja(m, x));
    const cardio = Object.keys(MASZYNY).filter((id) => id !== 'cardio').map((id) => {
        const r = rekordy[id];
        const min = r && Math.floor(r.sek / 60);
        return { id: `rekord-${id}`, title: MASZYNY[id].nazwa, krotko: r ? dataSlownie(r.data).replace(/ \d+$/, '') : 'Od 10 minut',
            napisy: r && { nad: 'Mój rekord', glowny: MASZYNY[id].nazwa, dodatek: minut(min) },
            description: r ? `Najdłuższa sesja: ${minut(min)}` : 'Medal za najdłuższą sesję, od 10 minut', medal: { plik: id, tabliczka: r ? `${min} min` : '' }, ma: !!r, data: r?.data };
    });
    const odznaki = Object.values(ach.achievementsDef).map((d) => ({ ...d, krotko: d.description, medal: d.id, ma: zdobyte.includes(d.id), postep: !zdobyte.includes(d.id) && postep[d.id] }));
    return { miesiac, zapowiedz, w, biezacy: pozycja(miesiac, w), miesiace, cardio, odznaki };
}

function kafel(o) {
    return `<button type="button" class="profil-odznaka${o.ma ? ' z-on' : ''}" data-odznaka="${esc(o.id)}">
        <span class="profil-odznaka-medal">${medalHtml(o.medal, { zdobyty: o.ma })}</span>
        <strong class="profil-odznaka-tyt">${esc(o.title)}</strong>
        <span class="profil-odznaka-opis">${esc(o.krotko)}</span>
        <span class="z-sr">${o.ma ? 'Zdobyta' : 'Jeszcze niezdobyta'}</span>
        ${o.postep ? `<span class="profil-odznaka-pasek" aria-hidden="true"><i data-procent="${Math.round((o.postep.ile / o.postep.cel) * 100)}"></i></span><span class="profil-odznaka-postep">${o.postep.opis}</span>` : ''}
    </button>`;
}

const sekcja = (tytul, lista) => (lista.length ? `<h3 class="odz-sekcja">${tytul}</h3><div class="profil-odznaki">${lista.map(kafel).join('')}</div>` : '');

function kartaMiesiaca({ miesiac, zapowiedz, w, biezacy }, dzis) {
    const [r, m] = miesiac.split('-').map(Number);
    const zostalo = new Date(r, m, 0).getDate() - Number(dzis.slice(8));
    const stala = zapowiedz || w.zaliczone?.includes('maszyna');
    return `<section class="z-card odz-miesiac" aria-labelledby="odz-miesiac-tyt">
        <div class="odz-miesiac-gora"><button type="button" class="odz-miesiac-medal" data-odznaka="${biezacy.id}" aria-label="${esc(biezacy.title)}, ${biezacy.ma ? 'zdobyta' : 'jeszcze niezdobyta'}">${medalHtml(biezacy.medal, { zdobyty: biezacy.ma })}</button>
            <div><h3 id="odz-miesiac-tyt" class="z-hd">Wyzwania ${DOPELNIACZ[m - 1]}</h3>
            <p class="z-mut">${zapowiedz ? 'Start 1 stycznia' : zostalo ? dniSlowo(zostalo) : 'Ostatni dzień'}</p></div></div>
        ${biezacy.paski}
        <p class="z-mut odz-zasada">${zapowiedz ? 'Cele dopasują się do Twoich treningów. ' : ''}Jedno wyzwanie daje srebrny medal, oba złoty. Minuty na maszynie z jednego dnia sumują się.</p>
        ${stala ? '' : `<label class="odz-zmien" for="odz-maszyna"><span>${w.maszyna === 'cardio' ? 'Wolisz jedną maszynę?' : `Nie masz ${BRAK[w.maszyna]}?`} Zmień maszynę</span>
            <select id="odz-maszyna" class="z-in">${Object.entries(MASZYNY).map(([id, x]) => `<option value="${id}"${id === w.maszyna ? ' selected' : ''}>${x.nazwa}</option>`).join('')}</select></label>`}
    </section>`;
}

// Szerokość pasków ustawiamy z JS, bo polityka strony nie dopuszcza stylów w HTML.
const szerokosci = (el) => el.querySelectorAll('[data-procent]').forEach((i) => { i.style.width = `${i.dataset.procent}%`; });

let ostatnie = null;
const wszystkie = () => (ostatnie ? [ostatnie.biezacy, ...ostatnie.miesiace, ...ostatnie.odznaki, ...ostatnie.cardio] : []);

export async function render() {
    const box = document.getElementById('odznaki-tresc');
    if (!box || !window.AchievementsSystem) return;
    const dzis = localDateStr();
    let trainings = [];
    try {
        trainings = await window.DatabaseManager.getTrainings();
    } catch (e) {
        console.warn('Odznaki: brak historii', e); // medale i tak widać
    }
    ostatnie = zbierz(trainings, dzis);
    const fokus = document.activeElement?.id;
    box.innerHTML = `<div class="z-odznaki">
        <header class="z-head-center"><button type="button" class="z-ic z-card" data-odz="wroc" aria-label="Wróć">${ikona('chevron-left', 20)}</button>
            <h2 class="z-hd">Odznaki</h2><span class="z-head-spacer" aria-hidden="true"></span></header>
        ${kartaMiesiaca(ostatnie, dzis)}
        ${sekcja('Zdobyte miesiące', ostatnie.miesiace)}
        ${sekcja('Osiągnięcia', ostatnie.odznaki)}
        ${sekcja('Rekordy cardio', ostatnie.cardio)}
        <button type="button" class="z-btn" data-odz="wszystkie">${ikona('share', 18)}<span>Pochwal się odznakami</span></button>
    </div>`;
    szerokosci(box);
    if (fokus === 'odz-maszyna') document.getElementById(fokus)?.focus();
}

function udostepnij(lista) {
    const jedna = (o) => ({ etykieta: o.title, dane: daneOdznak([o]) });
    const odznaki = lista.filter((o) => ostatnie.odznaki.includes(o));
    const opcje = lista.map(jedna);
    if (odznaki.length > 1) opcje.unshift({ etykieta: `Wszystkie osiągnięcia (${odznaki.length})`, dane: daneOdznak(odznaki) });
    otworzUdostepnianie({ tytul: lista.length === 1 ? 'Udostępnij odznakę' : 'Udostępnij odznaki', etykietaOpcji: 'Odznaka', opcje });
}

let zamknijArkusz = null;

function szczegoly(o) {
    zamknijArkusz?.(); // zawsze jeden arkusz naraz
    const z = document.createElement('div');
    z.className = 'z-sheet-scrim odz-zaslona';
    z.innerHTML = `<section class="z-sheet odz-arkusz" role="dialog" aria-modal="true" aria-labelledby="odz-arkusz-tyt">
        <div class="z-sheet-grip" aria-hidden="true"></div>
        <button type="button" class="z-ic z-card odz-zamknij" data-odz="zamknij" aria-label="Zamknij">${ikona('x', 20)}</button>
        ${medalHtml(o.medal, { zdobyty: o.ma })}
        <h2 class="z-hd" id="odz-arkusz-tyt" tabindex="-1">${esc(o.title)}</h2>
        <p>${esc(o.description)}</p>
        ${o.paski ? `<div class="z-card odz-arkusz-paski">${o.paski}</div>` : ''}
        <p class="z-mut">${o.ma ? (o.data ? `Zdobyta ${dataSlownie(o.data)}` : 'Zdobyta') : o.postep ? `Jeszcze niezdobyta: ${o.postep.opis}` : 'Jeszcze niezdobyta'}</p>
        ${o.ma ? `<button type="button" class="z-btn" data-odz="udostepnij">${ikona('share', 18)}<span>Pochwal się odznaką</span></button>` : ''}
        <button type="button" class="z-ghost" data-odz="zamknij">Wszystkie odznaki</button>
    </section>`;
    const zamknij = () => {
        document.removeEventListener('keydown', klawisz);
        z.remove();
        zamknijArkusz = null;
        // Po id, bo Safari nie daje fokusu dotkniętemu przyciskowi, a ekran mógł się w tym czasie odświeżyć.
        document.querySelector(`#${PANEL} [data-odznaka="${o.id}"]`)?.focus({ preventScroll: true });
    };
    function klawisz(e) {
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            zamknij();
        } else if (e.key === 'Tab') {
            const el = [...z.querySelectorAll('button')];
            e.preventDefault();
            el[(el.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + el.length) % el.length].focus();
        }
    }
    z.addEventListener('click', (e) => {
        const co = e.target.closest('button')?.dataset.odz;
        if (e.target === z || co === 'zamknij') zamknij();
        else if (co === 'udostepnij') { zamknij(); udostepnij([o]); }
    });
    szerokosci(z);
    document.body.appendChild(z);
    document.addEventListener('keydown', klawisz);
    zamknijArkusz = zamknij;
    z.querySelector('h2').focus();
}

function udostepnijWszystkie() {
    const ma = wszystkie().filter((o) => o.ma);
    if (ma.length) udostepnij(ma);
    else alert('Nie masz jeszcze żadnej odznaki! Zrób trening i wróć tutaj.');
}

export const OdznakiUI = {
    render,
    udostepnijWszystkie,
    // Z okienka nowej odznaki: ekran i od razu arkusz tego medalu.
    otworz: async (id) => {
        window.switchTab(PANEL);
        await render();
        const o = wszystkie().find((x) => x.id === id);
        if (o && document.getElementById(PANEL)?.getClientRects().length) szczegoly(o);
    },
    init: () => {
        const box = document.getElementById('odznaki-tresc');
        if (!box) return;
        box.addEventListener('click', (e) => {
            const b = e.target.closest('button');
            if (!b) return;
            if (b.dataset.odz === 'wroc') window.switchTab(PROFIL);
            else if (b.dataset.odz === 'wszystkie') udostepnijWszystkie();
            else if (b.dataset.odznaka) {
                const o = wszystkie().find((x) => x.id === b.dataset.odznaka);
                if (o) szczegoly(o);
            }
        });
        box.addEventListener('change', async (e) => {
            if (e.target.id !== 'odz-maszyna') return;
            zmienMaszyne(ostatnie.miesiac, e.target.value);
            await window.AchievementsSystem.sprawdzHistorie(); // nowa maszyna mogła już mieć swoje dni
            render();
        });
        const odswiez = () => { if (box.getClientRects().length) render(); };
        document.addEventListener('odznakaZdobyta', odswiez);
        document.addEventListener('tabChanged', (e) => {
            if (e.detail?.tab !== PANEL) return;
            render().then(() => window.AchievementsSystem?.sprawdzHistorie());
        });
    },
};
