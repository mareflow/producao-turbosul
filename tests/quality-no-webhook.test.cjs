const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('js/quality-ui.js','utf8');
const approval=source.slice(source.indexOf('async function executeQualityApproval(){'),source.indexOf('function openQualityRejection(){'));
let canApprove=true,reworkReady=true,switchOrder=false,writeError=false,reloads=0,external=0,alreadyCompleted=false;
const decisions=[],messages=[],client={};
const ctx=vm.createContext({qualityState:{id:'os',cycle:'current',reviewed:{tab1:true,tab2:true}},supabaseClient:client,
    qualityCanApprove:()=>canApprove,qualityReworkReady:async()=>{if(switchOrder)ctx.qualityState={id:'other'};return reworkReady;},
    qualityReadChecks:()=>[{check_item:'Folga radial',is_ok:true}],qualityRun:async fn=>fn(),qualityNotify:message=>messages.push(message),
    QualityFlow:{decide:async(...args)=>{decisions.push(args);if(writeError)throw Error('Falha ao salvar');return {alreadyCompleted};}},
    location:{reload:()=>reloads++},fetch:()=>{external++;throw Error('Não deve chamar n8n');},console});
vm.runInContext(approval,ctx);
(async()=>{
    await ctx.executeQualityApproval();assert.equal(decisions.length,1);assert.equal(reloads,1);assert.equal(external,0);
    assert.equal(decisions[0][0],client);assert.equal(decisions[0][1],'os');assert.equal(decisions[0][2],'current');assert.equal(decisions[0][3],'APPROVED');
    assert.deepEqual(JSON.parse(JSON.stringify(decisions[0][4])),{reviewed:{tab1:true,tab2:true},checks:[{check_item:'Folga radial',is_ok:true}]});
    assert.equal(messages[0],'Turbina aprovada e enviada à Expedição.');
    alreadyCompleted=true;await ctx.executeQualityApproval();assert.equal(reloads,2);assert.equal(external,0,'repetição não chama workflow externo');
    canApprove=false;await ctx.executeQualityApproval();assert.equal(decisions.length,2);canApprove=true;
    reworkReady=false;await ctx.executeQualityApproval();assert.equal(decisions.length,2);reworkReady=true;
    switchOrder=true;await ctx.executeQualityApproval();assert.equal(decisions.length,2);switchOrder=false;
    writeError=true;await assert.rejects(ctx.executeQualityApproval(),/Falha ao salvar/);assert.equal(reloads,2);assert.equal(messages.length,2,'erro não exibe sucesso');assert.equal(external,0);
    console.log('OK: aprovação sem n8n, dados encaminhados ao QualityFlow, repetição, bloqueios e falha de gravação sem falso sucesso');
})().catch(error=>{console.error(error);process.exitCode=1;});
