// Uma conferência por chegada: aprovação e reposição não apagam não conformidades anteriores.
const CoreInspection = {
    drafts: new Map(),
    component: 'CONJUNTO ROTATIVO',
    service: 'ANÁLISE DO CONJUNTO NOVO',
    task(receiptId) { return this.service + '/' + receiptId; },
    receiptForTask(task) { return task.startsWith(this.service + '/') ? task.slice(this.service.length + 1) : null; },
    savedTime(logs, receipt) {
        return [...logs].reverse().find(log => log.service === this.service && log.receipt_id === receipt.receipt_id) ||
            [...logs].reverse().find(log => log.service === this.service && !log.receipt_id &&
                Date.parse(log.end_time) >= Date.parse(receipt.timestamp));
    },
    rescueLegacyTimer(orderId, receipt, logs) {
        // Uma aba da versão anterior pode ter um teste já em execução ou pausado.
        const base = orderId + '_' + this.component + '_';
        const startKey = 'timer_' + base + this.service;
        const pausedKey = 'timer_paused_' + base + this.service;
        const start = localStorage.getItem(startKey);
        const paused = localStorage.getItem(pausedKey);
        if (start === null && paused === null) return;
        const firstArrival = logs.filter(log => log.action === 'RECEBIMENTO_CONJUNTO_NOVO').length === 1;
        const fromThisArrival = start ? Date.parse(start) >= Date.parse(receipt.timestamp) : firstArrival;
        if (!fromThisArrival) return;
        const task = this.task(receipt.receipt_id);
        const newStart = 'timer_' + base + task;
        const newPaused = 'timer_paused_' + base + task;
        if (localStorage.getItem(newStart) !== null || localStorage.getItem(newPaused) !== null) return;
        if (start !== null) localStorage.setItem(newStart, start);
        if (paused !== null) localStorage.setItem(newPaused, paused);
        localStorage.removeItem(startKey);
        localStorage.removeItem(pausedKey);
    },
    async saveTime(client, orderId, receiptId, time) {
        const {data: core, error} = await client.from('component_tracking')
            .select('component_name,current_stage,tracking_data,last_update')
            .eq('service_order_id', orderId).eq('component_name', this.component).maybeSingle();
        if (error) throw error;
        const state = ProductionFlow.coreInspection({tracking: core ? [core] : []});
        if (core?.current_stage !== 'BANCADA' || state.receipt?.receipt_id !== receiptId || state.review) {
            throw new Error('O recebimento mudou. Atualize a Bancada para conferir o conjunto atual.');
        }
        const logs = ProductionFlow.logs(core);
        if (logs.some(log => log.service === this.service && log.receipt_id === receiptId)) return logs;
        const trackingData = [...logs, {...time, service: this.service, receipt_id: receiptId}];
        const {data: saved, error: saveError} = await client.from('component_tracking')
            .update({tracking_data: trackingData, last_update: new Date().toISOString()})
            .eq('service_order_id', orderId).eq('component_name', this.component)
            .eq('current_stage', 'BANCADA').eq('last_update', core.last_update)
            .select('component_name').maybeSingle();
        if (saveError) throw saveError;
        if (!saved) throw new Error('O conjunto foi atualizado em outra tela. Tente encerrar o teste novamente.');
        return trackingData;
    },
    render(order, component, timerHtml = '') {
        if (ProductionFlow.component(component) !== 'CONJUNTO ROTATIVO' || !ProductionFlow.isNew(order)) return '';
        const state = ProductionFlow.coreInspection(order), e = Rework.escape;
        if (!state.receipt) return '<p class="mb-4 text-xs text-amber-800">Recebimento sem conferência cadastrada. Atualize a fila.</p>';
        if (state.review) return `<p class="mb-4 text-xs font-bold ${state.approved?'text-emerald-700':'text-red-700'}">Conferência: ${e(state.review.result)} — ${e(state.review.note)}</p>`;
        return `<section class="mb-4 p-4 rounded-xl bg-amber-50 border border-amber-300" data-core-inspection data-order="${e(order.id || order.service_order_id || order.os_id)}" data-receipt="${e(state.receipt.receipt_id)}">
            <h5 class="text-sm font-black text-amber-950">Conferência do conjunto novo</h5>
            <p class="mt-2 text-xs text-amber-900">Confira se o conjunto recebido corresponde à O.S. e está correto para uso. Só a aprovação libera a Montagem. A reprovação registra a não conformidade e abre reposição na Triagem.</p>
            ${timerHtml}
            <label class="block mt-3 text-xs font-bold text-amber-950">Resultado da análise / motivo da não conformidade
                <textarea data-core-note required rows="3" class="mt-2 w-full p-3 rounded-lg border border-amber-300 bg-white text-sm text-slate-800" placeholder="Descreva o que foi conferido ou o problema encontrado">${e(this.drafts.get(state.receipt.receipt_id) || '')}</textarea>
            </label>
            <div class="flex flex-wrap gap-2 mt-3"><button type="button" data-core-decision="APPROVE" class="bg-emerald-600 text-white font-bold text-xs px-4 py-3 rounded-lg">Aprovar e enviar à Montagem</button>
            <button type="button" data-core-decision="REJECT" class="bg-red-600 text-white font-bold text-xs px-4 py-3 rounded-lg">Registrar não conformidade e pedir reposição</button></div>
            <p data-core-error role="alert" class="mt-2 text-xs text-red-700"></p></section>`;
    },
    async decide(panel, approved) {
        const ctx = Rework.context(), error = panel.querySelector('[data-core-error]');
        error.textContent = '';
        if (ctx.id !== panel.dataset.order || ctx.sector !== 'BANCADA') throw new Error('Selecione novamente a O.S. na Bancada.');
        const note = panel.querySelector('[data-core-note]').value.trim();
        if (!note) {panel.querySelector('[data-core-note]').focus();throw new Error('Informe o resultado da análise e, na reprovação, o motivo da não conformidade.');}
        if (!await Rework.ensureFinished()) return false;
        const names = ProductionFlow.fullNames();
        const openTimer = Object.keys(localStorage).some(key => ['timer_', 'timer_paused_'].some(prefix => names.some(name => {
            const base = prefix + ctx.id + '_' + name + '_';
            if (!key.startsWith(base)) return false;
            const task = key.slice(base.length);
            if (name === this.component && (task === this.service || this.receiptForTask(task))) {
                return task === this.task(panel.dataset.receipt);
            }
            return true;
        })));
        if (openTimer) {
            throw new Error('Finalize os cronômetros do conjunto antes de concluir a conferência.');
        }
        if (!approved && !confirm('Registrar a não conformidade e abrir uma solicitação de reposição na Triagem? O motivo ficará no histórico da peça.')) return false;
        const transfer = approved ? await ProductionFlow.requestTransferDetails(this.component, 'MONTAGEM') : {};
        const current = Rework.context();
        if (transfer === null || current.id !== ctx.id || current.sector !== ctx.sector) return false;
        const { observation, isRework } = transfer;
        const inspectionNote = observation ? note + '\nObservação para Montagem: ' + observation : note;
        const {error:failure} = await Rework.client().rpc('inspect_new_core',{p_order:ctx.id,p_receipt:panel.dataset.receipt,p_approved:approved,p_note:inspectionNote,
            ...(approved ? { p_is_rework: isRework } : {})});
        if (failure) throw failure;
        this.drafts.delete(panel.dataset.receipt);
        alert(approved ? 'Conjunto aprovado e encaminhado à Montagem.' : 'Não conformidade registrada. Reposição pendente na Triagem.');
        location.reload();return true;
    }
};
window.CoreInspection = CoreInspection;
document.addEventListener('click',async event => {
    const button = event.target.closest('[data-core-decision]');if (!button) return;
    const panel = button.closest('[data-core-inspection]'),buttons=panel.querySelectorAll('button');
    buttons.forEach(item=>item.disabled=true);
    try {await CoreInspection.decide(panel,button.dataset.coreDecision==='APPROVE');}
    catch(error){panel.querySelector('[data-core-error]').textContent=error.message;}
    finally{buttons.forEach(item=>item.disabled=false);}
});

document.addEventListener('input',event => {
    if (!event.target.matches('[data-core-note]')) return;
    const panel=event.target.closest('[data-core-inspection]');
    if (panel) CoreInspection.drafts.set(panel.dataset.receipt,event.target.value);
});
