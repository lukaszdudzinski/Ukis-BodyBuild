// wyglad: zar
import { ensureAiConsent, assertAiConsent, AI_DOPISEK } from '../ai/aiConsent.js';
import { zbierzDaneEdwarda } from '../ai/edwardDane.js';
import { notkaAiHtml, AI_LIMIT_WYCZERPANY, naglowkiAi, limitTelefonuZOdpowiedzi } from '../ai/aiBezplatne.js';
import { wymagajAi, wylaczoneZOdpowiedzi } from '../ai/aiWylaczone.js';
import { porownajWTle } from '../ai/porownanie.js';
import { marked } from '../../../libs/marked/marked.esm.js'; // marked 18.4.1, kopia lokalna (start bez internetu)
import { ikona } from '../wyglad/ikony.js';
import { bezpiecznyHtml } from '../wyglad/bezpiecznyHtml.js';

// Dane użytkownika (tekst wiadomości, pseudonim) wchodzą do innerHTML tylko przez esc().
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Komunikaty Edwarda przy problemach z odpowiedzią (ton: zlecenie 53, 2026-12-17).
export const EDWARD_BLEDY = {
    brakAdresu: 'Nie mogę się połączyć, ponieważ brakuje adresu serwera AI. Ustawisz go w Profilu, w sekcji Zaawansowane.',
    // Wspólny tekst wyczerpanego limitu (aiBezplatne.js, zlecenie 56): ten sam w czacie, Analizach AI i Diecie.
    limit: AI_LIMIT_WYCZERPANY,
    pustaOdpowiedz: 'Przepraszam, nie udało mi się przygotować odpowiedzi. Zadaj, proszę, pytanie jeszcze raz.',
    polaczenie: 'Przepraszam, nie udało się połączyć z serwerem AI. Sprawdź połączenie z internetem i spróbuj ponownie za chwilę.'
};

