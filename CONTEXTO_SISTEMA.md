# Contexto do sistema TurboSul

Levantamento em 19/10/2026 para orientar as próximas edições. Revisão estática dos módulos locais e inspeção somente de leitura no Supabase. Não representa homologação de todos os fluxos no navegador. Nenhum dado operacional, permissão ou rotina do banco foi alterado.

## Arquitetura e ambiente

- Aplicação multipágina: 17 HTML, JavaScript nativo, CSS e scripts inline. Sem framework de aplicação, servidor próprio ou comandos de build/teste definidos no package.json.
- Inventário estático: 23.978 linhas nos HTML e JavaScript, incluindo arquivos temporários. Catálogo js/pecas.json com 1.650 entradas de partNumber/modelo; existe também a planilha PART NUMBER E MODELO.xlsx.
- Interface com Tailwind via CDN, Font Awesome e Google Fonts. Gráficos administrativos e exportações XLSX nas telas. PDFs desenhados por jsPDF/AutoTable.
- Supabase JS carregado por CDN @2 nas páginas. package-lock fixa a instalação local em 2.108.2; o CDN não segue necessariamente esse lockfile.
- vercel.json configura cleanUrls e trailingSlash=false. Isso indica configuração de hospedagem, mas o deploy ativo não foi inspecionado.
- index.html redireciona para login.html.
- Há alterações locais preexistentes em 15 HTML e js/ui.js; foram preservadas.

## Banco confirmado pelo plugin

Conexão: turbosul - ia.mareflow. Projeto: Turbo Sul, ref zghaqlaqozsskfldgsfe, us-east-2, ACTIVE_HEALTHY, PostgreSQL 17.6. O endereço do projeto coincide com o usado no código.

O esquema public contém 16 tabelas, 11 views e 6 funções. Não há Edge Functions cadastradas. O histórico retornou 3 migrations remotas, sem diretório local de migrations neste checkout.

Na consulta de contexto: 1 O.S. em Aguardando Desmontagem OS, 7 rastreamentos de componentes, 7 registros de triagem, 16 itens de análise, 12 eventos, 14 perfis públicos e 16 usuários Auth. Os números são uma fotografia, não uma garantia sobre dados futuros.

## Fluxo de negócio

1. Pré-vendas agenda a entrada de um orçamento ORÇ-, registra cliente, modelo, part number, unidade, programação, urgência, reclamação e condição de base de troca.
2. A entrada é despachada para análise técnica. Há tratamento separado de casco recebido, pendente/standby ou pago.
3. Análise técnica aplica padrões 1 a 8, avalia componentes e anexos, salva checklist e gera laudo; a O.S. vai para aprovação comercial.
4. Comercial revisa decisões por peça, pode restaurar o diagnóstico ou determinar troca de conjunto. Aprovação converte ORÇ- em O.S-, exige previsão de saída e despacho; encaminha normalmente à triagem.
5. Triagem identifica disponibilidade STOCK/ORDER, compras, baixa de peças, marcação e número de série, e libera produção. Recebimento de conjunto novo pode encaminhar seus componentes diretamente à montagem.
6. Desmontagem registra checklist, divergências e serviços e distribui peças para setores. Retífica, solda, metrologia e bancada operam por componente; a mesma O.S. pode estar em vários setores.
7. Montagem reúne EIXO, ROTOR, CCE e REPAROS para o núcleo. O conjunto segue ao balanceamento e retorna para carcaçamento com CT e CCO. Conjunto novo pode pular a montagem/balanceamento de núcleo isolado.
8. O balanceamento também trata eixo solo e peça inteira. O balanceamento final encaminha para qualidade.
9. Qualidade compara auditoria com análise técnica, registra checklist final e libera Pronto para Entrega.
10. Expedição encerra saída interna para OFICINA/ESTOQUE sem NF, ou saída para CLIENTE com número/chave de NF. Sem NF, coloca em standby.

Os caminhos são condicionais; não existe uma sequência única linear para todos os componentes.

## Mapa dos módulos

