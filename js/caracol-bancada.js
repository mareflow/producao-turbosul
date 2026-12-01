const CaracolBancada = {
    state:null, token:0, dirty:false, busy:false,
    id() { return selectedOS?.id || selectedOS?.service_order_id || selectedOS?.os_id; },
    panel() { return document.getElementById('caracol-bancada-panel'); },
    escape(value) { return Rework.escape(value); },
    ready(component) { return !CaracolChecklist.isCT(component) || !!this.state?.ready && !this.dirty && this.state.id===this.id(); },
    notice(text) { const node=this.panel()?.querySelector('[data-caracol-message]'); if(node)node.textContent=text; },
    async select() {
        const token=++this.token,id=this.id(); this.state=null;this.dirty=false;this.busy=false;
        this.panel().hidden=true;
        const ct=(selectedOS.full_tracking || selectedOS.tracking || []).find(row=>CaracolChecklist.isCT(row.component_name));
        if(!CaracolChecklist.atBench(ct))return;
        this.panel().hidden=false;this.panel().innerHTML='<p class="p-5 text-sm">Carregando checklist 3 do Caracol...</p>';
        try {
            const ctx=await CaracolChecklist.load(supabaseClient,id);
            if(token!==this.token || id!==this.id())return;
            this.state=ctx;this.draw();renderComponents();
        } catch(error) { if(token===this.token)this.panel().innerHTML=`<p class="p-5 text-sm text-red-700">Não foi possível carregar o checklist: ${this.escape(error.message)}. Selecione a O.S. para tentar novamente.</p>`; }
    },
    draw(editing = false) {
        const ctx=this.state;if(!ctx)return;
        if (ctx.ready && !editing && !this.dirty) {
            this.drawSaved(ctx);
            return;
        }
        const original=new Map(ctx.baseline.map(row=>[CaracolChecklist.norm(row.item_name),row]));
        const saved=new Map((ctx.audit?.rows || []).map(row=>[CaracolChecklist.norm(row.item_name),row]));
        const condemned=ctx.audit ? ctx.audit.condemned : original.has(CaracolChecklist.norm(CaracolChecklist.condemned));
        this.panel().innerHTML=`<div class="p-5 border-b border-slate-200"><h3 class="font-black text-slate-800 uppercase text-sm">3. Checklist do Caracol (Caixa Quente)</h3><p class="text-xs text-slate-500 mt-1">A revisão pode ser feita durante os serviços. Compare com a Análise Técnica e valide antes de encaminhar a CT para outro setor.</p><p data-caracol-message role="status" class="mt-2 text-xs font-bold text-indigo-700">${ctx.ready?'Checklist validado para esta entrada na Bancada.':'Validação pendente: os serviços estão liberados, mas o encaminhamento da CT está bloqueado.'}</p></div>
        <form class="p-5 space-y-4"><label class="flex gap-2 items-center text-sm font-bold text-red-700"><input type="checkbox" data-caracol-condemned ${condemned?'checked':''}> Condenar Caracol completo (trocar)</label>
        <div data-caracol-items ${condemned?'hidden':''} class="space-y-2">${CaracolChecklist.items.map((name,index)=>{
            const key=CaracolChecklist.norm(name),base=original.get(key),row=saved.get(key)||base;
            return `<div data-caracol-row data-index="${index}" class="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 border rounded-xl"><div class="text-xs font-bold">${this.escape(name)}<p class="mt-1 font-normal text-slate-500">Análise: ${this.escape(base?.status || 'NÃO INFORMADO')}</p>${base?.observation?`<p class="font-normal text-slate-500">${this.escape(base.observation)}</p>`:''}</div><label class="text-xs">Veredito na Bancada<select data-caracol-status class="block w-full border rounded-lg p-2 mt-1">${CaracolChecklist.statuses.map(status=>`<option ${status===(row?.status||'NÃO INFORMADO')?'selected':''}>${status}</option>`).join('')}</select></label><label class="text-xs">Observação<input data-caracol-note class="block border rounded-lg p-2 w-full mt-1" value="${this.escape(row?.observation||'')}"></label></div>`;
        }).join('')}</div>
        <label class="flex items-center gap-2 text-xs font-bold"><input data-caracol-reviewed type="checkbox" required ${ctx.ready?'checked':''}> Conferi o checklist 3 do Caracol nesta entrada na Bancada.</label>
        <p class="text-xs text-slate-600">Pode salvar e validar com todos os itens como “Não informado”.</p>
        <details data-caracol-leader class="border rounded-xl p-3"><summary class="cursor-pointer font-bold text-xs">Liberação do líder quando houver divergência</summary><ul data-caracol-differences class="text-xs text-amber-900 list-disc pl-5 mt-2" hidden></ul><div class="grid md:grid-cols-2 gap-3 mt-3"><label class="text-xs">Senha do líder<input data-caracol-password type="password" autocomplete="off" class="block w-full border rounded-lg p-2 mt-1"></label><label class="text-xs">O que foi feito para tratar a divergência<textarea data-caracol-leader-note class="block w-full border rounded-lg p-2 mt-1" rows="2"></textarea></label></div></details>
        <div class="flex flex-wrap gap-2">
            <button type="submit" class="bg-indigo-600 text-white font-bold uppercase text-xs px-5 py-3 rounded-xl">Salvar e validar checklist do Caracol</button>
            ${ctx.ready ? '<button type="button" data-caracol-cancel class="rounded-xl border border-slate-200 px-4 py-3 text-xs font-bold text-slate-700">Voltar ao checklist gravado</button>' : ''}
        </div>
        <p data-caracol-error role="alert" class="text-xs font-bold text-red-700"></p></form>`;
        const changed=()=>{
            this.dirty=true;
            this.panel().querySelector('[data-caracol-error]').textContent='';
            this.notice('Há alterações não validadas. Salve o checklist antes de encaminhar a CT.');
            renderComponents();
        };
        const cancel = this.panel().querySelector('[data-caracol-cancel]');
        if (cancel) cancel.onclick = () => {
            this.dirty = false;
            this.draw();
            renderComponents();
        };
        this.panel().querySelector('form').oninput=changed;
        this.panel().querySelector('[data-caracol-condemned]').onchange=event=>{this.panel().querySelector('[data-caracol-items]').hidden=event.target.checked;changed();};
        this.panel().querySelector('form').onsubmit=event=>{event.preventDefault();this.save();};
    },
    drawSaved(ctx) {
        const badgeColors = {
            'PEÇA OK': 'bg-emerald-100 text-emerald-800',
            RECONDICIONAR: 'bg-amber-100 text-amber-900',
            TROCAR: 'bg-red-100 text-red-800',
            'ITEM FALTANTE': 'bg-red-100 text-red-800'
        };
        const answered = ctx.audit.rows.filter(row => row.status !== 'NÃO INFORMADO' || row.observation);
        const items = answered.map(row => `
            <li class="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs">
                <div><p class="font-bold text-slate-800">${this.escape(row.item_name)}</p>
                    ${row.observation ? `<p class="mt-1 text-slate-600">${this.escape(row.observation)}</p>` : ''}</div>
                <span class="rounded-lg px-2 py-1 text-[10px] font-bold ${badgeColors[row.status] || 'bg-slate-100 text-slate-700'}">${this.escape(row.status)}</span>
            </li>`).join('');
        const cardId = 'comp-' + ctx.part.component_name.replace(/\s+/g, '-');
        this.panel().innerHTML = `<div class="space-y-4 p-5" data-caracol-saved>
            <div class="flex flex-wrap items-start justify-between gap-3">
                <div><h3 class="text-sm font-black uppercase text-slate-800">3. Checklist do Caracol gravado</h3>
                    <p data-caracol-message role="status" class="mt-1 text-xs font-bold text-emerald-800">Conferência validada. Use o card da CT para encaminhar a peça.</p></div>
                <div class="flex flex-wrap gap-2">
                    <a href="#${this.escape(cardId)}" class="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white">Ir para o card da CT</a>
                    <button type="button" data-caracol-edit class="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700">Editar conferência</button>
                </div>
            </div>
            ${items ? `<ul class="grid gap-2 md:grid-cols-2">${items}</ul>` : '<p class="text-xs text-slate-600">Conferência salva com todos os itens como “Não informado”.</p>'}
            ${ctx.audit.leader_note ? `<p class="text-xs text-slate-600"><strong>Tratamento da divergência</strong> ${this.escape(ctx.audit.leader_note)}</p>` : ''}
        </div>`;
        this.panel().querySelector('[data-caracol-edit]').onclick = () => this.draw(true);
    },
    async save() {
        if(this.busy || !this.state)return;
        const ctx=this.state,token=this.token,panel=this.panel(),form=panel.querySelector('form');
        const rows=[...panel.querySelectorAll('[data-caracol-row]')].map(row=>({item_name:CaracolChecklist.items[Number(row.dataset.index)],status:row.querySelector('[data-caracol-status]').value,observation:row.querySelector('[data-caracol-note]').value.trim()}));
        const condemned=panel.querySelector('[data-caracol-condemned]').checked,reviewed=panel.querySelector('[data-caracol-reviewed]').checked;
        const leader={authorized:panel.querySelector('[data-caracol-password]').value==='TURBOSUL2026',note:panel.querySelector('[data-caracol-leader-note]').value.trim()};
        const errorMessage=panel.querySelector('[data-caracol-error]');
        errorMessage.textContent='';
        panel.querySelector('[data-caracol-differences]').hidden=true;
        this.busy=true;form.querySelectorAll('input,select,textarea,button').forEach(node=>node.disabled=true);
        try {
            await CaracolChecklist.save(supabaseClient,ctx.id,ctx.entry,ctx.baselineSignature,rows,condemned,reviewed,leader);
            const fresh=await CaracolChecklist.load(supabaseClient,ctx.id);
            if(token!==this.token || ctx.id!==this.id())return;
            this.state=fresh;this.dirty=false;this.draw();renderComponents();
        } catch(error) {
            if(token!==this.token)return;
            this.dirty=true;
            errorMessage.textContent=error.message || 'Não foi possível salvar o checklist. Tente novamente.';
            this.notice(errorMessage.textContent);
            const compared=condemned ? [{item_name:CaracolChecklist.condemned,status:'TROCAR'}] : rows;
            const differences=CaracolChecklist.differences(compared,ctx.baseline);
            if(reviewed && differences.length && (!leader.authorized || !leader.note)) {
                const list=panel.querySelector('[data-caracol-differences]');
                list.innerHTML=differences.map(({item_name,analysis,bench})=>
                    '<li>'+this.escape(item_name)+' · Análise: '+this.escape(analysis)+' · Bancada: '+this.escape(bench)+'</li>').join('');
                list.hidden=false;
                panel.querySelector('[data-caracol-leader]').open=true;
            }
            renderComponents();
        }
        finally {if(token===this.token){this.busy=false;form.querySelectorAll('input,select,textarea,button').forEach(node=>node.disabled=false);}}
    },
    async ensure(component, expectedId) {
        if(!CaracolChecklist.isCT(component))return true;
        if(expectedId && expectedId!==this.id())return false;
        if(this.dirty || this.busy || !this.state){this.notice('Salve e valide o checklist 3 do Caracol antes de encaminhar a CT.');return false;}
        const id=this.id(),token=this.token;
        try {
            const fresh=await CaracolChecklist.load(supabaseClient,id);
            if(id!==this.id() || token!==this.token || this.dirty || this.busy)return false;
            const changed=this.state.entry!==fresh.entry || this.state.baselineSignature!==fresh.baselineSignature;
            this.state=fresh;
            if(changed){this.draw();renderComponents();return false;}
            if(!fresh.ready){this.notice('O checklist precisa ser validado para esta entrada e análise do Caracol.');renderComponents();return false;}
            return true;
        } catch(error){this.state.ready=false;this.notice('Não foi possível conferir o checklist: '+error.message);renderComponents();return false;}
    }
};
window.CaracolBancada=CaracolBancada;
