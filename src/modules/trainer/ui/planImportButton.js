// „Wczytaj z pliku” w planach klienta: plik planu (.bodybuild) → szkic nowego planu w edytorze. Zapis robi dopiero edytor,
// z jego sprawdzaniem i pytaniem o zastąpienie aktywnego planu. Plik to obce dane: parsePlanFile sprawdza go i czyści teksty.
import { h, icon } from './dom.js';
import { parsePlanFile, planFromFile, PLAN_FILE_MESSAGES, PLAN_FILE_MAX_CHARS } from '../trainerPlanFile.js';
import { putPlanDraft, planDraftFor } from './planEditScreen.js';

export function planImportButton(ctx, client) {
    // Bez „accept”: iOS wyszarza pliki o nieznanym rozszerzeniu.
    const input = h('input', { type: 'file', class: 'tz-sr', tabindex: '-1', 'aria-hidden': 'true' });
    const button = h('button', { type: 'button', class: 'ghost', onclick: () => input.click() }, icon('arrow-down'), 'Wczytaj z pliku');
    input.addEventListener('change', async () => {
        const file = input.files && input.files[0];
        input.value = '';
        if (!file) return;
        button.disabled = true;
        try {
            // Znak w UTF-8 ma najwyżej 4 bajty: większego pliku nie ma po co czytać.
            const res = file.size > PLAN_FILE_MAX_CHARS * 4 ? { ok: false, error: 'FORMAT' } : parsePlanFile(await file.text());
            if (!button.isConnected) return;
            if (!res.ok) { ctx.toast(res.error === 'USZKODZONY' ? 'Plik planu jest uszkodzony.' : PLAN_FILE_MESSAGES[res.error]); return; }
            if (planDraftFor(ctx, client.id, null) && !(await ctx.confirm({
                title: 'Zastąpić niezapisany szkic planu?', text: 'Ten klient ma szkic nowego planu. Plan z pliku zajmie jego miejsce.', okLabel: 'Zastąp',
            }))) return;
            if (!button.isConnected) return;
            const settings = ctx.vault.list('trainer_settings')[0] || null;
            await putPlanDraft(ctx, client.id, null, planFromFile(res.file, { client, settings, today: new Date() }));
            if (!button.isConnected) return;
            ctx.toast('Plan wczytany. Sprawdź go i dotknij „Zapisz”.');
            ctx.show('plan-edit', { clientId: client.id });
        } catch (e) {
            console.error('[Strefa trenera] plan z pliku:', e && e.message);
            ctx.toast('Nie udało się wczytać pliku. Spróbuj jeszcze raz.');
        } finally {
            button.disabled = false;
        }
    });
    return [button, input];
}