| Arquivo | Responsabilidade e funcionalidades |
|---|---|
| login.html / js/auth.js | Login por username ou email; seleção entre múltiplos setores; normalização de roles; redirecionamento; proteção de páginas; logout. |
| pre-vendas.html | Cadastro e fila de entradas, matriz/Itajaí, autocomplete de peças, urgência, base de troca, detalhes e histórico, despacho individual para análise. |
| analise-tecnica.html | Padrões de manutenção, anexos e reparos, diagnóstico, resumo de checklist, laudo PDF, Excel, fila de cascos e liberação/pagamento de casco. |
| comercial.html | Parecer técnico e decisão comercial por item, troca de conjunto, reset, aprovação/reprovação, verificação de número de O.S., dados logísticos, PDFs e Excel. |
| triagem.html | Estoque/compras, pendências, recebimento de compras, solicitação de peça durante produção, conjunto completo, sincronização com análise/rastreio, série e marcação, standby e histórico. |
| desmontagem.html | Desmontagem/limpeza, checklist com comparação técnica, autorização de divergência, PDF de auditoria, roteamento de componentes, serviços especiais/retrabalho, cronômetros e atividades do setor. |
| retifica.html | Fila por rastreamento, serviços por componente, roteamento, itens especiais/retrabalho, tempos, limpeza e atividades extras. Script atualmente não passa no parser. |
| solda.html | Fila de solda por componente, serviços, destinos, itens especiais/retrabalho, cronômetros, limpeza, atividades e histórico. |
| metrologia.html | Inspeção/aferição, checklist de anexos, comparação com análise, autorização de divergência, gravação em metrology_data da O.S., tempos e roteamento. |
| bancada.html | Serviços por componente, itens especiais/retrabalho, cronômetros e roteamento para retífica, solda, metrologia, montagem ou balanceamento. |
| montagem.html | Disponibilidade do núcleo/carcaças, máquina de estados local de montagem, cronômetros, criação dos rastreamentos CONJUNTO ROTATIVO e PEÇA INTEIRA, sincronização do status geral. |
| balanceamento.html | Eixo solo, conjunto e turbo completo; tempo, aferições, observações, reprovação/condenação e encaminhamento. Botão de limpeza contém apenas alerta de demonstração. |
| qualidade.html | Auditoria por item, checklist final, divergências e liberação para expedição; usa duas tabelas distintas de qualidade. |
| expedicao.html | Fila e filtros, destinos, nota fiscal, standby de faturamento, encerramento e histórico. |
| quadro-producao.html | Quadro com produção/standby/todos, busca, colunas por etapa, O.S. em múltiplos setores e modal de rastreamento de peças; consulta limitada às 500 O.S. mais recentes. |
| admin.html | KPIs, gráficos, esteira/setores, filas e filtros, visão detalhada, edição/cancelamento/exclusão de O.S., chegada de compras, divergências, produtividade e gestão de funcionários. |

## Arquivos compartilhados e auxiliares

- js/supabase.js: inicialização do cliente, URL e chave anon pública. Diversas telas repetem a configuração inline.
- js/api.js: catálogo parcial de URLs externas; muitas telas declaram seus próprios endpoints.
- js/ui.js: toast, footer e ordenação por urgência, depois data mais antiga.
- js/condenar_peca.js: modal de condenação com justificativa e autorização de supervisor; cria pedido ORDER na triagem, atualiza análise e rastreio, registra evento, notifica webhook e opcionalmente põe a O.S. em standby.
- js/pdf_generator.js: laudo técnico, orçamento comercial e auditoria de divergências; upload ao bucket pdfs e referências em service_orders.sector_pdfs. Falha de upload retorna blob local, que não é documento persistente.
- js/tailwind-cfg.js e css/global.css: estilos e identidade visual compartilhados, embora muito estilo também esteja nas páginas.
- fetch_os.js: apesar do nome, altera decisões comerciais de IDs fixos no banco. Foi lido, não executado.
- temp_desmontagem.js e temp_err.js: fragmentos auxiliares/temporários; temp_err.js contém erro de sintaxe e não foi encontrado como script incluído nas telas.

## Modelo de dados

service_orders é o agregado principal: UUID interno, business_id único e os_number único, cliente/modelo/part number, unidade, urgência/dificuldade, status, datas, base de troca/casco, bloqueios, logística, série/marcação, metrologia JSON e links de PDF.

| Tabela | Papel |
|---|---|
| service_orders | Dados e estado global da O.S. |
| component_tracking | Uma peça por O.S./nome; current_stage, current_sector, status, serviços executados e tracking_data JSON com tempos/operadores. |
| triage_parts | Disponibilidade, pendência e recebimento por O.S./peça. |
| checklist_analysis_general | Diagnóstico por item, decisão comercial e disponibilidade/resolução. |
| checklist_analysis_caracol | Checklist específico do caracol; existe, mas a análise atual concentra os itens no checklist geral. |
| checklist_vistoria | Vistoria/anexos; também referenciada em views. |
| checklist_desmontagem | Avaliação operacional e observações por item. |
| checklist_retifica | Checklist e serviços de retífica; a tela atual usa principalmente rastreamento. |
| checklist_metrologia | Medições por componente; a tela atual salva os anexos em service_orders.metrology_data. |
| checklist_montagem | Dados de montagem e balance_measurements; fluxo atual usa principalmente rastreamento. |
| checklist_qualidade | Auditoria técnica de itens. |
| checklist_quality | Conferência final por check_item/is_ok. |
| history_events | Histórico de ações, descrição/detalhes, horário e usuário opcional. |
| workshop_services_performed | Estrutura de serviços/tempos; FK de usuário aponta para users, enquanto o sistema atual usa Auth/profiles. |
| users | Estrutura antiga de usuários, vazia na consulta. |
| profiles | Perfil atual vinculado pelo UUID, nome/login/email, role, is_active e campo password. |

As identidades de componentes variam entre nomes extensos e códigos: CT/CARCAÇA DE TURBINA (CT), GEOMETRIA/GEOMETRIA VARIÁVEL, CANOTE/CANOTE DA GEOMETRIA, FLANGE/FLANGE DA GEOMETRIA. Alterações devem considerar a normalização e a chave única por nome.

## Views, funções e gatilhos

