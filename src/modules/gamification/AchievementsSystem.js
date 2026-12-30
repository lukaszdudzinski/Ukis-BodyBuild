import { rozpiszSuperserie } from '../cardio/cardio.js';
import { liftedKg } from '../../data/exerciseTraits.js';
import { medalHtml } from './medaleObrazy.js';
import { odznakiZHistorii } from './odznakiModel.js';
import { medalMiesiaca, nazwaMiesiaca, sprawdzWyzwania } from './Wyzwania.js';
import { localDateStr } from '../notebook/notebookModel.js';

// Powiadomienia mają jedno miejsce na ekranie, więc kilka odznak naraz pokazujemy po kolei.
const kolejka = [];
let pokazywane = false;

export const AchievementsSystem = {
    // Definicje osiągnięć; rysunek medalu: medaleObrazy.js.
    achievementsDef: {
        'first_100': { id: 'first_100', title: 'Klub 100', description: '100 kg w dowolnym ćwiczeniu' },
        'iron_will': { id: 'iron_will', title: 'Żelazna Wola', description: '5 treningów w jednym tygodniu' },
        'volume_king': { id: 'volume_king', title: 'Król Objętości', description: 'ponad 10 000 kg na jednym treningu' },
        'streak_3': { id: 'streak_3', title: 'Dyscyplina', description: '3 dni treningowe pod rząd' }
    },

    getEarnedAchievements: () => {
        let earned = [];
        try {
            const data = localStorage.getItem('uki_achievements');
            if (data) earned = JSON.parse(data);
        } catch(e) {}
        return Array.isArray(earned) ? earned : [];
    },

    earnAchievement: (id) => {
        const earned = AchievementsSystem.getEarnedAchievements();
        if (!earned.includes(id) && AchievementsSystem.achievementsDef[id]) {
            earned.push(id);
            localStorage.setItem('uki_achievements', JSON.stringify(earned));
            AchievementsSystem.showNotification(AchievementsSystem.achievementsDef[id]);
            document.dispatchEvent(new CustomEvent('odznakaZdobyta'));
        }
    },

    showNotification: (achievement) => {
        kolejka.push(achievement);
        if (!pokazywane) AchievementsSystem._pokazNastepne();
    },

    _pokazNastepne: () => {
        // Otwarty arkusz albo okno ma pierwszeństwo: okienko czeka, żeby nie zasłonić przycisków.
        if (kolejka.length && [...document.querySelectorAll('[aria-modal="true"]')].some((e) => e.getClientRects().length)) {
            pokazywane = true;
            setTimeout(AchievementsSystem._pokazNastepne, 500);
            return;
        }
        const achievement = kolejka.shift();
        pokazywane = !!achievement;
        if (!achievement) return;
        const notif = document.createElement('div');
        notif.className = 'odznaka-nowa';
        notif.setAttribute('role', 'status');
        notif.innerHTML = `<button type="button">
            <span class="odznaka-nowa-medal">${medalHtml(achievement.medal || achievement.id)}</span>
            <span class="odznaka-nowa-tekst">
                <span class="z-mut">Nowa odznaka</span>
                <strong class="z-hd">${achievement.title}</strong>
                <span class="odznaka-nowa-opis">${achievement.description}</span>
                <span class="odznaka-nowa-link">Zobacz w Profilu</span>
            </span></button>`;
        document.body.appendChild(notif);
        const zniknij = setTimeout(() => {
            notif.classList.add('odznaka-znika');
            setTimeout(() => {
                notif.remove();
                AchievementsSystem._pokazNastepne();
            }, 450);
        }, 5000);
        notif.querySelector('button').addEventListener('click', () => {
            if (notif.classList.contains('odznaka-znika')) return;
            clearTimeout(zniknij);
            notif.remove();
            kolejka.length = 0; // pozostałe nowe odznaki widać na otwieranym ekranie
            pokazywane = false;
            window.OdznakiUI?.otworz(achievement.id);
        });
    },

    // Po zapisaniu treningu (jest już w historii). Trening jest zapisany, więc żaden błąd stąd nie może przerwać zakończenia.
    checkPostTrainingAchievements: async (sessionData) => {
        try {
            AchievementsSystem._sprawdzSesje(sessionData);
        } catch (e) {
            console.warn('Odznaki: nie udało się sprawdzić', e);
        }
        await AchievementsSystem.sprawdzHistorie();
    },

    // Cała historia, także kartki z Zeszytu: Zeszyt zapisuje się w trakcie pisania i nie ma „Zakończ”, więc odznaki
    // sprawdzamy po wyjściu z niego i po wejściu do Profilu, a nie po każdej cyfrze.
    sprawdzHistorie: async () => {
        let historia = null;
        try {
            historia = window.DatabaseManager ? await window.DatabaseManager.getTrainings() : [];
            historia.forEach(AchievementsSystem._sprawdzSesje);
            odznakiZHistorii(historia).forEach(AchievementsSystem.earnAchievement);
        } catch (e) {
            console.warn('Odznaki: nie udało się sprawdzić', e);
        }
        if (!historia) return; // bez odczytu historii cele wyszłyby za niskie
        try {
            const nowe = sprawdzWyzwania(historia, localDateStr());
            nowe.forEach(({ miesiac, stopien, maszyna }) => AchievementsSystem.showNotification({
                id: `miesiac-${miesiac}`,
                title: nazwaMiesiaca(miesiac),
                medal: medalMiesiaca(miesiac, { stopien, maszyna }),
                description: stopien === 'zloto' ? 'Oba wyzwania miesiąca wykonane' : 'Jedno wyzwanie miesiąca wykonane',
            }));
            if (nowe.length) document.dispatchEvent(new CustomEvent('odznakaZdobyta'));
        } catch (e) {
            console.warn('Wyzwania: nie udało się sprawdzić', e);
        }
    },

    _sprawdzSesje: (sessionData) => {
        // Obliczanie objętości
        let totalVolume = 0;
        let maxWeight = 0;

        if (sessionData && sessionData.exercises) {
            // Serie z superserii liczą się tak samo jak zwykłe.
            rozpiszSuperserie(sessionData.exercises).forEach(ex => {
                if (Array.isArray(ex.sets)) {
                    ex.sets.filter(Boolean).forEach(set => {
                        const w = liftedKg(ex.name, parseFloat(set.weight)); // odciążenie nie jest podniesionym ciężarem
                        const r = parseInt(set.reps) || 0;
                        totalVolume += (w * r);
                        if (r > 0 && w > maxWeight) maxWeight = w; // sam ciężar bez powtórzeń to jeszcze nie seria
                    });
                }
            });
        }

        if (maxWeight >= 100) {
            AchievementsSystem.earnAchievement('first_100');
        }

        if (totalVolume > 10000) {
            AchievementsSystem.earnAchievement('volume_king');
        }
    }
};

window.AchievementsSystem = AchievementsSystem;
