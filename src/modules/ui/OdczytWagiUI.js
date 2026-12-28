// wyglad: zar
// Odczyt wyniku z wagi składu ciała ze zdjęcia (UBB-62, UBB-87): wybór wagi → zaznaczenie tabeli ramką → sprawdzenie liczb.
// Do AI idzie tylko zaznaczony wycinek. Nic się tu nie zapisuje: liczby trafiają do formularza Pomiarów dopiero po
// „Wstaw do pomiaru”, a zdjęcie i wycinek znikają z pamięci po zamknięciu okna.
import { ensureAiConsent } from '../ai/aiConsent.js';
import { notkaAiHtml } from '../ai/aiBezplatne.js';
import { wymagajAi } from '../ai/aiWylaczone.js';
import { odczytaj } from '../ai/odczytDokumentu.js';
import {
    CZESCI_FIZJO, POLA_FIZJO, SKLAD_POLA, normalizeFizjo, normalizeSklad, parseSkladNumber, porownajZPoprzednim, przeliczFizjo,
    sprawdzZgodnosc, sprawdzZgodnoscFizjo
} from '../body/skladCiala.js';
import { dopasuj, przesunRamke, przesunRog, ramkaStart, wczytajZdjecie, wytnij } from '../body/kadrowanie.js';
import { ikona } from '../wyglad/ikony.js';

const OKNO_ID = 'odczyt-wagi';
const AI_WYLACZONE_POMIARY = 'Wynik z wagi wpiszesz ręcznie w polach pod przyciskiem „Wczytaj z wagi”.';
const ZLE_ZDJECIE = 'Nie udało się otworzyć tego zdjęcia. Wybierz inne albo zrób nowe.';
const BRAK_ZGODY = 'Nie ma zgody na funkcje AI, więc odczyt został przerwany. Zamknij to okno i wybierz „Wczytaj z wagi” jeszcze raz.';
const FOKUS = 'button:not([disabled]), summary, input:not([disabled]):not([type="file"]), [tabindex="0"]';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Liczba po polsku, najwyżej dwa miejsca po przecinku.
const poPolsku = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
const przecinki = (tekst) => tekst.replace(/(\d)\.(\d)/g, '$1,$2');
const puste = (v) => v === null || v === undefined || String(v).trim() === '';

// Dokładność pól formularza: waga i BF mają krok 0,1 (inaczej przeglądarka blokuje zapis), reszta według SKLAD_POLA.
const MIEJSCA = { weight: 1, fat_pct: 1, ...Object.fromEntries(SKLAD_POLA.map((p) => [p.id, p.dec])) };
const zaokraglij = (id, n) => Number(n.toFixed(MIEJSCA[id]));

// ---------- wagi ----------

const UWAGI_TANITY = {
    fat_kg: 'Sprawdź z wydrukiem: tłuszcz w kg nie zgadza się z wagą i tłuszczem w %.',
    ffm_kg: 'Sprawdź z wydrukiem: waga bez tłuszczu nie daje masy beztłuszczowej.',
    muscle_kg: 'Sprawdź z wydrukiem: mięśnie i kości razem nie dają masy beztłuszczowej.',
    water_pct: 'Sprawdź z wydrukiem: woda w % nie zgadza się z wagą i wodą w kg.',
    bmr_kcal: 'Sprawdź z wydrukiem: kcal nie zgadzają się z kJ.'
};
const UWAGA_BMI = 'Sprawdź wagę albo wzrost: BMI z wagi do nich nie pasuje.';

const UWAGA_KCAL = 'Waga, tłuszcz % i kcal nie pasują do siebie. Sprawdź te trzy liczby z ekranem.';
const uwagaCzesci = (masa) => `Części ciała mają razem więcej niż cała masa ${masa}. Sprawdź % i części z ekranem.`;

function uwagiFizjo(v) {
    const zle = sprawdzZgodnoscFizjo(v);
    const uwagi = [];
    if (zle.includes('bmr_kcal')) uwagi.push(...['weight', 'fat_pct', 'bmr_kcal'].map((id) => [id, UWAGA_KCAL]));
    if (zle.includes('bmi')) uwagi.push(['weight', UWAGA_BMI]);
    for (const [rodzaj, masa] of [['fat', 'tłuszczu'], ['muscle', 'mięśni']]) {
        const czesci = zle.filter((id) => id.startsWith(`${rodzaj}_`) && id.endsWith('_kg'));
        if (czesci.length) uwagi.push([`${rodzaj}_pct`, uwagaCzesci(masa)], ...czesci.map((id) => [id, 'Sprawdź z ekranem.']));
    }
    return uwagi;
}

const czesciFizjo = (rodzaj, grupa, ekran) => POLA_FIZJO
    .filter(({ id }) => id.startsWith(`${rodzaj}_`) && id.endsWith('_kg'))
    .map(({ id, label, unit }) => ({ id, nazwa: label, jednostka: unit, grupa, ekran }));

// 4FIZJO pokazuje procenty: do pomiaru idą kilogramy liczone z wagi, a % mięśni i części ciała zostają w `segmenty`.
function zapisFizjo(v) {
    const { values, przeliczone } = przeliczFizjo(v);
    const wZakresie = normalizeFizjo(v).values;
    const czesci = (rodzaj) => Object.fromEntries(CZESCI_FIZJO.map((c) => [c, wZakresie[`${rodzaj}_${c}_kg`]]));
    const { muscle_pct, ...pola } = values;
    return {
        pola: { ...pola, bmr_kcal: wZakresie.bmr_kcal },
        przeliczone,
        segmenty: { muscle_pct, tluszcz: czesci('fat'), miesnie: czesci('muscle') }
    };
}