Views: view_production_board, view_fila_setores, view_expedicao_fila, view_os_master_data, view_analise_tecnica_fila, view_ordem_servico_timeline, view_montagem_completa, view_qualidade_fila, view_rastreio_completo, view_fila_retifica e view_desmontagem_fila.

Há views com regras antigas: view_production_board usa Aguardando Vendas em vez de todos os estados comerciais atuais; view_qualidade_fila projeta os_number como serial_number; view_ordem_servico_timeline busca colaboradores em users, não profiles. A equivalência entre views, telas e workflows externos precisa ser tratada ao editar.

Funções:

- delete_profile: apaga profile e auth.users.
- update_employee_profile: altera nome/role do profile e metadados Auth.
- update_employee_full: altera nome/login/role/senha e sincroniza Auth.
- handle_profile_sync: trigger que sincroniza alterações de profiles para Auth.
- sync_history_events_desc: trigger que preenche description/details quando um dos dois está vazio.
- generate_next_serial_number: gera prefixo de ano/mês e próximo número; não foi encontrada chamada RPC dessa função no frontend.

Gatilhos públicos identificados: trg_profile_sync e trg_sync_history_events_desc, em inserção/atualização.

## Integrações externas

- https://webhook.mareflow.com.br/webhook: logistics/triage, logistics/save-triage, logistics/sync-part, filas e ações de produção/component-routing, final-quality-routing e quality-action.
- https://teste.mareflow.com.br/webhook: endpoints de pedidos mantidos em configurações de pré-vendas/análise.
- Há migração parcial dos workflows externos para gravações diretas. Uma constante de endpoint declarada não significa que a operação ainda o utiliza.
- Balanceamento ainda depende de POST externo para concluir o roteamento; triagem depende de webhooks em parte do fluxo de standby/sincronização.
- O código dos workflows n8n/Mareflow não está neste repositório e não foi obtido pelo plugin Supabase. Seus efeitos e disponibilidade não foram validados; nenhum webhook foi acionado nesta revisão.
- Bucket pdfs é público. Políticas permitem leitura, inserção e atualização para PUBLIC no bucket.

## Achados prioritários confirmados

### Segurança

1. 15/16 tabelas public sem RLS, com permissões amplas para anon/authenticated. checklist_desmontagem tem RLS, mas política ALL USING true para PUBLIC. As barreiras da interface não protegem o banco.
2. profiles contém password textual; os 14 perfis têm valor preenchido. A criação de funcionário salva a senha recebida nesse campo. Os valores não foram extraídos nem incluídos neste documento.
3. delete_profile, update_employee_full e update_employee_profile são SECURITY DEFINER, executáveis por anon e sem validação interna de administrador. Permitem operações privilegiadas sobre Auth.
4. Roles vêm prioritariamente de user_metadata; o fluxo ignora profiles.is_active quando já há role na sessão. Falta autorização confiável no servidor.
5. triagem.html e quadro-producao.html não incluem js/auth.js nem verificam sessão localmente.
6. Autorizações de supervisor usam senha fixa no JavaScript público. Não equivalem a autenticação de supervisor no servidor.
7. O advisor sinalizou 11 views com privilégios do proprietário, além de funções com search_path não fixado.

Referências do próprio advisor:
- RLS: https://supabase.com/docs/guides/database/database-linter?lint=0013_rls_disabled_in_public
- Funções públicas privilegiadas: https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable
- Views: https://supabase.com/docs/guides/database/database-linter?lint=0010_security_definer_view

### Funcionamento e consistência

1. retifica.html: o script inline iniciado próximo da linha 250 falha com Unexpected end of input. Acrescentar uma chave final apenas em memória faz o parser aceitar o bloco; a localização/estrutura correta deve ser corrigida antes de homologar a tela. Não foi alterado.
2. desmontagem.html: handleAction definida nas linhas 1346 e 1918. A segunda substitui a primeira, eliminando o caminho anterior de START e a chamada de salvamento do checklist no FINISH.
3. comercial.html: reprovação tenta atualizar service_orders.notes, coluna inexistente no banco inspecionado; o campo disponível é observation.
4. pre-vendas.html: carregarLinhaDoTempo duplicada e ID timeline-container repetido em markup estático.
5. current_stage/current_sector divergem em dados reais: 5 dos 7 registros encontrados têm stage de produção/montagem e sector COMPRA. Telas fazem escolhas diferentes entre esses campos, podendo apresentar setores conflitantes.
6. Salvamentos compostos fazem múltiplas chamadas independentes, frequentemente sem checar cada error. Falha intermediária pode deixar O.S., peças, compras e histórico inconsistentes.
7. Cronômetros em execução/pausados dependem de localStorage do navegador. Os registros finais vão para tracking_data; não há garantia de continuidade entre dispositivos. Alguns fluxos substituem logs existentes ou removem chaves antes de confirmar gravação.
8. Status livres e nomes/acentos de peças não estão centralizados. Há variações de Finalizado/Finalizada/Concluída e diferentes aliases de componente.
9. Número de série/marcação é calculado no cliente a partir de consultas, sem reserva atômica. Há também função SQL com regra própria; a equivalência precisa ser conferida.
10. Quadro limita a leitura a 500 O.S.; as demais consultas em geral não têm paginação explícita. O crescimento do banco requer revisão desses limites.
11. Dados de usuário/cliente são interpolados em innerHTML em vários lugares; revisar escape de valores ao editar a interface.
12. Advisor de performance: índices únicos duplicados em análise geral, rastreamento e triagem; FKs sem índice em history_events e workshop_services_performed.

