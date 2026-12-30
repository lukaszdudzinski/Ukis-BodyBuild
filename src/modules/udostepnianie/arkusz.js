// wyglad: zar
// Arkusz „Udostępnij”: podgląd, szablon, format, okres albo wynik do wyboru i zdjęcia. Obrazek powstaje od razu po
// każdej zmianie, bo Safari pozwala udostępniać tylko tuż po dotknięciu: „Udostępnij” dostaje gotowy plik bez czekania.
import { ikona } from '../wyglad/ikony.js';
import { danePodsumowania, granice, nazwaOkresu, OKRESY, ostatniOkres, przesunOkres, rownyOkres, tekstDoUdostepnienia } from './dane.js';
import { BLAD_ZDJECIA, obrazyAplikacji, zdjecieUzytkownika, zwolnij } from './obrazy.js';
import { obrazek } from './rysuj.js';
import { pasujace } from './szablony/index.js';

const FORMATY = [{ id: 'post', nazwa: 'Post' }, { id: 'relacja', nazwa: 'Relacja' }];
const PODPOWIEDZ = {
    post: 'Na profil. Do relacji albo rolki wybierz Relację, bo Instagram utnie boki.',
    relacja: 'Do relacji i rolki. Na profil wybierz Post.',
};
const FOKUS = 'button:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const zakladki = (nazwa, etykieta, lista, wybrane) => `<div class="z-tabs ud-wybor" role="group" aria-label="${etykieta}">${lista.map((o) => (
    `<button type="button" class="z-tab${o.id === wybrane ? ' z-on' : ''}" data-${nazwa}="${o.id}" aria-pressed="${o.id === wybrane}">${esc(o.nazwa)}</button>`)).join('')}</div>`;

const umiePliki = (plik) => {
    try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [plik] })); } catch (e) { return false; }
};

const zwolnijObrazy = ({ logo, medale }) => [logo, ...medale].forEach(zwolnij);

let otwarty = null;

// tytul: nagłówek arkusza. Co udostępniamy, jedno z:
//   opcje: [{ etykieta, dane }] (gdy jest więcej niż jedna, z listą wyboru o nazwie etykietaOpcji),
//   trainings i dzis: podsumowanie okresu z całej historii.
export function otworzUdostepnianie({ tytul, opcje = null, etykietaOpcji = '', trainings = null, dzis = null }) {
    otwarty?.zamknij();

    const st = {
        opcja: 0,
        okres: trainings && ostatniOkres(trainings, 'miesiac', dzis),
        szablon: null,
        format: 'post',
        zdjecia: [],
        plik: null,
        stan: 'praca', // praca | gotowe | pusto | blad
        komunikat: '',
    };
    let przebieg = 0; // starszy rysunek, który skończy się później, nie może podmienić nowszego
    let adres = null;
    let aplikacja = null; // { klucz, obrazy }
    let udostepnia = false;
    const wroc = document.activeElement;

    const zaslona = document.createElement('div');
    zaslona.className = 'z-sheet-scrim ud-zaslona';
    zaslona.innerHTML = `
        <section class="z-sheet ud" role="dialog" aria-modal="true" aria-labelledby="ud-tytul">
            <div class="z-sheet-grip" aria-hidden="true"></div>
            <div class="z-sheet-head">
                <h2 class="z-hd ud-tytul" id="ud-tytul" tabindex="-1">${esc(tytul)}</h2>
                <button type="button" class="z-ic z-card" data-ud="zamknij" aria-label="Zamknij">${ikona('x', 20)}</button>
            </div>
            <div class="ud-tresc">
                <div class="ud-podglad" data-format="post"><img class="ud-obraz" alt="" hidden><p class="ud-info z-sub"></p></div>
                <div class="ud-ustawienia"></div>
            </div>
            <div class="ud-stopka">
                <p class="ud-komunikat" role="status"></p>
                <button type="button" class="z-btn ud-wyslij" data-ud="wyslij"></button>
            </div>
            <input type="file" accept="image/*" class="ud-plik" hidden>
        </section>`;
    const $ = (s) => zaslona.querySelector(s);
    const pole = $('.ud-plik');

    const dane = () => (trainings ? danePodsumowania(trainings, st.okres, dzis) : opcje[st.opcja].dane);

    // ---------- rysowanie arkusza ----------

    function okresHtml() {
        const { od, do: ostatni } = granice(trainings, st.okres.rodzaj, dzis);
        return `${zakladki('okres', 'Okres', OKRESY.map((o) => ({ id: o.rodzaj, nazwa: o.etykieta })), st.okres.rodzaj)}
            <div class="ud-krok">
                <button type="button" class="z-ic z-card" data-krok="-1" aria-label="Poprzedni okres"${rownyOkres(st.okres, od) ? ' disabled' : ''}>${ikona('chevron-left', 20)}</button>
                <strong class="ud-okres" aria-live="polite">${esc(nazwaOkresu(st.okres))}</strong>
                <button type="button" class="z-ic z-card" data-krok="1" aria-label="Następny okres"${rownyOkres(st.okres, ostatni) ? ' disabled' : ''}>${ikona('chevron-right', 20)}</button>
            </div>`;
    }

    function zdjeciaHtml(maks) {
        const wlasne = st.zdjecia.slice(0, maks);
        const miniatury = wlasne.map((z, i) => `
            <span class="ud-mini"><canvas width="112" height="112" data-mini="${i}" aria-hidden="true"></canvas>
                <button type="button" class="z-ic ud-mini-usun" data-usun="${i}" aria-label="Usuń zdjęcie${maks > 1 ? ` ${i + 1}` : ''}">${ikona('x', 16)}</button></span>`).join('');
        const przycisk = wlasne.length < maks ? 'Dodaj zdjęcie' : maks === 1 ? 'Zmień zdjęcie' : '';
        return `<div class="ud-zdjecia">${miniatury}${przycisk ? `<button type="button" class="z-ghost ud-dodaj" data-ud="dodaj">${ikona('image', 18)} ${przycisk}</button>` : ''}</div>
            <p class="ud-uwaga">${maks > 1 ? 'Możesz dodać do 3 zdjęć. ' : ''}Zdjęcia zostają w telefonie: aplikacja ich nie zapisuje ani nie wysyła.</p>`;
    }

    // Kontrolki rysujemy od nowa po zmianie; fokus wraca na ten sam przycisk.
    function ustawienia() {
        const aktywny = document.activeElement;
        const slad = zaslona.contains(aktywny) && [...aktywny.attributes].find((a) => /^data-(okres|krok|szablon|format|ud|usun)$/.test(a.name));
        const d = dane();
        const szablony = d ? pasujace(d) : [];
        if (!szablony.includes(st.szablon) && d) st.szablon = szablony[0];
        const wiele = opcje && opcje.length > 1;
        $('.ud-ustawienia').innerHTML = [
            wiele ? `<label class="z-lab" for="ud-opcja">${esc(etykietaOpcji)}</label><select id="ud-opcja" class="z-in">${opcje.map((o, i) => `<option value="${i}"${i === st.opcja ? ' selected' : ''}>${esc(o.etykieta)}</option>`).join('')}</select>` : '',
            trainings ? okresHtml() : '',
            szablony.length > 1 ? zakladki('szablon', 'Szablon', szablony, st.szablon.id) : '',
            d ? `${zakladki('format', 'Format', FORMATY, st.format)}<p class="ud-uwaga">${PODPOWIEDZ[st.format]}</p>` : '',
            d ? zdjeciaHtml(st.szablon.zdjec) : '',
        ].join('');
        pole.multiple = !!d && st.szablon.zdjec > 1;
        zaslona.querySelectorAll('[data-mini]').forEach((c) => {
            const { zrodlo, szer, wys } = st.zdjecia[Number(c.dataset.mini)];
            const bok = Math.min(szer, wys);
            c.getContext('2d').drawImage(zrodlo, (szer - bok) / 2, (wys - bok) * 0.3, bok, bok, 0, 0, 112, 112);
        });
        if (slad) ($(`[${slad.name}="${slad.value}"]:not([disabled])`) || $('.ud-ustawienia button:not([disabled])'))?.focus();
    }

    function pokazStan() {
        const obraz = $('.ud-obraz');
        const wyslij = $('.ud-wyslij');
        const gotowe = st.stan === 'gotowe';
        $('.ud-podglad').dataset.format = st.format;
        $('.ud-podglad').setAttribute('aria-busy', String(st.stan === 'praca'));
        obraz.hidden = !obraz.getAttribute('src') || st.stan === 'pusto' || st.stan === 'blad';
        $('.ud-info').textContent = { pusto: 'W tym okresie nie ma treningów. Wybierz inny okres.', blad: 'Nie udało się przygotować obrazka.' }[st.stan]
            || (obraz.hidden ? 'Przygotowuję obrazek…' : '');
        const natywne = !st.plik || umiePliki(st.plik);
        wyslij.disabled = st.stan === 'praca' || st.stan === 'pusto';
        wyslij.innerHTML = st.stan === 'blad' ? `${ikona('rotate-ccw', 20)} Spróbuj ponownie`
            : natywne ? `${ikona('share', 20)} Udostępnij` : `${ikona('download', 20)} Pobierz obrazek`;
        wyslij.dataset.gotowe = String(gotowe);
        $('.ud-komunikat').textContent = st.komunikat;
    }

    async function rysuj() {
        const nr = ++przebieg;
        const d = dane();
        st.plik = null;
        st.stan = d ? 'praca' : 'pusto';
        pokazStan();
        if (!d) return;
        try {
            const klucz = JSON.stringify(d.medale || []);
            if (aplikacja?.klucz !== klucz) {
                const obrazy = await obrazyAplikacji(d.medale);
                if (nr !== przebieg) { zwolnijObrazy(obrazy); return; }
                if (aplikacja) zwolnijObrazy(aplikacja.obrazy);
                aplikacja = { klucz, obrazy };
            }
            const blob = await obrazek({ szablon: st.szablon, format: st.format, dane: d, obrazy: aplikacja.obrazy, zdjecia: st.zdjecia });
            if (nr !== przebieg) return;
            st.plik = new File([blob], `uki-bodybuild-${d.typ}.png`, { type: 'image/png' });
            const nowy = URL.createObjectURL(blob);
            const obraz = $('.ud-obraz');
            obraz.src = nowy;
            obraz.alt = `Podgląd obrazka. ${tekstDoUdostepnienia(d).split('. Uki BodyBuild:')[0]}`;
            if (adres) URL.revokeObjectURL(adres);
            adres = nowy;
            st.stan = 'gotowe';
        } catch (e) {
            if (nr !== przebieg) return;
            console.warn('Udostępnianie: obrazek nie powstał', e);
            st.stan = 'blad';
        }
        pokazStan();
    }

    function zmiana(nowe = {}) {
        Object.assign(st, { komunikat: '' }, nowe);
        ustawienia();
        return rysuj();
    }

    // ---------- działania ----------

    async function dodajZdjecia(pliki) {
        const maks = st.szablon.zdjec;
        const nowe = [];
        let blad = '';
        for (const plik of [...pliki].slice(0, maks)) {
            try {
                nowe.push(await zdjecieUzytkownika(plik));
            } catch (e) {
                blad = BLAD_ZDJECIA;
            }
        }
        if (otwarty !== ja) { nowe.forEach(zwolnij); return; } // arkusz zamknięto w trakcie wczytywania
        if (nowe.length) {
            const zostaja = maks === 1 ? [] : st.zdjecia.slice(0, Math.max(0, maks - nowe.length));
            st.zdjecia.filter((z) => !zostaja.includes(z)).forEach(zwolnij);
            await zmiana({ zdjecia: [...zostaja, ...nowe], komunikat: blad });
        } else {
            st.komunikat = blad;
            pokazStan();
        }
    }

    function pobierz() {
        const a = document.createElement('a');
        a.href = adres;
        a.download = st.plik.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        st.komunikat = 'Obrazek jest w pobranych plikach.';
        pokazStan();
    }

    // Bez „await” przed navigator.share: inaczej Safari uzna, że minęło już za dużo od dotknięcia.
    function wyslij() {
        if (st.stan === 'blad') { rysuj(); return; }
        if (!st.plik || udostepnia) return;
        if (!umiePliki(st.plik)) { pobierz(); return; }
        udostepnia = true;
        navigator.share({ files: [st.plik], text: tekstDoUdostepnienia(dane()) }).then(() => { st.komunikat = ''; }, (e) => {
            if (e?.name === 'AbortError') return; // rezygnacja w oknie telefonu
            st.komunikat = 'Telefon nie otworzył okna udostępniania. Spróbuj jeszcze raz albo przytrzymaj podgląd i zapisz obrazek.';
        }).finally(() => { udostepnia = false; if (otwarty === ja) pokazStan(); });
    }

    function klawisz(e) {
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            zamknij();
        } else if (e.key === 'Tab') {
            const el = [...zaslona.querySelectorAll(FOKUS)].filter((x) => x.getClientRects().length);
            const i = el.indexOf(document.activeElement);
            e.preventDefault();
            el[i < 0 ? (e.shiftKey ? el.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + el.length) % el.length]?.focus();
        }
    }

    function zamknij() {
        if (otwarty !== ja) return;
        otwarty = null;
        przebieg++;
        document.removeEventListener('keydown', klawisz);
        zaslona.remove();
        if (adres) URL.revokeObjectURL(adres);
        st.zdjecia.forEach(zwolnij);
        if (aplikacja) zwolnijObrazy(aplikacja.obrazy);
        if (wroc?.isConnected) wroc.focus?.();
    }

    zaslona.addEventListener('click', (e) => {
        if (e.target === zaslona) { zamknij(); return; }
        const b = e.target.closest('button');
        if (!b) return;
        const { ud, okres, krok, szablon, format, usun } = b.dataset;
        if (ud === 'zamknij') zamknij();
        else if (ud === 'wyslij') wyslij();
        else if (ud === 'dodaj') { pole.value = ''; pole.click(); }
        else if (okres) zmiana({ okres: ostatniOkres(trainings, okres, dzis) });
        else if (krok) zmiana({ okres: przesunOkres(st.okres, Number(krok)) });
        else if (szablon) zmiana({ szablon: pasujace(dane()).find((s) => s.id === szablon) });
        else if (format) zmiana({ format });
        else if (usun) {
            zwolnij(st.zdjecia[Number(usun)]);
            zmiana({ zdjecia: st.zdjecia.filter((_, i) => i !== Number(usun)) });
        }
    });
    zaslona.addEventListener('change', (e) => {
        if (e.target === pole) dodajZdjecia(pole.files);
        else if (e.target.id === 'ud-opcja') zmiana({ opcja: Number(e.target.value) });
    });

    const ja = { zamknij };
    otwarty = ja;
    document.body.appendChild(zaslona);
    document.addEventListener('keydown', klawisz);
    $('.ud-tytul').focus();
    zmiana();
    return ja;
}
