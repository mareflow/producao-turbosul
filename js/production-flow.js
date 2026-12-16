const ProductionFlow = {
    // O núcleo recondicionado usa reparos; a compra FULL contém somente estas três peças.
    core: ['EIXO', 'ROTOR', 'CCE', 'REPAROS'],
    fullParts: ['EIXO', 'ROTOR', 'CCE'],
    sectors: ['DESMONTAGEM', 'RETIFICA', 'SOLDA', 'METROLOGIA', 'BANCADA', 'BALANCEAMENTO', 'MONTAGEM'],
    normalize(value) { return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase(); },
    pendingTransfers: new Set(),
    escape(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); },
    sectorLabel(sector) {
        return ({DESMONTAGEM:'Desmontagem',RETIFICA:'Retífica',SOLDA:'Solda',METROLOGIA:'Metrologia',BANCADA:'Bancada',BALANCEAMENTO:'Balanceamento',MONTAGEM:'Montagem',QUALIDADE:'Qualidade'})[sector] || sector;
    },
    isClosed(order) {
        return ['FINALIZADO', 'FINALIZADA', 'CONCLUIDO', 'CONCLUIDA', 'ENTREGUE', 'CANCELADO', 'CANCELADA', 'ARQUIVADO', 'ARQUIVADA'].includes(this.normalize(order.status));
    },
    isProductionActive(order) {
        return this.phase(order) === 'PRODUCAO';
    },
    sort(orders) {
        const weight = { URGENTE: 4, ALTA: 3, NORMAL: 2, BAIXA: 1 };
        return [...(Array.isArray(orders) ? orders : [])].sort((a, b) =>
            (weight[this.normalize(b.urgency)] || 2) - (weight[this.normalize(a.urgency)] || 2) ||
            new Date(a.created_at || a.entry_date || a.timestamp || 0) - new Date(b.created_at || b.entry_date || b.timestamp || 0));
    },
    phase(order) {
        const status = this.normalize(order.status);
        if (this.isClosed(order)) return 'ENCERRADA';
        if (/EXPEDICAO|PRONTO PARA ENTREGA|AGUARDANDO (NOTA FISCAL|NF)/.test(status)) return 'EXPEDICAO';
        if (status.includes('QUALIDADE')) return 'QUALIDADE';
        if (/ANALISE|AGUARDANDO CASCO/.test(status)) return 'ANALISE_TECNICA';
        if (/COMERCIAL|VENDA/.test(status) && !/PRE.?VENDA/.test(status)) return 'VENDAS';
        if (/TRIAGEM/.test(status) || status === 'STANDBY') return 'TRIAGEM';
        if (/ENTRADA|PRE.?VENDA|PENDENTE/.test(status)) return 'PRE_VENDAS';
        return 'PRODUCAO';
    },
    stations(order) {
        const phase = this.phase(order);
        if (phase === 'ENCERRADA') return [];
        if (phase !== 'PRODUCAO') return [phase];
        const stages = this.tracking(order).map(t => this.normalize(t.current_stage || t.current_sector));
        const active = this.sectors.filter(s => stages.includes(s));
        if (stages.some(s => ['COMPRA','ESTOQUE','TRIAGEM'].includes(s))) active.push('TRIAGEM');
        if (!active.length && /DESMONTAGEM|PRODUCAO/.test(this.normalize(order.status))) active.push('DESMONTAGEM');
        if (!active.length && /BALANCEAMENTO/.test(this.normalize(order.status))) active.push('BALANCEAMENTO');
        return active;
    },
    async setOrderStatus(client, id, status, fields = {}, allowed = []) {
        const { data: order, error: readError } = await client.from('service_orders').select('id,status').eq('id', id).maybeSingle();
        if (readError) throw readError;
        if (!order || (this.isClosed(order) && order.status !== status) || (allowed.length && order.status !== status && !allowed.includes(order.status))) {
            throw new Error('A O.S. não está mais nesta etapa. Atualize a fila.');
        }
        const { data: updated, error } = await client.from('service_orders').update({ ...fields, status, updated_at: new Date().toISOString() })
            .eq('id', id).eq('status', order.status).select('id').maybeSingle();
        if (error) throw error;
        if (!updated) throw new Error('A O.S. foi alterada em outra tela. Atualize a fila.');
    },
    async transitionOrder(client, id, status, fields = {}, allowed = []) {
        await this.setOrderStatus(client, id, status, fields, allowed);
        const now = new Date().toISOString();
        const stage = this.isClosed({ status }) ? 'FINALIZADO' : 'EXPEDICAO';
        const { error: trackingError } = await client.from('component_tracking').update({ current_stage: stage, current_sector: stage,
            status: stage === 'FINALIZADO' ? 'Finalizado' : 'Aguardando', last_update: now }).eq('service_order_id', id);
        if (trackingError) throw trackingError;
    },
    component(value) {
        const key = this.normalize(value);
        return ({ 'CONJUNTO NOVO': 'CONJUNTO ROTATIVO', 'PECA INTEIRA': 'PEÇA INTEIRA', 'CARCACA DE TURBINA (CT)': 'CT',
            'EIXO ROTOR': 'EIXO', 'ROTOR COMPRESSOR': 'ROTOR', 'CARCACA CENTRAL': 'CCE',
            'GEOMETRIA VARIAVEL': 'GEOMETRIA', 'CANOTE DA GEOMETRIA': 'CANOTE', 'FLANGE DA GEOMETRIA': 'FLANGE' })[key] || String(value || '').trim().toUpperCase();
    },
    isNew(order) {
        return (order.triage_parts || order.analysis || []).some(item => this.fullParts.includes(this.component(item.item_name)) && this.normalize(item.decisao_vendas) === 'TROCAR CONJUNTO') ||
            (order.full_tracking || order.tracking || []).some(t => (this.fullParts.includes(this.component(t.component_name)) || this.component(t.component_name) === 'CONJUNTO ROTATIVO') && t.verdict_vendas === 'TROCAR CONJUNTO');
    },
    bundleParts(order = {}) { return this.isNew(order) ? this.fullParts : this.core; },
    coreNames(order = {}) { return [...this.bundleParts(order), 'CONJUNTO ROTATIVO']; },
    fullNames() { return [...this.fullParts, 'CONJUNTO ROTATIVO']; },
    independentDecision(decision, technical = '') {
        const value = this.normalize(decision);
        if (value !== 'TROCAR CONJUNTO') return decision || '';
        const verdict = this.normalize(technical);
        return ['TROCAR','RUIM'].includes(verdict) ? 'TROCAR' : verdict === 'RECONDICIONAR' ? 'RECONDICIONAR' : 'OK';
    },
    commercialDecisions(rows) {
        const full = rows.some(row => this.fullParts.includes(this.component(row.item_name)) && this.normalize(row.decisao_vendas) === 'TROCAR CONJUNTO');
        return rows.map(row => ({...row, decisao_vendas: this.fullParts.includes(this.component(row.item_name))
            ? full ? 'TROCAR CONJUNTO' : row.decisao_vendas
            : this.independentDecision(row.decisao_vendas, row.tech_verdict || row.status)}));
    },
    async ensureRepairs(client, id) {
        const results = await Promise.all([
            client.from('service_orders').select('status').eq('id', id).maybeSingle(),
            client.from('component_tracking').select('id').eq('service_order_id', id).eq('component_name', 'REPAROS').maybeSingle(),
            client.from('checklist_analysis_general').select('status,decisao_vendas').eq('service_order_id', id).eq('item_name', 'REPAROS').maybeSingle()
        ]);
        for (const result of results) if (result.error) throw result.error;
        const [order, existing, analysis] = results.map(result => result.data);
        if (!order || this.isClosed(order)) throw new Error('Esta O.S. está encerrada. Atualize a fila.');
        if (existing) return;
        const {error} = await client.from('component_tracking').upsert({service_order_id:id,component_name:'REPAROS',
            current_stage:'DESMONTAGEM',current_sector:'DESMONTAGEM',status:'Aguardando',
            verdict_vendas:this.independentDecision(analysis?.decisao_vendas,analysis?.status) || 'RECONDICIONAR',
            status_description:'Reparos segue para os serviços da produção, separado do conjunto FULL.',last_update:new Date().toISOString()
        },{onConflict:'service_order_id,component_name',ignoreDuplicates:true});
        if (error) throw error;
    },
    pendingStage(rows) {
        const pending = (rows || []).filter(r => r.is_resolved !== true);
        if (pending.some(r => r.availability === 'PURCHASE_REQUEST')) return 'COMPRA';
        if (pending.length && pending.every(r => r.availability === 'STOCK_REQUEST')) return 'ESTOQUE';
        return 'TRIAGEM';
    },
    received(order) {
        return this.fullParts.every(name => (order.purchase_parts || []).some(p => this.component(p.part_name) === name && p.availability === 'STOCK' && p.is_resolved === true));
    },
    tracking(order) {
        const list = order.full_tracking || order.tracking || [];
        const aggregate = list.find(t => this.component(t.component_name) === 'CONJUNTO ROTATIVO');
        if (!this.isNew(order) && !aggregate) return list;
        const parts = this.bundleParts(order);
        const members = list.filter(t => parts.includes(this.component(t.component_name)));
        const commonStage = members.length === parts.length && members.every(t => t.current_stage === members[0].current_stage) ? members[0].current_stage : 'MONTAGEM';
        const stage = Array.isArray(order.purchase_parts) && this.isNew(order) && !this.received(order) ? this.pendingStage(order.purchase_parts.filter(p=>this.fullParts.includes(this.component(p.part_name)))) : (aggregate?.current_stage || commonStage);
        return [...list.filter(t => !parts.includes(this.component(t.component_name)) && this.component(t.component_name) !== 'CONJUNTO ROTATIVO'),
            { ...aggregate, component_name: 'CONJUNTO ROTATIVO', current_stage: stage, current_sector: stage,
                status: aggregate?.status || (stage === 'COMPRA' ? 'AGUARDANDO_COMPRA' : 'CONJUNTO NOVO') }];
    },
    coreInspection(order = {}) {
        const parts = order.full_tracking || order.tracking || [];
        const part = parts.find(t => this.component(t.component_name) === 'CONJUNTO ROTATIVO') || parts.find(t => this.fullParts.includes(this.component(t.component_name)));
        const logs = this.logs(part);
        const receipt = [...logs].reverse().find(log => log.action === 'RECEBIMENTO_CONJUNTO_NOVO');
        const review = receipt && [...logs].reverse().find(log => log.action === 'CONFERENCIA_CONJUNTO_NOVO' && log.receipt_id === receipt.receipt_id);
        return {receipt, review, approved: review?.result === 'APROVADO',
            failures: logs.filter(log => log.action === 'CONFERENCIA_CONJUNTO_NOVO' && log.result === 'REPROVADO')};
    },
    inspectionBanner(order, component) {
        const name = this.component(component);
        if (![...this.fullNames(), 'PEÇA INTEIRA'].includes(name) || !this.isNew(order)) return '';
        const state = this.coreInspection(order), e = this.escape;
        return (state.receipt && !state.review ? '<p class="mb-3 p-3 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold">Conjunto novo: conferência obrigatória na Bancada antes da Montagem.</p>' : '') +
            (state.failures.length ? '<details class="mb-3 p-3 rounded-lg border border-red-300 bg-red-50 text-red-800 text-xs"><summary class="font-bold cursor-pointer">Não conformidades do conjunto: '+state.failures.length+'</summary>'+state.failures.map(log => '<p class="mt-2">'+e(new Date(log.timestamp).toLocaleString('pt-BR'))+' — '+e(log.note)+'</p>').join('')+'</details>' : '');
    },
    serviceDone(logs, service) {
        const history = typeof logs === 'string' ? JSON.parse(logs) : (logs || []);
        const lastReturn = history.filter(log => log.action === 'ROTEAMENTO' && log.from === 'MONTAGEM')
            .reduce((max, log) => Math.max(max, Date.parse(log.timestamp) || 0), 0);
        return history.some(log => log.service === service && (Date.parse(log.end_time) || 0) >= lastReturn);
    },
    logs(part) {
        return typeof part?.tracking_data === 'string' ? JSON.parse(part.tracking_data) : (part?.tracking_data || []);
    },
    balanceFinished(part) {
        if (!part) return false;
        if (this.normalize(part.status) === 'BALANCEADO') return true;
        const logs = this.logs(part);
        const lastDeparture = logs.filter(log => log.action === 'ROTEAMENTO' &&
            (log.from === 'MONTAGEM' || !['MONTAGEM','BALANCEAMENTO'].includes(log.to)))
            .reduce((max, log) => Math.max(max, Date.parse(log.timestamp) || 0), 0);
        return logs.some(log => log.sector === 'BALANCEAMENTO' && log.duration_seconds > 0 && (Date.parse(log.end_time) || 0) >= lastDeparture);
    },
    repairsReady(order = {}) {
        return (order.full_tracking || order.tracking || []).some(part => this.component(part.component_name) === 'REPAROS' && this.normalize(part.current_stage || part.current_sector) === 'MONTAGEM');
    },
    coreMounted(order = {}) {
        const tracking = order.full_tracking || order.tracking || [];
        const core = tracking.find(t => this.component(t.component_name) === 'CONJUNTO ROTATIVO');
        return this.isNew(order) || ['MONTADO','BALANCEADO'].includes(this.normalize(core?.status)) || (core?.executed_services || []).includes('Montagem de Núcleo') ||
            tracking.some(t => ['EIXO','CONJUNTO ROTATIVO'].includes(this.component(t.component_name)) && this.serviceDone(this.logs(t), 'Montagem de Núcleo'));
    },
    coreBalanced(order = {}) {
        const tracking = order.full_tracking || order.tracking || [];
        return this.isNew(order) || this.balanceFinished(tracking.find(t => this.component(t.component_name) === 'CONJUNTO ROTATIVO'));
    },
    balancingParts(order = {}) {
        const active = this.tracking(order).filter(t => this.normalize(t.current_stage || t.current_sector) === 'BALANCEAMENTO');
        // A turbina completa inclui núcleo e carcaças; não são novos balanceamentos avulsos.
        const part = ['PEÇA INTEIRA','CONJUNTO ROTATIVO','EIXO'].map(name =>
            active.find(t => this.component(t.component_name) === name)).find(Boolean);
        return part ? [part] : [];
    },
    canEnterBalance(component, sector, order = {}) {
        const name = this.component(component);
        if (name === 'EIXO' && !this.isNew(order)) return (order.full_tracking || order.tracking || []).some(t => this.component(t.component_name) === 'EIXO');
        if (sector !== 'MONTAGEM') return false;
        if (name === 'CONJUNTO ROTATIVO') return this.coreMounted(order);
        if (name === 'PEÇA INTEIRA') return (order.full_tracking || order.tracking || []).some(t => this.serviceDone(this.logs(t), 'Carcaçamento Completo'));
        return false;
    },
    destinations(component, sector = Rework.context().sector, order = Rework.context().order || {}) {
        const name = this.component(component);
        if (this.isNew(order) && (this.fullNames().includes(name) || name === 'PEÇA INTEIRA') && !this.coreInspection(order).approved) return [];
        return this.sectors.filter(s => s !== sector && (s !== 'BALANCEAMENTO' || this.canEnterBalance(component, sector, order)));
    },
    renderIncomingObservation(order, component, sector) {
        const name = this.component(component);
        const destination = this.normalize(sector);
        const part = (order.full_tracking || order.tracking || []).find(row => this.component(row.component_name) === name);
        if (!part || this.normalize(part.current_stage || part.current_sector) !== destination) return '';
        const arrival = [...this.logs(part)].reverse().find(log => ['ROTEAMENTO','RECEBIMENTO_CONJUNTO_NOVO','CONFERENCIA_CONJUNTO_NOVO'].includes(log?.action));
        if (!arrival) return '';
        const fromInspection = arrival.action === 'CONFERENCIA_CONJUNTO_NOVO' && arrival.result === 'APROVADO' && destination === 'MONTAGEM';
        const observation = fromInspection ? arrival.note : this.normalize(arrival.to) === destination ? arrival.observation : '';
        if (!String(observation || '').trim()) return '';
        const label = fromInspection ? 'Conferência da Bancada' : 'Observação de ' + this.sectorLabel(arrival.from);
        return `<aside class="w-full my-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-left text-xs text-amber-950" data-incoming-observation>
            <strong>${this.escape(label)}</strong>
            <p class="mt-1 break-words whitespace-pre-wrap">${this.escape(observation)}</p>
        </aside>`;
    },
    requestTransferDetails(component, target) {
        if (document.querySelector('[data-transfer-dialog]')) return Promise.resolve(null);
        return new Promise(resolve => {
            const dialog = document.createElement('dialog');
            dialog.dataset.transferDialog = '';
            dialog.setAttribute('aria-labelledby', 'transfer-dialog-title');
            dialog.className = 'w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-6 text-slate-800 shadow-2xl backdrop:bg-slate-900/60';
            dialog.innerHTML = `<form>
                <h3 id="transfer-dialog-title" class="font-black text-lg">Encaminhar ${this.escape(this.component(component))} para ${this.escape(this.sectorLabel(target))}</h3>
                <fieldset class="mt-4">
                    <legend class="text-sm font-bold">É retrabalho? <span class="font-normal text-slate-500">(obrigatório)</span></legend>
                    <div class="flex gap-5 mt-2 text-sm">
                        <label class="flex items-center gap-2"><input type="radio" name="transfer-rework" value="yes" required autofocus> Sim</label>
                        <label class="flex items-center gap-2"><input type="radio" name="transfer-rework" value="no" required> Não</label>
                    </div>
                </fieldset>
                <label data-transfer-observation hidden class="mt-4 text-sm font-bold">Observação para o próximo setor <span class="font-normal text-slate-500">(opcional)</span>
                    <textarea rows="3" class="block mt-2 w-full rounded-lg border border-slate-300 p-3 text-sm font-normal" placeholder="Ex.: Fazer faceamento antes de liberar"></textarea>
                </label>
                <div class="mt-5 flex flex-wrap justify-end gap-2">
                    <button type="button" data-transfer-cancel class="rounded-lg border border-slate-200 px-4 py-2 text-sm font-bold">Cancelar</button>
                    <button type="submit" disabled class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Encaminhar</button>
                </div>
            </form>`;
            const finish = transfer => { dialog.close(); dialog.remove(); resolve(transfer); };
            const form = dialog.querySelector('form');
            const observationField = form.querySelector('[data-transfer-observation]');
            const submit = form.querySelector('button[type=submit]');
            form.querySelector('fieldset').addEventListener('change', () => {
                observationField.hidden = false;
                observationField.classList.add('block');
                submit.disabled = false;
            });
            dialog.querySelector('[data-transfer-cancel]').onclick = () => finish(null);
            dialog.addEventListener('cancel', event => { event.preventDefault(); finish(null); });
            form.onsubmit = event => {
                event.preventDefault();
                const selected = form.querySelector('input[name=transfer-rework]:checked');
                if (!selected) return;
                finish({ isRework: selected.value === 'yes', observation: form.querySelector('textarea').value.trim() });
            };
            document.body.append(dialog);
            dialog.showModal();
        });
    },
    historyDetails(event) {
        if (event.details) {
            try {
                const data = JSON.parse(event.details);
                if (data?.kind === 'production_transfer' && typeof data.is_rework === 'boolean') {
                    const classification = 'Retrabalho: ' + (data.is_rework ? 'Sim.' : 'Não.');
                    return classification + (data.observation ? ' Observação: ' + data.observation : '');
                }
                if (data?.kind === 'new_core_inspection') return event.description || event.details;
            } catch {}
        }
        return event.details || event.description || '';
    },
    render(component, enabled = true) {
        const ctx = Rework.context();
        if (!ctx.id) return '';
        const destinations = this.destinations(component, ctx.sector);
        if (!destinations.length) return '';
        return `<div class="mt-3 w-full text-left" data-routing-component="${Rework.escape(component)}" data-routing-order="${Rework.escape(ctx.id)}">
            <p class="text-[10px] font-black text-slate-400 uppercase mb-3">Encaminhar para:</p>
            <div class="grid grid-cols-2 gap-2">${destinations.map(s => `<button type="button" data-routing-send data-routing-target="${s}" ${!enabled ? 'disabled' : ''}
                class="${s === 'MONTAGEM' ? 'col-span-2 bg-emerald-600 text-white' : 'bg-slate-50 text-slate-700'} py-3 rounded-lg text-[10px] uppercase font-black disabled:opacity-40 hover:brightness-95">${s === 'MONTAGEM' ? 'Pronto p/ Montagem' : ({DESMONTAGEM:'Desmontagem',RETIFICA:'Retífica',SOLDA:'Solda',METROLOGIA:'Metrologia',BANCADA:'Bancada',BALANCEAMENTO:'Balanceamento'})[s] || s}</button>`).join('')}</div></div>`;
    },
    async move(component, target, options = {}) {
        const { id, sector } = Rework.context();
        if (!id || ![...this.sectors, 'QUALIDADE'].includes(target)) throw new Error('Setor ou O.S. inválidos.');
        if (!await Rework.ensureFinished()) return false;
        const client = Rework.client();
        const { data: order, error: orderReadError } = await client.from('service_orders').select('status').eq('id', id).maybeSingle();
        if (orderReadError) throw orderReadError;
        if (!order || this.isClosed(order)) throw new Error('Esta O.S. está encerrada. Atualize a fila.');
        if (!this.isProductionActive(order) && sector !== 'QUALIDADE') throw new Error('A O.S. ainda não foi liberada para este setor. Atualize a fila.');
        const results = await Promise.all([
            client.from('component_tracking').select('*').eq('service_order_id', id),
            client.from('checklist_analysis_general').select('*').eq('service_order_id', id),
            client.from('triage_parts').select('*').eq('service_order_id', id)
        ]);
        for (const r of results) if (r.error) throw r.error;
        const [tracking, analysis, receipts] = results.map(r => r.data || []);
        const name = this.component(component);
        const freshOrder = {analysis,full_tracking:tracking};
        const newCore = this.isNew(freshOrder);
        const bundle = this.bundleParts(freshOrder);
        const whole = name === 'PEÇA INTEIRA';
        const grouped = name === 'CONJUNTO ROTATIVO' || (newCore && this.fullParts.includes(name));
        const current = tracking.find(t => t.component_name === (grouped ? 'CONJUNTO ROTATIVO' : name));
        if (newCore && (grouped || whole) && !this.coreInspection(freshOrder).approved) {
            throw new Error('Conjunto novo exige conferência aprovada na Bancada. Use Aprovar ou Registrar não conformidade na conferência.');
        }
        if (target === 'BALANCEAMENTO') {
            const fresh = {analysis,full_tracking:tracking};
            if (name === 'EIXO' && !grouped && !current) throw new Error('A O.S. não possui eixo registrado para Balanceamento.');
            if (!this.canEnterBalance(grouped ? 'CONJUNTO ROTATIVO' : name, sector, fresh)) {
                throw new Error('Somente o eixo pode ir direto ao Balanceamento. O conjunto rotativo deve ser montado e enviado pela Montagem.');
            }
            if (whole && !tracking.some(t => t.component_name === 'EIXO')) throw new Error('A O.S. não possui eixo registrado para Balanceamento.');
            if (grouped && !bundle.every(part => tracking.some(t => t.component_name === part && t.current_stage === 'MONTAGEM'))) {
                throw new Error((newCore ? 'Eixo, rotor e CCE' : 'Eixo, rotor, CCE e reparos') + ' devem estar na Montagem para enviar o conjunto ao Balanceamento.');
            }
        }
        if (whole && sector === 'MONTAGEM' && newCore && !this.repairsReady(freshOrder)) {
            throw new Error('Aguarde Reparos concluir os serviços e chegar à Montagem antes de encaminhar a turbina completa.');
        }
        if (current && !['REABERTA', sector].includes(current.current_stage)) throw new Error('A peça já está em outro setor. Atualize a tela.');
        const names = whole ? [...new Set([...tracking.filter(t => t.current_stage === sector || this.coreNames(freshOrder).includes(t.component_name) || ['CT', 'CCO'].includes(t.component_name)).map(t => t.component_name), 'PEÇA INTEIRA'])] : grouped ? this.coreNames(freshOrder) : [name];
        const pending = receipts.some(p => names.includes(this.component(p.part_name)) && (p.availability === 'ORDER' || p.is_resolved !== true));
        if (pending) throw new Error('A peça ainda aguarda baixa de recebimento na Triagem.');
        const activeTimer = Object.keys(localStorage).some(key => names.some(part => key === `timer_${id}_${part}` || key === `timer_paused_${id}_${part}` || key.startsWith(`timer_${id}_${part}_`) || key.startsWith(`timer_paused_${id}_${part}_`)) ||
            (sector === 'MONTAGEM' && (key.startsWith(`timer_${id}_MONTAGEM_`) || key.startsWith(`timer_paused_${id}_MONTAGEM_`))));
        if (activeTimer) throw new Error('Finalize os cronômetros dos serviços desta O.S. antes de encaminhar.');
        if (sector === 'BANCADA' && names.some(part => this.component(part) === 'CT' || window.CaracolChecklist?.isCT(part))) {
            if (!window.CaracolBancada || !await window.CaracolBancada.ensure('CT', id)) {
                throw new Error('Salve e valide o checklist 3 do Caracol antes de encaminhar a CT para outro setor.');
            }
        }
        const note = String(options.note || '').trim();
        const observation = String(options.observation || '').trim();
        const classification = typeof options.isRework === 'boolean' ? { is_rework: options.isRework } : {};
        const movementComponent = grouped ? 'CONJUNTO ROTATIVO' : name;
        const now = new Date().toISOString();
        const payload = names.map(part => {
            const existing = tracking.find(t => t.component_name === part);
            const logs = typeof existing?.tracking_data === 'string' ? JSON.parse(existing.tracking_data) : (existing?.tracking_data || []);
            return { service_order_id: id, component_name: part, current_stage: target, current_sector: target,
                status: target === 'MONTAGEM' && sector === 'BALANCEAMENTO' && (name === 'EIXO' || grouped)
                    ? (this.balanceFinished(current) ? 'BALANCEADO' : 'Aguardando') : options.status || 'Aguardando',
                executed_services: [...new Set([...(existing?.executed_services || []), ...(options.services || []),
                    ...(grouped && target === 'BALANCEAMENTO' && !newCore ? ['Montagem de Núcleo'] : [])])],
                tracking_data: [...logs, { action: 'ROTEAMENTO', from: existing?.current_stage || sector, to: target, ...(note ? {reason:note} : {}), ...(observation ? {observation} : {}), ...classification, timestamp: now }],
                last_update: now };
        });
        const entirePiece = tracking.find(t => t.component_name === 'PEÇA INTEIRA');
        if (!whole && entirePiece && this.sectors.includes(target)) {
            payload.push({ service_order_id: id, component_name: 'PEÇA INTEIRA', current_stage: 'REABERTA', current_sector: null, status: 'Revisão de componentes',
                tracking_data: this.logs(entirePiece), executed_services: entirePiece.executed_services || [], last_update: now });
        }
        const { error } = await client.from('component_tracking').upsert(payload, { onConflict: 'service_order_id,component_name' });
        if (error) throw error;
        const status = whole && target === 'QUALIDADE' ? 'Aguardando Controle de Qualidade' : whole && target === 'BALANCEAMENTO' ? 'Aguardando Balanceamento' : 'Em Produção';
        const { error: orderError } = await client.from('service_orders').update({ status, updated_at: now }).eq('id', id);
        if (orderError) throw orderError;
        const { data: { session } } = await client.auth.getSession();
        const route = `${movementComponent}: ${sector} → ${target}.`;
        const details = classification.is_rework !== undefined
            ? JSON.stringify({ kind: 'production_transfer', component: movementComponent, from: sector, to: target, ...classification, observation: observation || null })
            : observation ? route + ' Observação: ' + observation : null;
        const { error: historyError } = await client.from('history_events').insert({ service_order_id: id, user_id: session?.user?.id || null,
            action: 'ROTEAMENTO ENTRE SETORES', description: route + (note ? ' Motivo: ' + note : ''),
            ...(details ? { details } : {}), timestamp: now });
        if (historyError) throw historyError;
        return true;
    },
    async send(component, target, options = {}) {
        const { id, sector } = Rework.context();
        if (!id || this.pendingTransfers.has(id)) return;
        this.pendingTransfers.add(id);
        try {
            const transfer = await this.requestTransferDetails(component, target);
            if (transfer === null) return;
            const current = Rework.context();
            if (current.id !== id || current.sector !== sector) throw new Error('Selecione novamente a O.S. para encaminhar.');
            if (await this.move(component, target, { ...options, ...transfer })) {
                alert('Peça encaminhada para ' + this.sectorLabel(target) + '.');
                location.reload();
            }
        } catch (error) { alert('Não foi possível encaminhar: ' + error.message); }
        finally { this.pendingTransfers.delete(id); }
    }
};
window.ProductionFlow = ProductionFlow;
document.addEventListener('click', async event => {
    const button = event.target.closest('[data-routing-send]');
    if (!button) return;
    const panel = button.closest('[data-routing-component]');
    if (panel.dataset.routingOrder !== Rework.context().id) return;
    button.disabled = true;
    const card = panel.closest('[id]');
    const services = Array.from(card?.querySelectorAll('input[data-service]:checked') || []).map(input => input.dataset.service).filter(Boolean);
    await ProductionFlow.send(panel.dataset.routingComponent, button.dataset.routingTarget, {services});
    button.disabled = false;
});