## Verificação realizada e limites

- Inventário de todas as páginas e scripts locais, mapeamento de funções, leituras/escritas e endpoints.
- Compilação sintática em memória de 18 scripts inline e 10 arquivos JS, sem executar o código: falhas em retifica.html e no auxiliar temp_err.js. Parsing não garante correção funcional.
- Conferência via plugin de tabelas/colunas/FKs, views, funções, triggers, grants, políticas, storage, migrations e advisors de segurança/performance.
- Consultas agregadas para verificar estado e divergências sem listar clientes ou credenciais.
- Não houve login em contas, criação de O.S., execução de scripts auxiliares, teste de compra, envio de webhook, alteração de senha, migração ou deploy.
- A revisão dá contexto para editar; validação ponta a ponta deve ocorrer por fluxo alterado, com dados adequados e atenção às integrações externas.

## Orientação para próximas edições

Priorizar erros que impedem funcionamento e proteção real de credenciais/ações administrativas. Corrigir segurança exige alinhar login por username, administração, perfis e integrações antes de fechar permissões, para não interromper operações existentes.

Ao mudar produção, conferir em conjunto: service_orders.status, component_tracking.current_stage/current_sector/status, triage_parts, checklist_analysis_general, history_events, quadro e dashboard. Ao mudar uma decisão comercial ou recebimento de conjunto, validar também montagem e balanceamento.

## Correção de mapeamento de encerramento — 20/10/2026

A expedição gravava Finalizado apenas na O.S.; os componentes permaneciam em Qualidade. A administração não reconhecia Finalizado como estado terminal e contava qualquer rastreamento como produção. A fila da expedição também incluía indevidamente ordens aguardando qualidade.

ProductionFlow.isClosed centraliza os estados finais. Produção exclui ordens encerradas e etapas de qualidade/expedição. A aprovação da qualidade e o despacho usam transitionOrder para sincronizar current_stage e current_sector, mantendo tempos e serviços. O status da O.S. prevalece sobre rastreamento antigo nos indicadores e estações. Transições consultam o status atual para rejeitar ações de telas antigas.

A O.S-859 teve os dez componentes encerrados com base no despacho já registrado, preservando NF, data de finalização, logs e serviços. Verificação no navegador: pipeline com todas as estações vazias, O.S. identificada como Finalizado e filtros Produção/Qualidade sem registros.

## Acompanhamento e atualização automática — 20/10/2026

O.S-001 estava corretamente em Aguardando Triagem no banco. A triagem e a esteira administrativa chamavam uma função de ordenação definida em outro escopo. O painel também só atualizava ao abrir/recarregar a página.

As 15 telas usam agora ProductionFlow.sort e uma regra comum de fase/localização (phase/stations). Antes da produção, o status da O.S. prevalece sobre rastreamentos de anexos preparados pelo comercial. A troca de conjunto não encerra mais a ordem na aprovação comercial: segue para Triagem. As transições principais usam setOrderStatus, verificam o estado atual, atualizam updated_at e rejeitam tela antiga. A liberação da triagem ocorre após as gravações das peças, com verificação dos erros. Standby/retorno da triagem são gravados diretamente no banco. O início de balanceamento não usa mais o webhook que registrava início de retífica.

js/live-workflow.js atualiza as filas pelas consultas existentes a cada 5 segundos, agrupa chamadas e evita consultas de fundo sobrepostas; suspende em aba oculta e retoma ao voltar ou reconectar. Formulários abertos são preservados, com aviso quando a ordem muda. Realtime por publicação foi bloqueado pela revisão automática devido às tabelas sem RLS; nenhuma publicação ou permissão foi alterada. A alternativa implementada usa o acesso REST existente.

Validação: testes das consultas dos 13 setores, administração e quadro; fases e transições; ordenação; sincronização automática; conjunto/compras; retrabalho; busca de PN. Navegador: 001 visível na triagem e na mesma coluna do quadro e painel, ausente da análise/comercial, com horário de atualização automática.

## Pedidos de compra e estoque — 21/10/2026

A triagem agora confirma manualmente o tipo de reposição. PENDING e registros antigos ORDER sem baixa são decisões pendentes; PURCHASE_REQUEST e STOCK_REQUEST representam pedidos confirmados, ambos com is_resolved=false. Marcar estoque não representa recebimento. Somente a baixa física altera para STOCK/is_resolved=true e libera o componente. A confirmação bloqueia a troca do tipo, é registrada no histórico e o conjunto full recebe um pedido único para suas quatro peças.

A aba Pedidos lista apenas solicitações confirmadas e oferece filtros de compras/estoque e ações específicas de recebimento/retirada. A aprovação comercial e a condenação geram pendência para decisão, sem abrir compra automática. Liberar triagem ou colocar em standby não altera tipos nem baixas. Pedidos antigos pendentes requerem confirmação; baixas antigas permanecem válidas. Não foi acrescentada integração de estoque nem alterado o esquema do banco.