// Każda waga ma: ekrany do sfotografowania (rodzaj zna serwer), pola do sprawdzenia i własną kontrolę zgodności.
// `uwagi(v)` zwraca pary [id pola, tekst] i dostaje surowe liczby z odczytu razem z poprawkami i wzrostem.
// Pole: `grupa` = część ciała w zwijanej części, `kg` = kilogramy liczone z procentu, `zapis` = pole pomiaru, gdy nazywa się
// inaczej. `normalizuj(v)` pilnuje zakresów, `naZapis(v)` zwraca { pola, przeliczone, segmenty }.
const WAGI = {
    tanita: {
        nazwa: 'Tanita',
        wybor: 'Tanita (wydruk)',
        wyborOpis: 'Jedno zdjęcie paragonu z wagi',
        ikona: 'receipt',
        porownaj: 'z wydrukiem',
        zrodloLiczb: 'z wydruku',
        data: 'Datę pomiaru ustawisz w formularzu, tak jak na wydruku.',
        ekrany: [{
            rodzaj: 'tanita',
            tytul: 'Zaznacz tabelę wyników',
            opis: 'Przeciągnij rogi tak, żeby ramka objęła same liczby, od WEIGHT do BMI.',
            info: 'Dane z góry wydruku (płeć, wiek) zostają na telefonie.',
            jeszczeRaz: 'Zdjęcie jeszcze raz',
            wycinek: 'Wycinek wydruku z wagi',
            nieWydruk: 'To nie wygląda na wydruk z wagi Tanita. Zaznacz całą tabelę wyników albo zrób zdjęcie z bliska, przy dobrym świetle.'
        }],
        pola: [
            { id: 'weight', nazwa: 'Waga', jednostka: 'kg' },
            { id: 'fat_pct', nazwa: 'Tkanka tłuszczowa', jednostka: '%' },
            { id: 'fat_kg', nazwa: 'Tkanka tłuszczowa', jednostka: 'kg' },
            { id: 'ffm_kg', nazwa: 'Masa beztłuszczowa', jednostka: 'kg' },
            { id: 'muscle_kg', nazwa: 'Masa mięśniowa', jednostka: 'kg' },
            { id: 'water_kg', nazwa: 'Woda', jednostka: 'kg' },
            { id: 'water_pct', nazwa: 'Woda', jednostka: '%' },
            { id: 'bone_kg', nazwa: 'Masa kostna', jednostka: 'kg' },
            { id: 'bmr_kcal', nazwa: 'Przemiana materii', jednostka: 'kcal' },
            { id: 'visceral', nazwa: 'Tłuszcz trzewny (poziom)', jednostka: '' }
        ],
        normalizuj: normalizeSklad,
        uwagi: (v) => sprawdzZgodnosc(v).map((id) => (id === 'bmi' ? ['weight', UWAGA_BMI] : [id, UWAGI_TANITY[id]])),
        // Domowa waga podana jako Tanita nie jest odrzucana przez model: brakuje wtedy tych trzech liczb naraz.
        // Ucięty wydruk wygląda tak samo, więc to tylko uwaga.
        wymaganeRazem: ['ffm_kg', 'muscle_kg', 'bone_kg'],
        innaWaga: 'To nie wygląda na wydruk z Tanity. Sprawdź, czy wybrałeś właściwą wagę.'
    },
    '4fizjo': {
        nazwa: '4FIZJO',
        wybor: '4FIZJO BodyVision (ekran)',
        wyborOpis: 'Dwa zdjęcia: ekran tłuszczu i ekran mięśni',
        ikona: 'weight',
        porownaj: 'z ekranem',
        zrodloLiczb: 'z ekranu',
        data: 'Datę pomiaru ustawisz w formularzu.',
        ekrany: [{
            rodzaj: '4fizjo-tluszcz',
            tytul: 'Zaznacz ekran tłuszczu',
            opis: 'Przeciągnij rogi tak, żeby ramka objęła cały ekran z wagą, tłuszczem i wodą.',
            info: 'Do AI trafia tylko to, co jest w ramce.',
            jeszczeRaz: 'Ekran tłuszczu jeszcze raz',
            wycinek: 'Wycinek ekranu tłuszczu',
            nieWydruk: 'To nie wygląda na ekran tłuszczu wagi 4FIZJO. Sprawdź, czy to właściwy ekran.'
        }, {
            rodzaj: '4fizjo-miesnie',
            tytul: 'Zaznacz ekran mięśni',
            opis: 'Przeciągnij rogi tak, żeby ramka objęła cały ekran z mięśniami, BMI i kcal.',
            info: 'Do AI trafia tylko to, co jest w ramce.',
            jeszczeRaz: 'Ekran mięśni jeszcze raz',
            dodaj: 'Dodaj ekran mięśni',
            wycinek: 'Wycinek ekranu mięśni',
            nieWydruk: 'To nie wygląda na ekran mięśni wagi 4FIZJO. Sprawdź, czy to właściwy ekran.',
            nastepny: 'Teraz ekran mięśni',
            nastepnyOpis: 'Ekran tłuszczu jest odczytany. Zrób albo wybierz zdjęcie ekranu mięśni. Możesz go też pominąć: mięśnie zostaną wtedy puste.',
            zdjecie: 'Zdjęcie ekranu mięśni',
            pomin: 'Pomiń ekran mięśni'
        }],
        pola: [
            { id: 'weight', nazwa: 'Waga', jednostka: 'kg' },
            { id: 'fat_pct', nazwa: 'Tkanka tłuszczowa', jednostka: '%', kg: 'fat_kg' },
            { id: 'water_pct', nazwa: 'Woda', jednostka: '%', kg: 'water_kg' },
            { id: 'muscle_pct', nazwa: 'Mięśnie', jednostka: '%', kg: 'muscle_kg', zapis: 'muscle_kg' },
            { id: 'bmr_kcal', nazwa: 'Przemiana materii', jednostka: 'kcal' },
            ...czesciFizjo('fat', 'Tłuszcz', 0),
            ...czesciFizjo('muscle', 'Mięśnie', 1)
        ],
        normalizuj: normalizeFizjo,
        uwagi: uwagiFizjo,
        naZapis: zapisFizjo
    }
};