export const ChatUI = {
    init: () => {
        // Inject chat HTML into body if not present
        if (!document.getElementById('edward-chat-widget')) {
            const chatHtml = `
                <!-- Przycisk czatu: koło akcentu motywu nad paskiem dolnym (spec 6.2, .z-fab w components.css) -->
                <button type="button" id="edward-chat-toggle" class="z-ic z-ic-acc z-fab" aria-label="Czat z Edwardem"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="7" width="16" height="12" rx="3"/><path d="M12 7V4M9 13h.01M15 13h.01"/></svg></button>

                <!-- Okno czatu: cały ekran (spec 8.3), style w styles/zar/ekrany/edward.css -->
                <div id="edward-chat-window" role="dialog" aria-modal="true" aria-label="Czat z Edwardem">
                    <header class="z-chat-head">
                        <span class="z-chat-ikona" aria-hidden="true">${ikona('bot', 24)}</span>
                        <div class="z-head-txt">
                            <h2 class="z-hd z-chat-tytul">Trener Edward</h2>
                            <p class="z-sub">Asystent AI (model Gemma)</p>
                        </div>
                        <button type="button" id="edward-chat-close" class="z-ic z-card" aria-label="Zamknij czat">${ikona('x')}</button>
                    </header>

                    <div id="edward-chat-messages" class="z-chat-lista" aria-live="polite">
                        <div class="z-chat-msg z-chat-edward">
                            <div class="z-mut z-chat-autor">Edward</div>
                            <div class="z-chat-dymek z-card">Witaj, jestem Edward, wirtualny trener oparty na sztucznej inteligencji (AI). Pomogę Ci w sprawach treningu, odżywiania i regeneracji, opierając się na danych zapisanych w aplikacji. O co chcesz zapytać?</div>
                        </div>
                        <!-- Notka o bezpłatnym modelu AI pod powitaniem: przewija się z rozmową, nie zabiera miejsca na 320 px -->
                        ${notkaAiHtml('z-chat-notka')}
                    </div>

                    <p class="z-mut z-chat-dopisek">${AI_DOPISEK}</p>

                    <div class="z-chat-pole">
                        <input type="text" id="edward-chat-input" class="z-in z-chat-wejscie" placeholder="Napisz do Edwarda…" aria-label="Wiadomość do Edwarda" autocomplete="off">
                        <button type="button" id="edward-chat-send" class="z-ic z-ic-acc z-chat-wyslij" aria-label="Wyślij">${ikona('send', 22)}</button>
                    </div>
                </div>
            `;
            document.body.insertAdjacentHTML('beforeend', chatHtml);
            ChatUI.bindEvents();
        }
    },

    bindEvents: () => {
        
        const toggleBtn = document.getElementById('edward-chat-toggle');
        
        // --- DRAGGABLE LOGIC ---
        let isDragging = false;
        let hasDragged = false;
        let startY, startX, initialBottom, initialRight;
        
        const onTouchStart = (e) => {
            isDragging = true;
            hasDragged = false;
            toggleBtn.style.transition = 'none';
            const touch = e.touches ? e.touches[0] : e;
            startY = touch.clientY;
            startX = touch.clientX;
            initialBottom = parseInt(window.getComputedStyle(toggleBtn).bottom, 10);
            initialRight = parseInt(window.getComputedStyle(toggleBtn).right, 10);
        };
        
        const onTouchMove = (e) => {
            if (!isDragging) return;
            const touch = e.touches ? e.touches[0] : e;
            const dy = startY - touch.clientY;
            const dx = startX - touch.clientX;
            
            if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
                hasDragged = true;
                e.preventDefault(); // prevent scroll only when actually dragging
            }
            
            let newBottom = initialBottom + dy;
            let newRight = initialRight + dx;
            
            if (newBottom < 80) newBottom = 80;
            if (newRight < 10) newRight = 10;
            if (newRight > window.innerWidth - 70) newRight = window.innerWidth - 70;
            if (newBottom > window.innerHeight - 70) newBottom = window.innerHeight - 70;

            toggleBtn.style.bottom = newBottom + 'px';
            toggleBtn.style.right = newRight + 'px';
        };
        
        const onTouchEnd = (e) => {
            isDragging = false;
            toggleBtn.style.transition = 'transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
        };

        if (toggleBtn) {
            toggleBtn.addEventListener('touchstart', onTouchStart, {passive: false});
            toggleBtn.addEventListener('touchmove', onTouchMove, {passive: false});
            toggleBtn.addEventListener('touchend', onTouchEnd);
            toggleBtn.addEventListener('mousedown', onTouchStart);
            window.addEventListener('mousemove', onTouchMove, {passive: false});
            window.addEventListener('mouseup', onTouchEnd);
            
            // Prevent click if dragged
            toggleBtn.addEventListener('click', (e) => {
                if (hasDragged) {
                    e.stopImmediatePropagation();
                    e.preventDefault();
                }
            });
        }
        // -----------------------
        

        const closeBtn = document.getElementById('edward-chat-close');
        const chatWindow = document.getElementById('edward-chat-window');
        const sendBtn = document.getElementById('edward-chat-send');
        const input = document.getElementById('edward-chat-input');

        toggleBtn.addEventListener('click', () => {
            if (!wymagajAi()) return;
            if (window.PremiumUI && !window.PremiumUI.checkPremium()) {
                window.PremiumUI.showPremiumPaywall();
                return;
            }
            const isHidden = chatWindow.style.display === 'none' || chatWindow.style.display === '';
            chatWindow.style.display = isHidden ? 'flex' : 'none';
            document.body.classList.toggle('z-edward-otwarty', isHidden);
            if (isHidden) {
                // Dymek kontekstowy nie zostaje nad otwartym czatem.
                const dymek = document.getElementById('edward-contextual-bubble');
                if (dymek) dymek.remove();
                input.focus();
                toggleBtn.style.display = 'none';
            }
        });

        const zamknij = (oddajFokus = true) => {
            chatWindow.style.display = 'none';
            document.body.classList.remove('z-edward-otwarty');
            toggleBtn.style.display = 'flex';
            if (oddajFokus) toggleBtn.focus();
        };
        closeBtn.addEventListener('click', () => zamknij());
        // Escape zamyka czat (okno jest modalne).
        chatWindow.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') zamknij();
        });
        // Zmiana zakładki (także programowa: Strefa trenera, wyłączone sekcje) zamyka czat,
        // żeby klasa chowająca aplikację nie została przy ukrytym oknie.
        document.addEventListener('tabChanged', () => {
            if (document.body.classList.contains('z-edward-otwarty')) zamknij(false);
        });

        sendBtn.addEventListener('click', ChatUI.sendMessage);
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') ChatUI.sendMessage();
        });
    },

    showContextualBubble: (message, clickable = true) => {
        let bubble = document.getElementById('edward-contextual-bubble');
        if (bubble) bubble.remove();

        const toggleBtn = document.getElementById('edward-chat-toggle');
        // Jeśli okno czatu jest otwarte, nie pokazujemy dymka tylko wrzucamy wiadomość
        if (toggleBtn && toggleBtn.style.display === 'none') {
            ChatUI.appendMessage(message, 'edward');
            return;
        }
        if (!toggleBtn) {
            console.warn("ChatUI nie jest zainicjowany. Dymek zignorowany.");
            return;
        }

        const currentBottom = parseInt(window.getComputedStyle(toggleBtn).bottom, 10) || 90;
        const currentRight = parseInt(window.getComputedStyle(toggleBtn).right, 10) || 20;

        bubble = document.createElement('div');
        bubble.id = 'edward-contextual-bubble';
        bubble.className = 'z-card z-edward-dymek' + (clickable ? ' z-klik' : '');
        // Położenie nad przyciskiem (przycisk można przeciągać); reszta wyglądu w edward.css.
        bubble.style.bottom = (currentBottom + 75) + 'px';
        bubble.style.right = currentRight + 'px';

        const contentDiv = document.createElement('div');
        contentDiv.innerHTML = message;
        bubble.appendChild(contentDiv);
        document.body.appendChild(bubble);

        // Animacja wejścia (klasa .z-on; przy prefers-reduced-motion bez przejścia)
        requestAnimationFrame(() => bubble.classList.add('z-on'));

        const schowaj = () => {
            bubble.classList.remove('z-on');
            setTimeout(() => bubble.remove(), 400);
        };

        if (clickable) {
            bubble.addEventListener('click', () => {
                if (!wymagajAi()) return;
                if (window.PremiumUI && !window.PremiumUI.checkPremium()) {
                    window.PremiumUI.showPremiumPaywall();
                    return;
                }
                schowaj();
                toggleBtn.click(); // Otwórz czat
                ChatUI.appendMessage(message, 'edward'); // Dodaj do historii
            });
        }

        // Automatyczne zniknięcie po 6 sekundach jeśli nie kliknięto
        setTimeout(() => {
            if (document.getElementById('edward-contextual-bubble')) {
                schowaj();
            }
        }, 6000);
    },

    appendMessage: (text, sender) => {
        const messagesDiv = document.getElementById('edward-chat-messages');
        if (!messagesDiv) return;
        const isUser = sender === 'user';
        
        // Użytkownik: tekst i pseudonim przez esc(); Edward: odpowiedź przez marked i bezpiecznyHtml.
        const autor = isUser ? (localStorage.getItem('userNick') || 'Ty') : 'Edward';
        const html = `
            <div class="z-chat-msg ${isUser ? 'z-chat-user' : 'z-chat-edward'}">
                <div class="z-mut z-chat-autor">${esc(autor)}</div>
                <div class="z-chat-dymek${isUser ? '' : ' z-card'}">${isUser ? esc(text) : bezpiecznyHtml(marked.parse(text))}</div>
            </div>
        `;

        messagesDiv.insertAdjacentHTML('beforeend', html);
        messagesDiv.scrollTop = messagesDiv.scrollHeight;
    },

    showTyping: () => {
        const messagesDiv = document.getElementById('edward-chat-messages');
        const html = `
            <div id="edward-typing" class="z-chat-msg z-chat-edward">
                <div class="z-mut z-chat-autor">Edward</div>
                <div class="z-chat-dymek z-card z-chat-pisze"><span class="z-sr">Edward pisze</span><span class="z-chat-kropka" aria-hidden="true"></span><span class="z-chat-kropka" aria-hidden="true"></span><span class="z-chat-kropka" aria-hidden="true"></span></div>
            </div>
        `;
        messagesDiv.insertAdjacentHTML('beforeend', html);
        messagesDiv.scrollTop = messagesDiv.scrollHeight;
    },

    removeTyping: () => {
        const typing = document.getElementById('edward-typing');
        if (typing) typing.remove();
    },

    sendMessage: async () => {
        const input = document.getElementById('edward-chat-input');
        const text = input.value.trim();
        if (!text) return;

        if (!wymagajAi()) return;
        // Zgoda na AI przed pierwszym wysłaniem (aiConsent.js): bez niej wiadomość zostaje w polu.
        if (!(await ensureAiConsent())) return;
        assertAiConsent();

        input.value = '';
        ChatUI.appendMessage(text, 'user');
        
        // Ensure URL is configured or use default fallback
        let workerUrl = localStorage.getItem('dietWorkerUrl') || 'https://uki-dieta.lukasz-dudzinski.workers.dev';
        if (!workerUrl) {
            ChatUI.appendMessage(EDWARD_BLEDY.brakAdresu, 'edward');
            return;
        }

        ChatUI.showTyping();

        try {
            // Podsumowanie danych z aplikacji (edwardDane.js, zlecenie 53): treningi, pomiary, dieta, cel i początek
            // ostatniej Analizy AI. Tylko po zgodzie na AI; błąd odczytu nie blokuje pytania.
            let dataSummary = '';
            try {
                dataSummary = await zbierzDaneEdwarda();
            } catch (e) { console.warn('Nie udało się przygotować danych dla Edwarda.', e); }

            const zapytanie = {
                images: [],
                imageBase64: null,
                contextText: text, // samo pytanie; zasady Edwarda są na serwerze
                dataSummary,
                action: "chat"
            };
            const response = await fetch(workerUrl, {
                method: "POST",
                headers: naglowkiAi(), // z identyfikatorem telefonu do dziennego limitu (zlecenie 63)
                body: JSON.stringify(zapytanie)
            });

            if (!response.ok) {
                const errorData = await response.text();
                const wylaczone = wylaczoneZOdpowiedzi(errorData);
                if (wylaczone) throw Object.assign(new Error(wylaczone), { dlaUzytkownika: true });
                // Dzienny limit tego telefonu (serwer: 429 limit-telefonu): komunikat z liczbą z serwera.
                const limitTelefonu = limitTelefonuZOdpowiedzi(errorData);
                if (limitTelefonu) throw Object.assign(new Error(limitTelefonu), { dlaUzytkownika: true });
                if (errorData.includes("exceeded your current quota") || errorData.includes("Quota exceeded") || response.status === 429) {
                    throw new Error(EDWARD_BLEDY.limit);
                }
                throw new Error(errorData);
            }

            const data = await response.json();
            ChatUI.removeTyping();
            
            if (data.response) {
                ChatUI.appendMessage(data.response, 'edward');
                // Tylko u właściciela: to samo pytanie w tle do Gemini, do dziennika porównań. Bez `await`.
                porownajWTle({ rodzaj: 'czat', url: workerUrl, body: zapytanie, gemma: data.response, modelGemma: response.headers?.get('X-Ukis-AI') });
            } else {
                ChatUI.appendMessage(EDWARD_BLEDY.pustaOdpowiedz, 'edward');
            }

        } catch (error) {
            console.error("Chat Error:", error);
            ChatUI.removeTyping();
            const czytelny = error && (error.message === EDWARD_BLEDY.limit || error.dlaUzytkownika);
            ChatUI.appendMessage(czytelny ? error.message : EDWARD_BLEDY.polaczenie, 'edward');
        }
    }
};

window.ChatUI = ChatUI;