Os módulos js/part-requests.js e js/triage-requests.js centralizam as regras e a tela. Testes cobrem cancelamento sem gravação, confirmação e bloqueio de alteração, repetição, compra/estoque, baixa física, conjunto full e eixo avulso, preservação dos serviços e fechamento de O.S.

### Correção de coluna na confirmação e baixa — 21/10/2026

resolved_at pertence somente a triage_parts. O compartilhamento desse campo com checklist_analysis_general causava erro de schema cache após gravar parcialmente o pedido. Confirmação e baixa agora enviam ao checklist somente availability/is_resolved; a data fica no pedido. O teste reproduz a rejeição da coluna inexistente e cobre a recuperação de confirmação parcial sem duplicar pedido/histórico nem registrar recebimento físico.

## Circulação livre na produção — 21/10/2026

Encaminhamentos comuns não solicitam motivo. Os sete setores (Desmontagem, Retífica, Solda, Metrologia, Bancada, Balanceamento e Montagem) podem enviar e receber peças entre si; a movimentação registra origem, destino e data automaticamente. Motivos informados por operações específicas continuam no histórico. As observações obrigatórias de retrabalho e de liberação de divergência permanecem.

Os botões de destino usam a mesma lista em todos os setores. Balanceamento recebe qualquer componente e permite selecionar a peça presente, sem transformar CCO/anexos em peça inteira. Montagem considera cada peça presente mesmo com outras em outro setor. Retornos de peças especiais e peça inteira ficam visíveis também na Desmontagem. Baixa física pendente, O.S. encerrada, peça já em outro setor e cronômetros abertos continuam verificados. Testes exercitam 126 movimentações sem motivo e as filas de destino, incluindo presença simultânea em Montagem/Balanceamento.

### Exceção do Balanceamento e sequência do conjunto — 21/10/2026

A regra acima foi refinada: somente EIXO avulso pode ser enviado diretamente dos setores ao Balanceamento. CT, CCO, rotor, CCE, reparos, anexos e peças especiais não oferecem esse destino e a gravação também rejeita a tentativa. CONJUNTO ROTATIVO só entra pela Montagem, após a montagem do núcleo e com suas quatro peças presentes. A circulação entre os demais setores continua sem exigir motivo.

O fluxo normal é eixo balanceado → Montagem de Núcleo → Balanceamento do conjunto → retorno à Montagem → Carcaçamento. Estar em MONTAGEM ou ter status MONTADO não comprova balanceamento. Retorno sem serviço concluído não marca eixo/conjunto como BALANCEADO. Conjunto novo de fábrica continua com o tratamento de pré-balanceado após a baixa; o teste final opcional da peça inteira continua disponível pela Montagem após o Carcaçamento.

### Três etapas de Balanceamento e correção da O.S. 001 — 21/10/2026

balancingParts centraliza a leitura de eixo avulso, conjunto rotativo e peça inteira, nessa ordem física de evolução. Quando a turbina completa está no setor, os rastreamentos de núcleo/CT/CCO que a acompanham não criam operações avulsas. A tela e sua fila não selecionam mais CCO, CT, acessórios ou serviços especiais como alvo de balanceamento.

O CCO da O.S. 001 (tracking 1194) havia sido encaminhado da Desmontagem para Balanceamento às 15:48:53.844 UTC pela regra anterior. Estava Aguardando, sem serviços executados e com apenas o evento de encaminhamento. A correção devolveu seu rastreamento à Desmontagem, preservou o evento original e acrescentou correção e auditoria. Nenhum outro componente ou tempo foi alterado.

## Qualidade: três etapas, reprovação e indicadores — 21/10/2026

A Qualidade inicia cada seleção na Auditoria de Anexos (aba 1). As abas 1 e 2 exigem confirmação explícita da revisão; a inspeção final só abre após salvar as duas auditorias e liberar divergências com senha e observação do líder. Os 12 testes finais exigem resposta Conforme/Não conforme e confirmação da inspeção. Alterar respostas invalida a aprovação salva. Corrigidos rows não declarado, aprovação restaurada apenas pela presença de linhas antigas e comparação indevida com itens de núcleo fora das duas auditorias.

js/quality-flow.js guarda validações e resultados no history_events existente, vinculados à entrada da O.S. na Qualidade (id/updated_at). Não houve mudança de esquema, permissões ou dados operacionais. Auditorias e testes são upserts em checklist_qualidade/checklist_quality; a revisão da auditoria invalida a liberação final anterior. Registros antigos sem validação da entrada atual não liberam aprovação.

Reprovar exige motivo e devolve a turbina completa à Desmontagem, conforme instrução do usuário, preservando serviços e tempos. O retorno à Qualidade exige nova inspeção. Aprovação segue para Expedição e mantém a notificação adicional existente. Decisões são registradas primeiro como pendentes e só entram nos indicadores após aplicação; retomadas e reconciliação não duplicam resultados nem roteamentos. Motivo, inspetor, data, destino e falhas identificadas permanecem no histórico.