const ROGI = [['lg', 'Lewy górny'], ['pg', 'Prawy górny'], ['ld', 'Lewy dolny'], ['pd', 'Prawy dolny']];
const STRZALKI = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const MIN_RAMKI = 72; // px na ekranie: pola dotyku rogów (44 px) zostawiają miejsce na chwycenie środka

// Jedno przejście od wyboru wagi do wstawienia liczb. `formularz`: { wzrost(), poprzedniPomiar(), wstaw(dane), powrot }.
class Odczyt {
    constructor(formularz) {
        this.formularz = formularz;
        this.waga = null; // klucz z WAGI
        this.ekran = 0;
        this.cel = null; // { waga, ekran }: dokąd trafi zdjęcie z otwartego wyboru pliku
        this.foto = null;
        this.ramka = null;
        this.wyniki = []; // na ekran wagi: { wycinek, pola }
        this.wpisane = {}; // id pola → tekst wpisany przy sprawdzaniu
        this.sprawdzane = false; // był już krok 3: zdjęcie ekranu to powtórka albo uzupełnienie
        this.poprzedni = null;
        this.czyta = false;
        this.przerwanie = null; // AbortController trwającego odczytu
        this.palec = null; // palec trzymający ramkę: { id, x, y, ramka }
        this.nr = 0; // rośnie przy każdej operacji: spóźniony wynik poprzedniej jest pomijany

        this.okno = document.createElement('div');
        this.okno.id = OKNO_ID;
        this.plik = document.createElement('input');
        Object.assign(this.plik, { type: 'file', id: 'skladFoto', accept: 'image/*', className: 'z-sr', tabIndex: -1 });
        this.plik.setAttribute('aria-label', 'Zdjęcie wyniku z wagi');
        this.plik.addEventListener('change', () => { if (this.plik.files[0]) this.wczytaj(this.plik.files[0]); });
        this.tresc = document.createElement('div');
        this.okno.append(this.plik, this.tresc);
        this.klawisz = this.klawisz.bind(this);
        document.addEventListener('keydown', this.klawisz);
        document.body.append(this.okno);
        this.pokazWybor();
    }

    get opis() { return WAGI[this.waga]; }

    get opisEkranu() { return this.opis.ekrany[this.ekran]; }

    $(selektor) { return this.tresc.querySelector(selektor); }

    // ---------- okno ----------

    pokaz(html, fokus = '#odczyt-tytul') {
        this.obserwator?.disconnect();
        this.tresc.innerHTML = html;
        this.tresc.querySelectorAll('[data-zamknij]').forEach((b) => b.addEventListener('click', () => this.zamknij()));
        this.$(fokus)?.focus({ preventScroll: true });
    }

    zamknij() {
        this.nr += 1;
        this.przerwanie?.abort();
        this.obserwator?.disconnect();
        this.zwolnijFoto();
        this.wyniki = [];
        document.removeEventListener('keydown', this.klawisz);
        this.okno.remove();
        const wroc = this.formularz.powrot;
        if (wroc?.isConnected) wroc.focus({ preventScroll: true });
    }

    zwolnijFoto() {
        this.foto?.zwolnij();
        this.foto = null;
    }

