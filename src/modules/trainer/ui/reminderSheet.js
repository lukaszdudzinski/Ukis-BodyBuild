// Arkusz „Przypomnienie”: gotowy tekst do zmiany i cztery drogi wysyłki (SMS, komunikator, e-mail,
// kopiowanie). Nic nie wysyła się samo: SMS i e-mail to zwykłe linki, a komunikator i schowek
// działają dopiero po kliknięciu trenera.
import { h, icon } from './dom.js';
import { openSheet } from './sheet.js';
import { reminderText, smsHref, mailHref } from '../trainerPaymentsSummary.js';

const fullName = (c) => `${c.firstName || ''} ${c.lastName || ''}`.trim();

export function reminderSheet(ctx, { client, charges, payments, remind }) {
    return openSheet(ctx, {
        label: 'Przypomnienie o płatności',
        title: 'Przypomnienie',
        build: (body) => {
            const area = h('textarea', { class: 'in', rows: 11, 'aria-label': 'Tekst przypomnienia' });
            area.value = reminderText({ client, charges, payments, remind });
            const phone = String(client.phone || '').trim();
            const email = String(client.email || '').trim();

            // Link z aktualnym tekstem; bez numeru albo adresu: nieaktywny przycisk z podpowiedzią.
            const action = (name, ico, sub, href, missing) => {
                const content = [icon(ico), name, h('small', {}, href ? sub : missing)];
                if (!href) return { el: h('button', { type: 'button', class: 'tz-pay-send', disabled: true }, content), update: () => {} };
                const el = h('a', { class: 'tz-pay-send', href: href(area.value) }, content);
                return { el, update: () => el.setAttribute('href', href(area.value)) };
            };
            const sms = action('SMS', 'phone', phone, phone && ((t) => smsHref(phone, t)), 'brak telefonu w danych klienta');
            const mail = action('E-mail', 'mail', email, email && ((t) => mailHref(email, t)), 'brak e-maila w danych klienta');
            area.addEventListener('input', () => { sms.update(); mail.update(); });

            const copy = async (done) => {
                try { await navigator.clipboard.writeText(area.value); ctx.toast(done); } catch (e) { ctx.toast('Nie udało się skopiować.'); }
            };
            const app = h('button', { type: 'button', class: 'tz-pay-send', onclick: async () => {
                if (typeof navigator.share === 'function') {
                    try { await navigator.share({ text: area.value }); return; } catch (e) {
                        if (e && e.name === 'AbortError') return; // anulowane przez trenera
                    }
                }
                await copy('Skopiowano, wklej w komunikatorze');
            } }, icon('message-circle'), 'Komunikator', h('small', {}, 'WhatsApp, Messenger…'));

            body.append(...[
                h('p', { class: 'sub' }, `Do: ${fullName(client)}. Gotowy tekst, możesz go zmienić.`),
                area,
                h('div', { class: 'tz-pay-sends' }, sms.el, app, mail.el),
                h('button', { type: 'button', class: 'ghost tz-pay-wide', onclick: () => copy('Skopiowano.') }, icon('copy'), 'Kopiuj tekst'),
                h('p', { class: 'mut' }, 'Wysyłasz sam. Aplikacja otwiera SMS, wybrany komunikator albo pocztę z gotowym tekstem i numerem lub adresem klienta.'),
            ].filter(Boolean));
        },
    });
}