Os indicadores da própria tela mostram decisões concluídas, aprovações, reprovações e taxa de reprovação por período, além das últimas reprovações. A unidade é uma inspeção/entrada na Qualidade, e não uma O.S. única. Aprovações legadas continuam contadas; resultados novos são deduplicados por entrada. As ordens reais estavam finalizadas e não foram reabertas para testes. Teste de navegador com dados fictícios: reprovação, Desmontagem, retorno, preenchimento das três etapas e aprovação; indicadores 2 inspeções, 1 reprovação, 1 aprovação, 50%. Prévia isolada reproduzível: node tests/build-quality-preview.cjs (arquivos gerados ignorados pelo Git).

## Comercial: duplicação visual e consultas concorrentes — 21/10/2026

O ORÇ-003 tem uma única linha no banco. loadSalesOrders(true) acrescentava cards à fila a cada atualização de cinco segundos, sem limpar os anteriores, e adicionava novos listeners aos mesmos cards. Agora cada resposta substitui apenas o conteúdo da fila, mantém o destaque da ordem selecionada e preserva o formulário em edição. Cliques usam uma única função por card. Respostas antigas de consultas da fila, checklist e links de PDF não podem substituir a seleção mais recente. Uma falha ao buscar o checklist preserva o formulário anterior e informa o erro; não abre uma análise vazia. A mensagem de carregamento/erro fica fora do conteúdo substituído da fila.

Também corrigido o botão Reprovar Orçamento: gravava notes, coluna inexistente no esquema conectado. Agora preserva observation, acrescenta o motivo e usa setOrderStatus com validação da etapa atual; informa corretamente a aba Canceladas. O motivo permanece também no histórico. Sem alterações de esquema ou de ordens reais para testes.

Regressões em tests/commercial-queue.test.cjs cobrem 30 atualizações, seleção e edição preservadas, fila vazia/retorno, falha de conexão, concorrência de consultas/cliques/PDFs, erro no checklist e reprovação com esquema estrito. Prévia isolada reproduzível: node tests/build-commercial-preview.cjs; cliente em memória somente para leitura, sem chamadas ao banco/webhooks reais. Revisão dos renderizadores das demais filas não encontrou o mesmo padrão de acumular cards no refresh.

## Rastreio do conjunto FULL no quadro — 21/10/2026

O modal do Quadro de Produção reconstruía a lista fixa de seis peças e acrescentava o rastreamento do conjunto, exibindo o mesmo núcleo cinco vezes. Agora usa ProductionFlow.tracking, como as filas e o resumo dos cards. Quando houver conjunto, mostra uma única linha Conjunto Rotativo (FULL), com a indicação “Inclui eixo, rotor, CCE e reparos”. CCO, CT e acessórios mantêm seus próprios rastreamentos. Núcleo montado sem troca FULL é identificado apenas como Conjunto Rotativo; peças avulsas continuam individuais quando não há conjunto.

A localização considera a baixa física das quatro peças e o rastreamento do conjunto. FULL pendente de compra, retirada do estoque ou decisão da triagem não aparece recebido em Montagem. Erros nas consultas são tratados, em vez de interpretar dados ausentes como uma localização válida. Sem exclusão ou modificação de dados operacionais. Regressões em tests/component-trace.test.cjs cobrem o exemplo da O.S-003, oito setores, baixa parcial, estoque, compra, decisão pendente, acessórios e núcleo recondicionado.

Corrigido também o resumo de setores no card do quadro: includes('MONTAGEM') classificava DESMONTAGEM como Montagem. O resumo distingue os dois setores e conta o FULL como uma única unidade.

## Tempo geral de desmontagem da peça — 22/10/2026

Somente o monitor da Desmontagem possui “Desmontagem geral da peça”, vinculado à O.S. selecionada. Oferece iniciar, pausar, retomar e finalizar, com total acumulado em horas/minutos/segundos. Novas execuções somam ao total; pausas não contam como tempo produtivo. Estado e operador ficam persistidos no banco, permitindo recuperar a contagem após recarregar ou trocar de dispositivo. O operador que iniciou mantém a autoria das transições. Falhas ao gravar não apagam a sessão; atualizações conferem o conteúdo anterior para detectar edição concorrente.

js/general-disassembly.js usa history_events com action DESMONTAGEM GERAL DA PEÇA. details contém o resumo legível pelos históricos existentes; description contém JSON de kind general_disassembly_session. Não cria component_tracking nem muda a localização das peças. Não houve migração, mudança de permissões ou dados operacionais usados como teste. O.S. com serviço geral aberto continua na fila mesmo quando todos os componentes já saíram, e a conclusão da etapa pede finalizar a contagem aberta. O início desse serviço não é obrigatório para liberar uma O.S.

A Performance da administração incorpora apenas sessões gerais finalizadas, separadas dos serviços dos componentes e do retrabalho, respeitando filtros de data, setor e operador. Testes em tests/general-disassembly.test.cjs cobrem 160 segundos após pausa/retomada, novas execuções acumuladas, recarga, erros/conflito sem perda, autoria, O.S. encerrada, recuperação na fila e os filtros reais de Performance. Prévia com cliente em memória: node tests/build-general-disassembly-preview.cjs; arquivos gerados ignorados pelo Git. Teste no navegador confirmou seleção de duas ordens, pausa preservada após recarga, retomada e finalização sem escrita no Supabase real.