    // Escape (także „Wstecz” w Androidzie, wstecz.js): przerywa trwający odczyt albo zamyka okno. Tab krąży w oknie.
    klawisz(e) {
        if (document.getElementById('premium-paywall-modal')) return; // okno PRO leży na wierzchu i samo obsługuje klawisze
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            if (this.czyta) this.anulujOdczyt();
            else this.zamknij();
            return;
        }
        if (e.key !== 'Tab') return;
        const el = [...this.tresc.querySelectorAll(FOKUS)].filter((x) => x.getClientRects().length && !x.closest('[inert], details:not([open]) > :not(summary)'));
        if (!el.length) return;
        e.preventDefault();
        const i = el.indexOf(document.activeElement);
        el[i < 0 ? (e.shiftKey ? el.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + el.length) % el.length].focus();
    }

    blad(tekst) {
        const el = this.$('#odczyt-blad');
        if (!el) return;
        el.textContent = tekst;
        el.hidden = !tekst;
        if (tekst) el.scrollIntoView({ block: 'nearest' });
    }

    ekranHtml(nazwa, krok, tytul, tresc) {
        return `
            <div class="odczyt-ekran" data-krok="${nazwa}" role="dialog" aria-modal="true" aria-labelledby="odczyt-tytul">
                <header class="odczyt-gora">
                    <div class="odczyt-gora-tekst">
                        <p class="odczyt-krok">${krok}</p>
                        <h2 id="odczyt-tytul" class="z-hd odczyt-tytul" tabindex="-1">${tytul}</h2>
                    </div>
                    <button type="button" class="z-ic z-card" aria-label="Zamknij" data-zamknij>${ikona('x', 20)}</button>
                </header>
                ${tresc}
            </div>`;
    }

    // ---------- krok 1: wybór wagi ----------

    pokazWybor() {
        // Dotknięcie wagi od razu prowadzi do zdjęcia, więc żadna nie wygląda na już wybraną.
        const waga = ([id, w]) => `
            <button type="button" class="odczyt-waga" data-waga="${id}">
                <span class="odczyt-waga-ikona">${ikona(w.ikona, 28)}</span>
                <span class="odczyt-waga-tekst"><strong>${w.wybor}</strong><span>${w.wyborOpis}</span></span>
                ${ikona('chevron-right', 22)}
            </button>`;
        this.pokaz(`
            <div class="z-sheet-scrim odczyt-scrim" data-krok="wybor">
                <div class="z-sheet odczyt-arkusz" role="dialog" aria-modal="true" aria-labelledby="odczyt-tytul">
                    <div class="z-sheet-grip" aria-hidden="true"></div>
                    <p class="odczyt-krok">Krok 1 z 3</p>
                    <h2 id="odczyt-tytul" class="z-hd odczyt-tytul" tabindex="-1">Wczytaj z wagi</h2>
                    <p class="odczyt-opis">Z jakiej wagi masz wynik? Każda waga liczy trochę inaczej, więc porównujemy tylko pomiary z tej samej wagi.</p>
                    ${Object.entries(WAGI).map(waga).join('')}
                    <p class="odczyt-drobne">Waga 4FIZJO pokazuje dwa ekrany na zmianę: tłuszcz i mięśnie. Każdy fotografujesz osobno.</p>
                    <p class="odczyt-info">${ikona('camera', 20)}<span>Zrób zdjęcie z bliska, przy dobrym świetle, bez odblasków. Na następnym kroku zaznaczysz samą tabelę wyników. Tylko ten wycinek trafia do AI.</span></p>
                    <p id="odczyt-blad" class="odczyt-blad" role="alert" hidden></p>
                    <button type="button" class="z-ghost odczyt-szeroki" data-zamknij>Anuluj</button>
                </div>
            </div>`);
        const scrim = this.$('.odczyt-scrim');
        scrim.addEventListener('click', (e) => { if (e.target === scrim) this.zamknij(); });
        // Bez `await` przed wyborem pliku: iPhone otwiera aparat i galerię tylko w obsłudze samego stuknięcia.
        this.tresc.querySelectorAll('[data-waga]').forEach((b) => b.addEventListener('click', () => this.wybierzPlik(b.dataset.waga, 0)));
    }

    zmienWage() {
        this.nr += 1;
        this.zwolnijFoto();
        this.wyniki = [];
        this.wpisane = {};
        this.sprawdzane = false;
        this.waga = null;
        this.pokazWybor();
    }

    // ---------- zdjęcie ----------

    wybierzPlik(waga, ekran) {
        this.cel = { waga, ekran };
        this.plik.value = ''; // ten sam plik wybrany drugi raz też ma dać `change`
        this.plik.click();
    }

    async wczytaj(plik) {
        const nr = ++this.nr;
        const cel = this.cel;
        this.blad('');
        let foto = null;
        try {
            foto = await wczytajZdjecie(plik);
        } catch (e) {
            if (nr === this.nr) this.blad(ZLE_ZDJECIE);
            return;
        }
        if (nr !== this.nr) {
            foto.zwolnij();
            return;
        }
        if (cel.waga !== this.waga) {
            this.wyniki = [];
            this.wpisane = {};
        }
        this.zwolnijFoto();
        Object.assign(this, { foto, waga: cel.waga, ekran: cel.ekran, ramka: ramkaStart() });
        this.pokazKadr();
    }

    // ---------- krok 2: ramka ----------

    krokZdjecia(ekran) {
        const ile = this.opis.ekrany.length;
        return `Krok 2 z 3 · ${this.opis.nazwa}${ile > 1 ? ` · ekran&nbsp;${ekran + 1}&nbsp;z&nbsp;${ile}` : ''}`;
    }

    // Kolejny ekran tej samej wagi. Osobny krok, bo iPhone otwiera wybór pliku tylko po stuknięciu.
    pokazNastepny(ekran) {
        const e = this.opis.ekrany[ekran];
        this.pokaz(this.ekranHtml('nastepny', this.krokZdjecia(ekran), e.nastepny, `
            <p class="odczyt-opis">${e.nastepnyOpis}</p>
            <p id="odczyt-blad" class="odczyt-blad" role="alert" hidden></p>
            <button type="button" class="z-btn odczyt-szeroki" data-zdjecie>${ikona('camera', 20)}${e.zdjecie}</button>
            <button type="button" class="z-ghost odczyt-szeroki" data-do-liczb>${e.pomin}</button>`));
        this.$('[data-zdjecie]').addEventListener('click', () => this.wybierzPlik(this.waga, ekran));
        this.$('[data-do-liczb]').addEventListener('click', () => this.doLiczb());
    }

    // „Pomiń ekran” i „Wróć do liczb”: dalej idą liczby z udanych odczytów, razem z poprawkami.
    doLiczb() {
        this.nr += 1;
        this.zwolnijFoto();
        this.pokazSprawdzenie();
    }

    pokazKadr() {
        const e = this.opisEkranu;
        const doLiczb = this.sprawdzane ? 'Wróć do liczb' : e.pomin;
        this.pokaz(this.ekranHtml('kadr', this.krokZdjecia(this.ekran), e.tytul, `
            <p class="odczyt-opis">${e.opis}</p>
            <div class="odczyt-scena">
                <div class="odczyt-foto">
                    <div class="odczyt-warstwa"><div class="odczyt-cien"></div></div>
                    <div class="odczyt-ramka">
                        <button type="button" class="odczyt-srodek" aria-label="Przesuń ramkę" aria-describedby="odczyt-strzalki"></button>
                        ${ROGI.map(([rog, nazwa]) => `<button type="button" class="odczyt-rog" data-rog="${rog}" aria-label="${nazwa} róg ramki" aria-describedby="odczyt-strzalki"></button>`).join('')}
                    </div>
                </div>
            </div>
            <span id="odczyt-strzalki" class="z-sr">Przesuwaj strzałkami, z klawiszem Shift dokładniej.</span>
            <div class="odczyt-stopka">
                <p class="odczyt-info odczyt-info-kadr">${ikona('info', 18)}<span>${e.info}</span></p>
                <p id="odczyt-blad" class="odczyt-blad" role="alert" hidden></p>
                <div class="odczyt-akcje" data-kadr-akcje>
                    <button type="button" class="z-ghost" data-inne>Inne zdjęcie</button>
                    <button type="button" class="z-btn" data-czytaj></button>
                    ${doLiczb ? `<button type="button" class="z-ghost" data-do-liczb>${doLiczb}</button>` : ''}
                </div>
                <div class="odczyt-czytanie" hidden>
                    <span class="odczyt-kolko" aria-hidden="true"></span>
                    <span role="status"></span>
                    <button type="button" class="z-ghost" data-przerwij>Anuluj</button>
                </div>
            </div>`));
        this.foto.img.alt = 'Zdjęcie wyniku z wagi';
        this.$('.odczyt-warstwa').prepend(this.foto.img);
        this.napisCzytaj(false);
        this.$('[data-inne]').addEventListener('click', () => this.wybierzPlik(this.waga, this.ekran));
        this.$('[data-czytaj]').addEventListener('click', () => this.odczytajLiczby());
        this.$('[data-przerwij]').addEventListener('click', () => this.anulujOdczyt());
        this.$('[data-do-liczb]')?.addEventListener('click', () => this.doLiczb());
        this.podepnijRamke();
        const scena = this.$('.odczyt-scena');
        this.obserwator = new ResizeObserver(() => this.ulozZdjecie());
        this.obserwator.observe(scena);
        this.ulozZdjecie();
    }

    napisCzytaj(poBledzie) {
        this.$('[data-czytaj]').innerHTML = `${ikona('scan-text', 20)}${poBledzie ? 'Spróbuj ponownie' : 'Odczytaj liczby'}`;
    }

    // Zdjęcie mieści się w całości, z zapasem na rogi ramki. Ramka jest w procentach zdjęcia, więc zmienia się razem z nim.
    ulozZdjecie() {
        const scena = this.$('.odczyt-scena');
        const zapas = 48;
        const { szer, wys } = dopasuj(this.foto.szer, this.foto.wys, Math.max(1, scena.clientWidth - zapas), Math.max(1, scena.clientHeight - zapas));
        this.naEkranie = { szer, wys };
        const styl = this.$('.odczyt-foto').style;
        styl.setProperty('--szer', `${szer}px`);
        styl.setProperty('--wys', `${wys}px`);
        this.ulozRamke();
    }

    ulozRamke() {
        const styl = this.$('.odczyt-foto').style;
        for (const k of ['x', 'y', 'w', 'h']) styl.setProperty(`--${k}`, `${this.ramka[k] * 100}%`);
    }

    // Przesunięcie o (dx, dy) ułamka zdjęcia od ramki `od`; bez rogu rusza się cała ramka.
    rusz(od, rog, dx, dy) {
        const min = { w: Math.min(1, MIN_RAMKI / this.naEkranie.szer), h: Math.min(1, MIN_RAMKI / this.naEkranie.wys) };
        this.ramka = rog ? przesunRog(od, rog, dx, dy, min) : przesunRamke(od, dx, dy);
        this.ulozRamke();
    }

    // Ramkę rusza jeden palec naraz, bez względu na to, którego rogu dotknie drugi.
    podepnijRamke() {
        this.palec = null;
        for (const uchwyt of this.tresc.querySelectorAll('.odczyt-srodek, .odczyt-rog')) {
            const { rog } = uchwyt.dataset;
            uchwyt.addEventListener('pointerdown', (e) => {
                if (this.palec || e.button > 0) return;
                this.palec = { id: e.pointerId, x: e.clientX, y: e.clientY, ramka: this.ramka };
                uchwyt.setPointerCapture(e.pointerId);
            });
            uchwyt.addEventListener('pointermove', (e) => {
                const p = this.palec;
                if (p?.id !== e.pointerId) return;
                this.rusz(p.ramka, rog, (e.clientX - p.x) / this.naEkranie.szer, (e.clientY - p.y) / this.naEkranie.wys);
            });
            const koniec = (e) => { if (this.palec?.id === e.pointerId) this.palec = null; };
            uchwyt.addEventListener('pointerup', koniec);
            uchwyt.addEventListener('pointercancel', koniec);
            uchwyt.addEventListener('lostpointercapture', koniec);
            uchwyt.addEventListener('keydown', (e) => {
                const kierunek = STRZALKI[e.key];
                if (!kierunek) return;
                e.preventDefault();
                const krok = e.shiftKey ? 0.005 : 0.02;
                this.rusz(this.ramka, rog, kierunek[0] * krok, kierunek[1] * krok);
            });
        }
    }

    // ---------- odczyt ----------

    trybCzytania(czyta, napis = 'Odczytuję…') {
        this.czyta = czyta;
        this.$('.odczyt-scena').inert = czyta;
        this.$('[data-kadr-akcje]').hidden = czyta;
        this.$('.odczyt-czytanie').hidden = !czyta;
        this.$('.odczyt-czytanie [role="status"]').textContent = czyta ? napis : '';
        this.$(czyta ? '[data-przerwij]' : '[data-czytaj]').focus({ preventScroll: true });
    }

    // Przerywa też przerwę przed ponowieniem: po anulowaniu nic więcej nie wychodzi do serwera.
    anulujOdczyt() {
        this.nr += 1;
        this.przerwanie?.abort();
        this.trybCzytania(false);
    }

    niepowodzenie(tekst) {
        this.trybCzytania(false);
        this.napisCzytaj(true);
        this.blad(tekst);
    }

    async odczytajLiczby() {
        if (this.czyta) return;
        // Okno mogło stać otwarte dłużej niż dostęp PRO.
        if (window.PremiumUI && !window.PremiumUI.checkPremium()) {
            window.PremiumUI.showPremiumPaywall();
            return;
        }
        const nr = ++this.nr;
        const e = this.opisEkranu;
        this.blad('');
        this.trybCzytania(true);
        await new Promise((r) => { setTimeout(r); }); // najpierw napis, potem wycinanie z dużego zdjęcia
        if (nr !== this.nr) return;
        let wycinek;
        try {
            wycinek = await wytnij(this.foto.img, this.ramka);
        } catch (err) {
            if (nr === this.nr) this.niepowodzenie(ZLE_ZDJECIE);
            return;
        }
        if (nr !== this.nr) return;
        this.przerwanie = new AbortController();
        let odpowiedz;
        try {
            odpowiedz = await odczytaj(e.rodzaj, [wycinek], {
                signal: this.przerwanie.signal,
                onRetry: (napis, sekundy, proba, max) => this.trybCzytania(true, `${napis} Ponawiam za ${sekundy} s (próba ${proba}/${max})…`)
            });
        } catch (err) {
            if (nr !== this.nr) return; // także przerwanie przez użytkownika
            if (window.ukiLogError) window.ukiLogError('Odczyt wagi', `${err} | HTTP ${err.status ?? '-'}`);
            this.niepowodzenie(err.message === 'BRAK_ZGODY_AI' ? BRAK_ZGODY : err.message);
            return;
        }
        if (nr !== this.nr) return;
        const bezLiczb = this.opis.pola.every(({ id }) => parseSkladNumber(odpowiedz.pola[id]) === null);
        if (odpowiedz.nie_wydruk || bezLiczb) {
            this.niepowodzenie(e.nieWydruk);
            return;
        }
        const poprzedni = await this.formularz.poprzedniPomiar();
        if (nr !== this.nr) return;
        this.czyta = false;
        this.poprzedni = poprzedni;
        this.wyniki[this.ekran] = { wycinek, pola: odpowiedz.pola };
        // Nowe zdjęcie ekranu to nowe liczby: poprawki poprzedniego odczytu przestają obowiązywać.
        for (const id of Object.keys(odpowiedz.pola)) delete this.wpisane[id];
        this.zwolnijFoto();
        // Po pierwszym ekranie kolej na drugi; przy powtórce jednego z nich od razu wracamy do liczb.
        const nastepny = this.ekran + 1;
        if (!this.sprawdzane && nastepny < this.opis.ekrany.length) this.pokazNastepny(nastepny);
        else this.pokazSprawdzenie();
    }

    // ---------- krok 3: sprawdzenie liczb ----------

    // Liczby z odczytu bez zmian (także spoza zakresu oraz kJ i BMI, których nie pokazujemy).
    odczytane() { return Object.assign({}, ...this.wyniki.map((w) => w?.pola)); }

    biezace() { return { ...this.odczytane(), ...this.wpisane }; }

    pokazSprawdzenie() {
        const w = this.opis;
        this.sprawdzane = true;
        const surowe = this.odczytane();
        const { bledy } = w.normalizuj(surowe);
        const pole = ({ id, nazwa, jednostka, grupa, kg }) => {
            const n = parseSkladNumber(surowe[id]);
            // Poprawka z wcześniejszego sprawdzania zostaje, gdy drugi ekran był dodany albo powtórzony.
            const wartosc = this.wpisane[id] ?? (n === null || bledy[id] ? '' : poPolsku(n));
            return `
                <div class="odczyt-wiersz">
                    <label for="odczyt-pole-${id}">${nazwa}<span class="z-sr">${grupa ? `, ${grupa.toLowerCase()}` : ''}${jednostka ? `, ${jednostka}` : ''}</span></label>
                    <span class="odczyt-wartosc">
                        <input type="text" inputmode="decimal" autocomplete="off" id="odczyt-pole-${id}" class="z-in odczyt-pole" data-pole="${id}" value="${esc(wartosc)}" aria-describedby="odczyt-uwaga-${id}">
                        <span class="odczyt-jednostka" aria-hidden="true">${jednostka}</span>
                    </span>
                    ${kg ? `<p id="odczyt-liczone-${id}" class="odczyt-liczone" hidden></p>` : ''}
                    <p id="odczyt-uwaga-${id}" class="odczyt-uwaga" hidden></p>
                </div>`;
        };
        const grupy = [...new Set(w.pola.map((p) => p.grupa).filter(Boolean))];
        const powtorz = (e, i) => `<button type="button" class="z-ghost" data-jeszcze-raz="${i}">${this.wyniki[i] ? e.jeszczeRaz : e.dodaj}</button>`;
        this.pokaz(this.ekranHtml('sprawdz', `Krok 3 z 3 · ${w.nazwa}`, 'Sprawdź liczby', `
            <p class="odczyt-ostrzezenie">Porównaj <strong>każdą</strong> liczbę ${w.porownaj}. AI może się pomylić.</p>
            <div class="odczyt-wycinki"></div>
            <p class="odczyt-drobne">${w.data}</p>
            ${w.innaWaga ? `<div class="odczyt-ostrzezenie odczyt-inna-waga" role="status" hidden>
                <p>${w.innaWaga}</p>
                <button type="button" class="z-ghost" data-zmien-wage>Zmień wagę</button>
            </div>` : ''}
            <div class="odczyt-lista">${w.pola.filter((p) => !p.grupa).map(pole).join('')}</div>
            ${grupy.length ? `<details class="odczyt-czesci">
                <summary>Części ciała (kg)${ikona('chevron-down', 20)}</summary>
                ${grupy.map((g) => `<h3 class="odczyt-grupa">${g}</h3><div class="odczyt-lista">${w.pola.filter((p) => p.grupa === g).map(pole).join('')}</div>`).join('')}
            </details>` : ''}
            <p class="odczyt-drobne">Odczyt przygotowała sztuczna inteligencja (Gemma w Cloudflare). Może zawierać błędy i nie zastępuje lekarza ani dietetyka.</p>
            ${notkaAiHtml('odczyt-notka')}
            <p id="odczyt-blad" class="odczyt-blad" role="alert" hidden></p>
            <button type="button" class="z-btn odczyt-szeroki" data-wstaw>Wstaw do pomiaru</button>
            <p class="odczyt-drobne odczyt-srodkiem">Uzupełni wagę, BF i skład ciała. Obwody, wzrost i zdjęcie zostają bez zmian.</p>
            <div class="odczyt-akcje">
                ${w.ekrany.map(powtorz).join('')}
                <button type="button" class="z-ghost" data-zamknij>Anuluj</button>
            </div>`));
        this.wyniki.forEach((wynik, i) => {
            const img = document.createElement('img');
            img.className = 'odczyt-wycinek';
            img.alt = w.ekrany[i].wycinek;
            img.src = wynik.wycinek;
            this.$('.odczyt-wycinki').append(img);
        });
        this.tresc.querySelectorAll('[data-pole]').forEach((input) => input.addEventListener('input', () => {
            this.wpisane[input.dataset.pole] = input.value;
            this.przelicz();
        }));
        this.$('[data-zmien-wage]')?.addEventListener('click', () => this.zmienWage());
        this.tresc.querySelectorAll('[data-jeszcze-raz]').forEach((b) => b.addEventListener('click', () => this.wybierzPlik(this.waga, Number(b.dataset.jeszczeRaz))));
        this.$('[data-wstaw]').addEventListener('click', () => this.wstaw());
        this.czesciUwaga = false;
        this.przelicz();
    }

    // Uwaga przy każdym polu: { [id]: { tekst, rodzaj } }. „blad” (wpisana wartość spoza zakresu) blokuje wstawienie,
    // „uwaga” podświetla i tylko ostrzega, „brak” to pole, którego model nie odczytał.
    ocen() {
        const surowe = this.odczytane();
        const v = { ...this.biezace(), height: this.formularz.wzrost() };
        const { bledy } = this.opis.normalizuj(v);
        const teksty = {};
        const dodaj = (id, tekst) => { (teksty[id] ??= []).push(tekst); };
        this.opis.uwagi(v).forEach(([id, tekst]) => dodaj(id, tekst));
        porownajZPoprzednim(v, this.poprzedni).forEach((id) => dodaj(id,
            `Waga różni się od poprzedniego pomiaru (${poPolsku(parseSkladNumber(this.poprzedni.weight))} kg) o więcej niż 5%. Sprawdź ${this.opis.porownaj}.`));
        const ocena = {};
        for (const { id, ekran = 0 } of this.opis.pola) {
            const wpisane = id in this.wpisane;
            if (bledy[id]) {
                ocena[id] = wpisane
                    ? { rodzaj: 'blad', tekst: `Poza zakresem. ${przecinki(bledy[id])}. Popraw albo wyczyść.` }
                    : { rodzaj: 'uwaga', tekst: `Odczytana liczba jest poza zakresem. ${przecinki(bledy[id])}. Wpisz ${this.opis.zrodloLiczb} albo zostaw puste.` };
            } else if (teksty[id]) {
                ocena[id] = { rodzaj: 'uwaga', tekst: teksty[id].join(' ') };
            } else if (this.wyniki[ekran] && parseSkladNumber(surowe[id]) === null && puste(this.wpisane[id])) {
                ocena[id] = { rodzaj: 'brak', tekst: `Nie odczytano. Wpisz ${this.opis.zrodloLiczb} albo zostaw puste.` };
            }
        }
        return ocena;
    }

    przelicz() {
        const ocena = this.ocen();
        const liczone = this.opis.naZapis?.(this.biezace()).pola;
        for (const { id, kg } of this.opis.pola) {
            if (kg) {
                const el = this.$(`#odczyt-liczone-${id}`);
                el.hidden = liczone[kg] === null;
                el.textContent = el.hidden ? '' : `liczone z wagi: ${poPolsku(liczone[kg])} kg`;
            }
            const input = this.$(`#odczyt-pole-${id}`);
            const uwaga = this.$(`#odczyt-uwaga-${id}`);
            const { rodzaj, tekst = '' } = ocena[id] ?? {};
            input.classList.toggle('odczyt-pole-uwaga', rodzaj === 'uwaga' || rodzaj === 'blad');
            if (rodzaj === 'blad') input.setAttribute('aria-invalid', 'true');
            else input.removeAttribute('aria-invalid');
            uwaga.classList.toggle('odczyt-uwaga-brak', rodzaj === 'brak');
            uwaga.textContent = tekst;
            uwaga.hidden = !tekst;
        }
        // Zwijana część otwiera się, gdy pojawi się w niej uwaga; zwinięta ręcznie zostaje zwinięta.
        const czesciUwaga = this.opis.pola.some(({ id, grupa }) => grupa && ['uwaga', 'blad'].includes(ocena[id]?.rodzaj));
        if (czesciUwaga && !this.czesciUwaga) this.$('.odczyt-czesci').open = true;
        this.czesciUwaga = czesciUwaga;
        const info = this.$('.odczyt-inna-waga');
        if (info) {
            const brak = (zrodlo) => this.opis.wymaganeRazem.every((id) => parseSkladNumber(zrodlo[id]) === null);
            info.hidden = !(brak(this.odczytane()) && brak(this.biezace()));
        }
        if (!Object.values(ocena).some((o) => o.rodzaj === 'blad')) this.blad('');
        return ocena;
    }

    wstaw() {
        const ocena = this.przelicz();
        const zle = this.opis.pola.find(({ id }) => ocena[id]?.rodzaj === 'blad');
        if (zle) {
            this.blad('Popraw liczby spoza zakresu albo wyczyść te pola.');
            if (zle.grupa) this.$('.odczyt-czesci').open = true;
            this.$(`#odczyt-pole-${zle.id}`).focus();
            return;
        }
        const surowe = this.odczytane();
        const { pola: liczby, przeliczone = [], segmenty = null } = this.opis.naZapis?.(this.biezace())
            ?? { pola: Object.fromEntries(this.opis.pola.map(({ id }) => [id, this.opis.normalizuj(this.biezace()).values[id]])) };
        const pola = Object.fromEntries(Object.entries(liczby).map(([id, n]) => [id, n === null ? null : zaokraglij(id, n)]));
        const poprawione = this.opis.pola
            .filter(({ id, grupa }) => !grupa && id in this.wpisane && parseSkladNumber(this.wpisane[id]) !== parseSkladNumber(surowe[id]))
            .map(({ id, zapis = id }) => zapis);
        const dane = { pola, zrodlo: this.waga, odczyt_ai: true, poprawione, przeliczone, segmenty };
        const { wstaw } = this.formularz;
        this.zamknij(); // najpierw okno: wstawSklad przewija formularz do składu ciała
        wstaw(dane);
    }
}

let pytamOZgode = false;

export const OdczytWagiUI = {
    // Kolejność jak w Diecie: kod AI, dostęp PRO, zgoda. Dopiero potem okno, żeby wybór pliku otwierał się
    // w tym samym stuknięciu co wybór wagi.
    otworz: async (formularz) => {
        if (pytamOZgode || document.getElementById(OKNO_ID)) return;
        if (!wymagajAi(AI_WYLACZONE_POMIARY)) return;
        if (window.PremiumUI && !window.PremiumUI.checkPremium()) {
            window.PremiumUI.showPremiumPaywall();
            return;
        }
        pytamOZgode = true;
        try {
            if (!(await ensureAiConsent())) return;
        } finally {
            pytamOZgode = false;
        }
        new Odczyt(formularz);
    }
};