## Login estável com URLs limpas da Vercel — 02/11/2026

A Vercel converte /login.html em /login. O auth.js comparava o endereço apenas com login.html, tratava /login como página protegida e, sem sessão, redirecionava para si mesmo indefinidamente. getAuthPageName agora normaliza endereços sem extensão, com .html e com barra final para as mesmas chaves de páginas públicas e permissões por setor. As regras de autenticação e os perfis existentes foram preservados. login.html referencia a versão corrigida do script com parâmetro de atualização.

O teste tests/auth-routing.test.cjs executa o boot real do auth.js e simula a conversão de URLs da Vercel. Reproduz o loop com a versão anterior e verifica o login sem SDK/sessão, os 15 setores com URL limpa e .html, usuário autorizado, acesso negado, sessão expirada e consulta de perfil. Não houve alterações no banco, usuários ou dados de produção.
## Checklist 3 do Caracol na Bancada — 09/11/2026

O checklist 3 (19 itens e condenação integral do Caracol) permanece na Análise Técnica e passa a ser conferido na Bancada, quando o CT estiver fisicamente nesse setor. A Desmontagem mostra e compara apenas os checklists 1 e 2; itens antigos do Caracol são excluídos da conferência e do resumo desse setor, sem apagar registros anteriores. Comercial e documentos podem continuar exibindo o laudo para consulta, sem uma nova validação desse checklist.

js/caracol-checklist.js compartilha os nomes dos itens com a Análise Técnica e compara a conferência da Bancada com o diagnóstico original, incluindo dados legados de checklist_analysis_caracol. js/caracol-bancada.js mostra somente o checklist 3, com confirmação explícita da conferência. Divergências exigem a autorização já usada pelos líderes e observação sobre o tratamento. A regra inicial bloqueava o início dos serviços; foi corrigida em 10/11/2026 conforme descrito abaixo. Outros componentes da Bancada não exigem o checklist do Caracol.

A conferência é registrada em history_events com action CHECKLIST DO CARACOL VALIDADO - BANCADA. details contém resumo legível; description guarda JSON kind caracol_bancada_audit com respostas, referência da análise, entrada na Bancada, responsável e observação do líder. Não houve migração, alteração de permissões nem modificação de ordens reais para testes. Mudança da análise, edição não salva, saída do setor ou novo roteamento de entrada na Bancada invalidam a liberação anterior.

Regressões em tests/caracol-checklist.test.cjs exercitam os modelos e as funções reais dos três inícios/retomadas, retrabalho, renderização dos 19 itens e cards, persistência, leitura legada, condenação integral, senha/observação do líder, reentrada e ausência de falsas divergências na Desmontagem. Testes usam banco em memória; não foi feita inspeção visual automatizada no navegador nesta alteração.
## Checklist do Caracol: trava somente na movimentação — 10/11/2026

A CT pode iniciar, pausar, retomar e encerrar serviços e retrabalho sem validar previamente o checklist 3. Somente seu encaminhamento para outro setor exige a revisão salva e validada. Os botões de encaminhamento indicam a pendência, e ProductionFlow.move confere novamente a validação antes de gravar qualquer movimentação, incluindo o envio de peça inteira que contenha a CT. A condenação que envia a CT à Triagem também exige essa validação antes de criar o pedido ou mudar o rastreio. A entrada na Bancada e o envio de outros componentes continuam livres dessa exigência.

Permanecem a observação obrigatória em cada início/retomada de retrabalho, a liberação do líder com observação nas divergências e a exigência de finalizar cronômetros antes de encaminhar. A conferência precisa corresponder à análise e à entrada atuais; edição não salva, alteração da análise e retorno à Bancada bloqueiam a próxima saída até validar novamente. Sem migração ou alteração de dados operacionais para testes.


## FULL com três peças e Reparos separado — 10/11/2026

A compra de conjunto FULL inclui somente EIXO, ROTOR e CCE. ProductionFlow.fullParts/fullNames definem esse grupo; core/bundleParts mantêm os quatro componentes do núcleo recondicionado (incluindo REPAROS) quando a montagem é feita com as peças da produção. As referências antigas a quatro peças do FULL neste documento foram substituídas por esta regra.

Comercial oferece TROCAR CONJUNTO apenas nas três peças. A ação rápida usa nomes exatos e não altera Reparos, CT, CCO ou itens de checklist que contenham palavras como Eixo. A aprovação normaliza as três decisões do FULL e impede decisões FULL em Reparos. Reparos ganha rastreio próprio na Desmontagem ao aprovar a venda/liberar a triagem, mesmo com veredito OK; repetições e concorrência não substituem seus serviços ou sua localização existente.

Pedido, retirada do estoque e baixa FULL movimentam somente as três peças e seu rastreio agregado. Compra avulsa de Reparos continua independente e sua baixa o envia à Desmontagem para serviços. A administração usa a mesma baixa da Triagem. Encaminhar o FULL não desloca Reparos; o Quadro exibe a linha FULL com as três peças e a linha Reparos com sua localização. Desmontagem mantém o card de Reparos com serviços, retrabalho e encaminhamentos; as demais filas usam a mesma separação.

No conjunto novo, o carcaçamento aguarda Reparos terminar os serviços e chegar à Montagem, além de conjunto, CT e CCO prontos. A tela informa essa pendência, e o roteamento da turbina completa também verifica a presença de Reparos para não movê-lo indevidamente de outro setor. O fluxo normal do núcleo recondicionado continua exigindo os quatro componentes e o balanceamento do eixo/conjunto.

Banco conectado: nas O.S-002, O.S-003 e O.S-004, Reparos estava em COMPRA por pertencer ao FULL antigo, sem serviços ou tempos executados. Foi separado para DESMONTAGEM, restaurado o veredito independente OK da Análise e retiradas somente as três pendências antigas de Reparos originadas pelo FULL. Eixo/rotor/CCE e seus pedidos não foram alterados. Na O.S-001, criado o rastreio de Reparos que faltava. Cada ajuste foi auditado em history_events; os eventos das separações guardam o snapshot anterior da análise, rastreio e pedido. Backup adicional e SQL de correção estão na pasta local de artefatos full-repairs, fora do repositório publicado. Não houve alteração de esquema ou permissões.

tests/full-repairs.test.cjs executa funções reais do Comercial, pedidos, baixa, roteamento, card da Desmontagem, estado de Montagem e baixa da administração em banco de memória. Cobre FULL com três peças, Reparos independente, idempotência, erro de leitura, O.S. encerrada, preservação de tempos/serviços, bloqueio de Balanceamento para Reparos, espera antes do carcaçamento e encaminhamento final com Reparos pronto. Regressões existentes de rastreio/pedidos/produção foram adaptadas. Toda a suíte e a sintaxe dos scripts das telas alteradas foram verificadas; sem inspeção visual automatizada de navegador.


## Conferência do conjunto novo na Bancada — 12/11/2026

- Baixa de compra ou estoque do FULL (Eixo, Rotor e CCE) encaminha o conjunto à Bancada. Reparos permanece independente e continua sendo exigido na Montagem antes do carcaçamento.
- A Bancada dispõe do serviço ANÁLISE DO CONJUNTO NOVO e de conferência com observação obrigatória. Aprovação encaminha à etapa correspondente da Montagem; reprovação registra não conformidade e abre reposição pendente na Triagem. A Triagem confirma compra ou estoque antes da nova baixa.
- Cada chegada recebe receipt_id próprio. As ações RECEBIMENTO_CONJUNTO_NOVO e CONFERENCIA_CONJUNTO_NOVO ficam no tracking_data dos três componentes e do conjunto, além de history_events com responsável/data/hora, motivo e snapshot anterior. Aprovar uma reposição não apaga reprovações anteriores.
- Funções receive_new_core e inspect_new_core executam baixa/conferência/reposição de forma transacional e serializam pela O.S. Triggers impedem movimentação sem aprovação e a perda de registros de conferência por salvamentos antigos. SQL versionado em database/full-core-inspection.sql; teste real, sempre com rollback, em tests/core-inspection.sql.
- Bancada, Montagem, demais cards de produção e rastreio do quadro exibem as não conformidades. Pendências de reposição aparecem em Pedidos > Definir pedido, com motivo e botões de compra/estoque.
- Adequação dos conjuntos já recebidos: somente FULL em Montagem, sem serviços, sem conferência e sem turbina inteira, é encaminhado à Bancada; recebimentos e demais peças permanecem preservados. Backup anterior e SQL de adequação na pasta de artefatos da sessão, com nomes core-inspection-backup-2026-11-12.json e reconcile-core-inspection.sql.


## Retirada da chamada n8n da Qualidade — 20/11/2026

Analisado o export fornecido do workflow "TurboSul - Qualidade: Ações" (ID 4gWxDHe4ORH6Kxhm, path production/quality-action). Ele recebe POST, define Pronto para Entrega em service_orders sem conferir o status anterior, envia body.checks para checklist_quality e registra histórico com user_id fixo. Não há envio de aviso externo nem chamada a subworkflow no export. O cliente atual não enviava checks, logo o ramo de checklist recebia lista vazia.

Essas funções já pertencem a QualityFlow: saveFinal grava checklist_quality com tratamento de conflito, decide valida o ciclo e registra o inspetor autenticado, transitionOrder atualiza status e rastreio de componentes para Expedição. Removidos o POST redundante de executeQualityApproval e os endpoints não utilizados da página Qualidade. O sistema não faz mais chamadas ativas a webhooks n8n nos arquivos de execução revisados; permanecem configurações antigas sem uso nas outras telas. Isso não comprova ausência de workflows externos agendados ou outros consumidores do webhook.

Após publicar, esse workflow pode ser desativado no n8n, preservando o export e verificando outros consumidores/execuções em andamento antes da exclusão. Não houve acesso ao servidor n8n nem alteração de dados no Supabase nesta limpeza. O arquivo exportado contém credencial administrativa e permanece fora do repositório. Regressão em tests/quality-no-webhook.test.cjs testa aprovação pelo código, bloqueios, erro de gravação, repetição e ausência de chamadas externas; tests/quality-flow.test.cjs valida persistência e transições.
