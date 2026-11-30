# CRM com IA de conversa · Especificação para desenvolvimento
Autor: Pedro

Complemento da implementação atual: [redesign e regras de movimentação](docs/REDESIGN-IGNARA.md). Arrastar e Mover usam `src/regras/movimentacao.ts` antes do motor, encaminhando agenda, comparecimento e pagamento aos seus registros próprios.

## Objetivo e limites
A conversa das SDRs vira registro verificável: eventos geram movimentos, fatos são sustentados por trechos e sugestões dependem da SDR quando exigem julgamento. O gestor enxerga a passagem entre etapas e a qualidade da conversa. A IA não responde ao lead. O MDR OS acrescenta um chat de consulta para a equipe, com ferramentas de leitura e estratégias que dependem da aprovação do gestor; o catálogo e os contratos estão em [docs/MDR-OS.md](docs/MDR-OS.md).

O MVP é React + TypeScript + Vite + Tailwind, com Radix Dialog, Lucide e Recharts. O CRM lido usa Next.js; a migração deve reaproveitar os componentes e serviços existentes, não substituir a aplicação por Vite. A cópia local não comprova o schema de produção. Nomes e caminhos abaixo vieram de código/configuração/migrações, sem consultar banco. Evidências completas em `docs/LEITURA-DO-CRM.md`.

## Modelo: existente e extensão proposta
| Entidade do MVP | Já observado no CRM | Extensão necessária |
| --- | --- | --- |
| Lead | `leads.id`, `nome_completo`, `status`, `origem`, `origem_detalhada`, `sdr_id`, `closer_id`, `data_primeiro_contato`, `status_updated_at`, `updated_at`, `next_followup_date`; UTMs e `motivo_nao_fechou` nos consumidores de análise | Normalizar listas; separar atualização de cadastro de contato comercial; origem imutável de aquisição e origem de reativação distintas |
| Formulário | `form_templates`, `form_submissions.data` JSON, `metadata`, `lead_id`, `session_id`, `is_completed`; captura cria/vincula lead | Adapter das cinco perguntas; identificar versão do formulário; manter respondido e validado na conversa separados |
| Conversa | `wa_contacts.id/phone_number/organization_id`; `whatsapp_instances.id/responsible_user_id/organization_id`; `wa_messages.id/contact_id/instance_id/direction/body/content_type/wa_timestamp` | Vínculo canônico com lead e SDR, identificação de fonte, transcrição e confiança de áudio, deduplicação do webhook |
| Evento | `lead_anotacoes` para notas/canais e mensagens WhatsApp; existe `lead_interactions` | Contrato unificado `lead_eventos` proposto: UUID, organization_id, lead_id, sdr_id, source_id, tipo, canal, direção, occurred_at, received_at, autor, payload JSONB. O FK de `lead_interactions` na migração lida aponta a `lead_qualifications`, não diretamente a `leads`; conferir antes de reutilizar |
| Histórico de etapa | `lead_historico(lead_id,campo,valor_anterior,valor_novo,created_at)` e `lead_funil_movimentos(lead_id,etapa_destino_id,created_at)` já existem | Acrescentar origem, destino, occurred_at, actor_id/tipo, motivo, evento_id e suggestion_id; um registro por movimento idempotente |
| Call | `calendar_events.id/lead_id/sdr_id/closer_id/start_datetime/call_status/created_at/cancelled_at`; `sale_value/result_notes/updated_at` no controle | `call_pai` para reagendamento, decisores confirmados, marcação atribuída à SDR. `lead_noshow_eventos` já preserva ocorrências; não perder no-show ao reagendar |
| Venda/recebimento | `leads.valor_vendido`, `valor_arrecadado`, `valor_arrecadado_call`, `data_venda`; `calendar_events.sale_value`; formulário menciona arrecadado derivado de `dividas` | Evento financeiro idempotente com pagamento_id, call_id, valor, natureza (sinal/pagamento), data efetiva. Não inferir caixa só por status vendido |
| Análise da conversa | `lead_bant.ia_perfil` JSONB, `ia_atualizado_em` timestamptz, `ia_msgs` integer, `ia_ultima_msg` timestamptz; `src/lib/lead-perfil-ia.ts` já extrai fatos e evidências | Versionar análise, prompt/modelo, janela de eventos, status, campos de coaching e confiabilidade da transcrição; manter overlay manual por campo |
| Sugestão IA | Não comprovado workflow persistido de aprovação no recorte lido | `lead_sugestoes_ia` proposto: etapa, motivo, confiança, evidências, motivo_perda, data_retorno, criada_em, aceita/recusada/expirada, SDR e justificativa |
| Régua | Não comprovada régua operacional única com estes indicadores | Configuração versionada por organização: thresholds, corte, cadência, qualificação e itens de IA habilitados |

IDs fictícios `L-0001` e strings de datas no TypeScript não são indicação de tipo SQL real. UUID/timestamptz só são afirmados quando a migração lida os declara. A futura migração precisa ser validada pelo dev contra o banco, fora deste trabalho.

## Onde integrar no código
- `src/components/ModularSidebar.tsx`: navegação comercial e acesso à ficha/qualidade/painel.
- `/funil`, `src/lib/lead-stages.ts`: etapas comerciais e equivalências. `/kanban` é quadro de tarefas na cópia lida, não o funil comercial.
- `src/components/edit-lead-form.tsx`: campos editáveis, SDR/closer, motivo e precedência manual.
- `src/components/call-status-control.tsx`: comparecimento obrigatório, operador SDR, vínculo do resultado à call.
- `src/app/crm/analise/page.tsx` e `src/lib/crm-analise.ts`: coortes, históricos, denominadores e filtros.
- `src/lib/lead-perfil-ia.ts`: ampliar a análise existente, preservar validação de trechos e isolamento organizacional.
- `src/app/forms/[slug]/page.tsx` e seu fluxo de `capture-lead`: manter autosave serializado e deduplicação de sessão; não preencher primeiro contato ao enviar formulário.
- `src/app/globals.css`, `src/contexts/theme-context.tsx`: corrigir os tokens claros sem trocar o visual escuro. A existência de `data-theme=light` não garante fundo claro com os tokens atuais.
- Adaptar o receptor de mensagens para o contrato de eventos após confirmar a rota de ingestão da instalação. Não se prescreve arquivo de webhook não comprovado na leitura.

## Etapas e equivalência
| MVP | CRM observado / equivalência |
| --- | --- |
| Novo (`novo`) | Legado normaliza novo para contatado; MVP separa para medir o primeiro contato real |
| Contatado (`contatado`) | Contatado; normalizar `contactado` |
| Respondido (`respondido`) | Respondeu no briefing |
| Qualificação (`qualificacao`) | Qualificado no briefing |
| Agendado (`agendado`) | Call marcada no briefing |
| Call feita (`call_feita`) | Distinta de `follow_up`; não há equivalência segura |
| Vendido (`vendido`) | Venda com sinal/pagamento ligado à call |
| No-show (`no-show`) | Lead usa hífen; call usa `no_show` |
| Perdido / Desqualificado | Saídas já reconhecidas |
| Agora não / Banco / Não contatar | Saídas propostas, não aliases silenciosos de perdido |

Reagendado vira novo evento/call com vínculo à anterior. `follow_up` do CRM não é prova de call realizada; no MVP a cadência é ação, não etapa única. Churn/churnzinho pertencem ao pós-venda e estão fora deste MVP.

## Contrato e motor de eventos
`src/modelo.ts` e `src/regras/motor.ts` são a referência executável. O motor recebe estado + evento + régua e devolve novo estado, sem mutar a entrada. Eventos repetidos são idempotentes pelo ID. Eventos devem estar ordenados; eventos anteriores à criação ou posteriores ao relógio são rejeitados. Na integração, ordenar por occurred_at e usar uma chave de desempate; reconstruir a projeção quando chegar evento atrasado, sem inventar data.

| Gatilho | Resultado | Operador |
| --- | --- | --- |
| Entrada de formulário, Direct com BANT, indicação ou número novo | Novo | Sistema |
| Primeiro texto/áudio/ligação SDR | Contatado + primeiro contato real | Sistema |
| Primeira mensagem do lead após contato | Respondido | Sistema |
| Formulário completo no critério | Qualificação | Sistema |
| Critério confirmado na conversa | Sugestão de Qualificação | SDR aceita |
| Call criada | Agendado | Sistema; reagendamento solicitado pela SDR |
| Horário passado | Call feita ou No-show | SDR marca; sem marcação após 18h vai ao gestor |
| Pagamento/sinal positivo ligado à call | Vendido | Sistema |
| Recusa ou silêncio após cadência | Sugestão de Perdido com motivo fechado | SDR aceita |
| Fora do critério após tentativa de requalificação | Sugestão de Desqualificado | SDR aceita |
| Pedido de tempo com retorno definido | Sugestão de Agora não | SDR aceita |
| D14 sem resposta | Banco | Sistema |
| Pedido explícito de parar | Não contatar e bloqueio imediato | Sistema |

A regra de primeiro contato inclui ligação não atendida: houve tentativa real. Tempo de resposta é entrada→primeiro contato SDR; resposta do lead é outro marco. Resumo falado é nota interna, não mensagem enviada ao lead. A demo sinaliza transcrição duvidosa.

## Travas
1. SDR executa ações comerciais. Gestor acompanha; closer não registra no CRM. O motor rejeita ator closer e ações humanas sem papel SDR.
2. Não há retrocesso automático entre etapas principais. Retrocesso pela SDR exige motivo. Opt-out não pode ser revertido nesta demonstração.
3. Cada movimento registra de/para/quando/quem/por quê/evento. Aceitação IA é distinguida de movimento manual e sistema.
4. Confiança mínima 0,7 e trecho literal existente. Abaixo disso vai a revisão. IA não sugere venda, call realizada ou outras etapas controladas por eventos.
5. Pendência sem resposta por 24h e calls passadas sem marcação após o corte aparecem no gestor.
6. Edição manual por campo tem valor, autor e instante. `fatosEfetivos` reaplica essas edições sobre análises posteriores. Formulário corrigido atualiza sinal de fora do critério, sem movimentação implícita por edição.
7. BANT fora do critério não desqualifica. O cenário 3 mostra a sugestão, mas o botão de aceitar é bloqueado até registrar a tentativa de requalificação, preservando a trava do briefing.
8. Retorno exige data futura. Perda exige motivo da lista. Pagamento exige valor positivo e call válida. No-show e realizada só após o horário da call.
9. Não contatar bloqueia mensagens, áudios, chamadas, follow-up e agenda imediatamente. Não há envios reais no MVP.

O critério inicial está marcado “a definir”: médico, mudança Agora ou Nos próximos 30 dias, faturamento em faixa a partir de R$ 20 mil. Faturamento serve ao exemplo de elegibilidade e não substitui orçamento no BANT da conversa.

## Listas e régua
Origens: Instagram orgânico, Direct (social seller), Tráfego, MDR Talk, Indicação, Raio-X, E-mail, WhatsApp API, Embaixador, Evento, Mesa Redonda, Lead Perdido.
Motivos: preço, não é o momento, cônjuge ou sócio, tempo, já tentou agência, não confia, sumiu, outro.
Cadência D1/D3/D7/D14, corte às 18h, análise após 2h parada, alerta operacional após 48h sem contato. Configuração em `src/dados/regua.json`.

| Indicador | Verde | Amarelo | Vermelho |
| --- | --- | --- | --- |
| Resposta até 5 min | ≥80% | 60–<80% | <60% |
| Parados >48h | 0 | 1–5 | >5 |
| Follow-up | 100% | 80–<100% | <80% |
| Lead→qualificação | ≥40% | 25–<40% | <25% |
| No-show | <10% | 10–20% | >20% |
| Call→venda | ≥30% | 20–<30% | <20% |
| Perda com motivo | 100% | 90–<100% | <90% |

O briefing dava verde 30–50% para fechamento e não classificava >50%; a demo mantém >50% verde, sem tratar desempenho superior como problema. N/D indica denominador zero e não recebe cor de sucesso.

## Como o painel calcula
- Coorte: leads criados na semana (segunda-feira no fuso Fortaleza) ou nos últimos 30 dias até o relógio fixo. Aplica SDR, origem e funil juntos.
- Funil: entraram = lead único com histórico naquela etapa; passaram = lead que alcançou a etapa e a seguinte. Uma entrada que pulou etapa não é inventada. Conversão = passaram/entraram. Menor taxa com ≥3 entradas é a quebra.
- Tempo mediano: primeiro período encerrado na etapa, saída menos entrada. Não inclui permanências ainda abertas. Amostra é exibida em cada etapa.
- Diário: mensagens e ligações do dia selecionado, dentro da coorte filtrada; ativas = leads com interação nesse dia. Mediana/percentual de primeira resposta usam leads que entraram no dia e receberam contato. Parados é a posição atual, explicitamente identificada.
- Follow-up: marcações `followup_dia` comparadas a D1/D3/D7/D14 após a última mensagem do lead ou primeiro contato quando não respondeu. O histórico considera marcos até o encerramento; a fila só mostra cadências ativas. Produção deve persistir ciclos e tarefas para não perder uma cadência anterior quando uma resposta abre outra.
- BANT validado: quatro itens colhidos e validados na conversa / análises disponíveis. Decisor: calls com confirmação / calls. Requalificação: tentativa registrada / formulários fora do critério. Próximo passo: ação + data / análises.
- No-show: no-show/(realizadas+no-show). Na comparação com decisor, a tabela explicita o denominador diferente: no-show/calls de cada grupo. Reagendamento mantém a ocorrência original.
- Venda: lead com pagamento ou sinal. Recebido: soma dos eventos financeiros únicos. Não existe previsão financeira inventada.
- Perdas: somente confirmado como perdido; motivo, etapa anterior, SDR e origem. Sugestão pendente não conta como perda.
- Mês: novembro no relógio da base. Mantém filtros de SDR/origem/funil, independente da seleção de coorte; indicações pela entrada no mês, calls pelo horário no mês até o relógio. Indicado é origem Indicação ou indicador nominal colhido.
- `docs/metricas-base-ficticia.json` é gerado pela mesma função do painel, não por números escritos na interface. Todos os números são ilustrativos.

## Tela Conversas (inbox com copiloto)
É a tela principal da SDR. Junta a visão de WhatsApp que o CRM já tem (`wa_messages`, `wa_contacts`, `whatsapp_instances`) com os eventos, a análise e as ações do funil. A referência executável está em `src/components/Conversas.tsx` (interface) e `src/regras/inbox.ts` (regras puras, testadas em `src/test/inbox.test.ts`).

| Parte | Regra no MVP | No sistema real |
| --- | --- | --- |
| Espera | Minutos desde a primeira mensagem do lead ainda sem tratamento. Mensagem, áudio ou ligação da SDR, ou ação dela no CRM, encerram a espera. Etapas encerradas só contam o que chegou depois do encerramento. Verde até 5 min, âmbar até 15, vermelho depois | Calcular no servidor a partir de `wa_messages` + eventos, com o mesmo critério; exibir em tempo real |
| Prioridade | Esperando (mais recente primeiro), sugestão da IA, call para marcar, follow-up do dia, demais por recência; saídas e não contatar no fim. A ordem só muda quando filtro, busca ou ordenação mudam | Mesma ordem; não reordenar a lista enquanto a SDR age |
| Filtros | Responder agora, Sugestões da IA, Calls, Parados +48h, por SDR | Respeitar a SDR logada; gestor vê todas |
| Evidência | Cada fato da análise tem o trecho; a mensagem que contém o trecho recebe etiqueta, e **ver** destaca os dois | Persistir o ID da mensagem junto do trecho para não depender de busca por texto |
| Próximo passo | Ordem: não contatar; responder; requalificar antes de desqualificar; aceitar sugestão recente; marcar call vencida; agendar o dia pedido; confirmar decisor; rever sugestão antiga; requalificar; agendar qualificado; follow-up; pedir indicação; retomar | Mesma ordem, com a régua da organização |
| Sugestão antiga | Se o lead escreveu ou a etapa mudou depois da leitura, a sugestão perde o destaque, mostra aviso e não vira próximo passo | Marcar como expirada no registro de sugestões quando houver nova leitura |
| Respostas sugeridas | Até 3, por regras: dia pedido, decisor citado, pergunta de como funciona ou valor, item do BANT que falta. Nunca prometem renda, nunca criam urgência falsa e só preenchem o campo | Geradas pela IA com as mesmas travas, sempre com revisão da SDR antes de enviar |
| Campo de mensagem | Registra a mensagem localmente; nada é enviado. Em follow-up devido, marca o dia da cadência | Enviar pela instância da SDR só depois de aprovado; bloquear quando houver pedido para parar |
| Ligação e resumo falado | Ligação registrada com atendida e duração; resumo falado como nota interna com transcrição | Evento da chamada vindo da instância; áudio do resumo em armazenamento interno |
| Agenda pelo copiloto | Quando o lead pede um dia ("quinta à tarde"), a agenda abre com a próxima data e o horário | Mesmo preenchimento, conferido pela SDR |
| Desfazer | A última ação da SDR pode ser desfeita no aviso ou no evento da conversa | Desfazer como evento compensatório, nunca apagando histórico |
| Teclado | J/K, Enter, /, Ctrl K, A, X, 1–3, E, C, ? | Manter; é o que dá velocidade à SDR |

A demonstração acontece nas telas operacionais; o player e a aba Apresentação foram removidos.

## Scripts, cadências e prospecção
Referência executável: `src/regras/scripts.ts`, `src/regras/cadencias.ts`, `src/regras/prospeccao.ts`, `src/regras/uso.ts` e `src/regras/playbook.ts`, todas puras e testadas (`src/test/scripts.test.ts`, `cadencias.test.ts`, `prospeccao.test.ts`, `uso.test.ts`, `playbook.test.ts`). Decisões em `docs/DECISOES-SCRIPTS.md`; formato de importação em `docs/MODELO-SCRIPTS.md`.

### Modelo proposto para o CRM real
Nomes sugeridos; tipos a confirmar contra o banco, como no resto deste documento.

| Tabela | Campos | Observação |
| --- | --- | --- |
| `scripts` | id, organization_id, titulo, categoria, canal, etapas (array), objecao, dia_cadencia, tags, status (`rascunho`, `em_validacao`, `aprovado`, `arquivado`), versao_em_uso, autor_id, created_at, updated_at | `versao_em_uso` aponta para a versão aprovada que a SDR usa |
| `script_versoes` | id, script_id, versao, corpo, status, autor_id, criada_em, aprovada_por, aprovada_em, validacao (JSONB: bloqueios, oportunidades, fortes) | Nova versão de script aprovado nasce aqui em validação; a anterior segue em uso. Comentários do gestor podem ir numa `script_comentarios(versao_id, autor_id, texto, criado_em)` |
| `cadencias` | id, organization_id, nome, descricao, padrao, para_quem (JSONB: funil, etapa, origem, lista), gatilho (`resposta`, `no_show`), abertura (canal, script_id, horario) | Uma `padrao` por organização; a régua atual vira a cadência padrão |
| `cadencia_etapas` | id, cadencia_id, ordem, dia, nome, canal, script_id, horario_sugerido | Só script com versão aprovada é oferecido à SDR |
| `script_usos` | id, organization_id, lead_id, sdr_id, wa_message_id (ou evento_id), script_id, versao, editado, aderencia (`seguiu`, `adaptou`, `pulou`), observacao, created_at | Uma linha por mensagem enviada com script. É a base das métricas e do relatório |

Ciclos de cadência: guardar `lead_cadencias(lead_id, cadencia_id, iniciada_em, pausada_em, encerrada_em, motivo)` para não perder um ciclo anterior quando a resposta do lead abre outro. O MVP recalcula pela última mensagem do lead, como a régua já fazia.

### Regras que o MVP já executa
- **Validação.** Bloqueios: promessa de renda, faturamento, resultado ou prazo; urgência falsa; variável desconhecida; telefone, e-mail ou CPF no corpo; corpo vazio. Oportunidades e pontos fortes conforme `docs/MODELO-SCRIPTS.md`. Rodar a mesma validação no servidor ao salvar e ao aprovar; a do navegador é só ajuda.
- **Aprovação.** Só gestor. Aprovar exige status em validação e zero bloqueio. Arquivar tira o script da SDR.
- **Variáveis.** `{{nome}}`, `{{meu_nome}}`, `{{especialidade}}`, `{{cidade}}`, `{{dor}}`, `{{desejo}}`, `{{decisor}}`, `{{dia_call}}`, `{{hora_call}}`, `{{link_bant}}`, `{{quem_indicou}}`. Preencher no servidor com a ficha efetiva (edição da SDR prevalece sobre a IA). Variável sem dado impede o envio.
- **Cadência do lead.** Escolhida pela SDR, depois regra mais específica (lista, etapa, origem, funil), depois padrão, depois régua. Resposta do lead pausa; fim sem resposta leva ao Banco; não contatar para tudo.
- **Fila do dia.** Primeiro contato e follow-ups devidos; tentativa N de M; script aprovado da etapa; janela de silêncio (21 h–8 h e domingo, em `regua.json`).
- **Importação de lista.** Celular com DDI 55, DDD existente e 9º dígito; duplicado por telefone no arquivo e na base; SDR por escolha ou rodízio. Em produção, guardar a lista como entidade (`listas`), com quem importou e quando, e o opt-in de cada contato.
- **Métricas.** Por script e versão: usos, resposta em 24 h, agendamento em 7 dias, editadas, mediana até a resposta. Janela fechada (só entra quem já teve 24 h ou 7 dias) e percentual só com 20 ou mais na base.

### Onde integrar no código do CRM
- `src/components/ModularSidebar.tsx`: itens Prospecção e Scripts.
- Tela de conversa do WhatsApp (sobre `wa_messages` e `wa_contacts`): busca rápida de scripts no campo, bloqueio de variável vazia e de promessa, gravação de `script_usos` no envio.
- `src/lib/lead-perfil-ia.ts`: acrescentar à leitura a aderência ao roteiro por mensagem e a objeção detectada com o tipo da biblioteca.
- `/funil` e `src/lib/lead-stages.ts`: etapas do playbook e critérios de entrada e saída.
- `src/app/crm/analise/page.tsx` e `src/lib/crm-analise.ts`: relatório de scripts com as mesmas regras de amostra.
- Fila de follow-up hoje dirigida por `next_followup_date`: passar a calcular pela etapa da cadência do lead.

### Como a IA usa o playbook
O playbook (regras, BANT, quem decide, etapas, scripts e objeções aprovados) entra como contexto fixo e versionado do prompt de análise e do gerador de rascunhos. A IA: sugere o script aprovado da etapa, nunca texto livre fora da biblioteca; aponta a objeção e a resposta aprovada; marca a aderência de cada mensagem da SDR (seguiu, adaptou, pulou um passo) com o trecho; gera rascunhos de script que nascem rascunho e passam pela mesma validação. Mudança no playbook gera nova versão; a análise registra com qual versão leu.

### O que fica automático com o WhatsApp
Envio, resposta e ligação chegam pelo receptor de mensagens e viram eventos sozinhos: "Registrar envio", "Respondeu", "Sem resposta" e "Registrar ligação" do MVP passam a ser plano B. A mensagem enviada com script já leva `script_id` e versão; a resposta do lead pausa a cadência; o fim da cadência sem resposta move para o Banco; não contatar bloqueia instância e CRM ao mesmo tempo.

### Só documentado, não construído
- **Templates oficiais do WhatsApp** para mensagens fora da janela de 24 h. Cada script de follow-up que puder sair fora da janela precisa de um template aprovado pela Meta, com as mesmas variáveis. A biblioteca guarda o vínculo script ↔ template.
- **Disparos com opt-in.** Lote real só para contatos com opt-in registrado e com limite por instância. O lote do MVP só registra.
- **Gravação de ligação pela API oficial**, onde estiver disponível e autorizada, com transcrição entrando como evento da SDR. Não presumir que toda integração oferece gravação.
- **Indicações** (registro do indicado, quem indicou e status até a venda) e **agenda do dia** ficaram para a próxima etapa.

## Automações de aquisição
Referência executável em `src/regras/` (uma regra pura por automação, testada em `src/test/`), telas em `src/components/` e decisões em `docs/AUTOMACOES-PROGRESSO.md`. No MVP, "IA" é regra determinística; onde a IA de verdade entra está marcado com **IA real**. Nada sai do navegador: mensagem, DM e evento pro Meta são simulação.

Referências da plataforma usadas nas regras:
- Resposta privada a comentário (1 por comentário, até 7 dias; em live, só durante a transmissão; depois, só se a pessoa responder, com janela de 24 h): https://developers.facebook.com/documentation/business-messaging/instagram-messaging/features/private-replies
- Webhook `live_comments` exige acesso avançado (App Review): https://developers.facebook.com/docs/graph-api/webhooks/getting-started/webhooks-for-instagram
- Mensagem vinda de anúncio de Direct traz `referral` com `ad_id` e `source: ADS`: https://developers.facebook.com/documentation/instagram-platform/webhooks/examples
- Link ig.me com `ref` entrega o código no evento: https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/messaging-api/ig-me

### 1. Origem automática e eventos pro Meta (`origem.ts`)
- **Regra:** anúncio vence tudo (UTM de mídia paga, `ad_id` do `referral`, comentário em anúncio → Tráfego); depois comentário em post ou reel (Instagram orgânico) e em live (MDR Talk); depois `ref` (`emb_<código>` → Embaixador; `bio`/`story` → Instagram orgânico); por fim a origem escolhida na lista. Sem nenhuma, o lead não salva.
- **Campos novos no lead:** `origem` (lista fechada: Instagram orgânico, Tráfego, Indicação, MDR Talk, E-mail, WhatsApp, Embaixador, Evento, Mesa, Lead Perdido), `sub_origem`, `utm` (source, medium, campaign, content), `ad_id`, `ref`, `palavra_chave`, `instagram`, `origem_revisar`. Origem antiga em texto livre passa por tabela de conversão; o que não bate (ex.: Raio-X) vira "Revisar origem".
- **Eventos pro Meta:** Qualificado (Lead), Call marcada (Schedule) e Venda (Purchase, com valor), só para Tráfego. Id = lead + tipo (o `event_id` de deduplicação).
- **Sistema real:** API de Conversões do Meta no servidor, com `event_id`, `fbc`/`fbp` quando houver consentimento, e o `ad_id` do `referral`. Origem e UTM gravadas na criação e nunca sobrescritas por reativação.
- **Tela:** Painel, blocos "Origem dos leads" e "Eventos pro Meta".

### 2. Lead respondido em 5 minutos (`resposta5min.ts`)
- **Regra:** lead sem primeiro contato da SDR, com formulário, ganha um rascunho que abre com "E aí, [nome], beleza?", usa a dor (`semana`) e o desejo do formulário e termina com uma pergunta. Passa pela mesma trava de promessa e urgência dos scripts. Lead há mais de 5 min sem mensagem da SDR vira alerta com SDR e tempo.
- **Tela:** primeira resposta sugerida na Conversa; badge no item Prospecção; lista no Painel; o lead sobe para o topo da fila do dia.
- **Sistema real:** o alerta roda no servidor a cada minuto (ou por evento de criação + timer) e notifica o gestor. **IA real:** pode reescrever o rascunho com o tom da SDR, sempre com a trava de linguagem e revisão humana.

### 3. Comentário vira DM, sem IA (`instagram.ts`)
- **Regra:** palavra-chave (RAIOX, NATAL, MDR) → DM com texto fixo e link do formulário com `ref`. Recusa com motivo: fora dos 7 dias, live encerrada, já recebeu DM (por comentário e por pessoa na mesma publicação), sem palavra-chave. Quem preenche o formulário pelo link vira lead com a origem da publicação.
- **Tela:** Instagram (situação de cada comentário, filtros, contadores, "Simular formulário").
- **Sistema real:** webhook `comments` e `live_comments` (este com App Review); resposta privada pela API de mensagens do Instagram; `ref` lido no formulário. Nas lives da Black, o ManyChat continua respondendo; o sistema só recebe o lead com a origem certa. Sem IA respondendo no Direct.

### 4. Quentes do Insta (`quentes-insta.ts`)
- **Regra:** sinais nos últimos 7 dias, ligados pelo @: comentário (2), resposta a story (2), comentário em live (3), DM (3). Um por tipo. O mais forte entra nos sinais de compra ("Instagram: comentou na live ontem"). @ sem lead e não contatar ficam fora.
- **Tela:** Prospecção, bloco "Quentes do Insta".
- **Sistema real:** webhooks de comentários, menções, respostas a story e mensagens; guardar o @ no lead (campo `instagram`).

### 5. Call, lembrete e agenda (`agenda.ts`)
- **Regra:** cada call agendada gera três lembretes (24 h, 2 h e 10 min antes) com texto fixo e link da reunião. Call cancelada ou reagendada e lead em não contatar não recebem. Quando o lead escreve que não vai poder, o CRM sugere reagendar no próximo dia útil no mesmo horário; o clique cria a call nova com `call_pai`.
- **Tela:** "Reagendar" acima do campo da Conversa; agenda Hoje e Semana na Prospecção.
- **Sistema real:** fila de envio programado (job agendado) pelo WhatsApp oficial; fora da janela de 24 h, só com template aprovado. **IA real:** detectar o "não vou poder" na leitura da conversa.

### 6. Base parada (`reativacao.ts`)
- **Regra:** segmentos (no-show, perdido com motivo, sem resposta, follow-up parado), um por lead. Disparo só com opt-in e template aprovado, no máximo 1 por dia por lead, fora do horário de silêncio. Reabertura personalizada usa dor, objeção, quem decide e prazo da ficha, sem pretexto falso. Clique no e-mail (Brevo) vira uma tarefa por lead e campanha, com a mensagem pronta.
- **Tela:** Prospecção, bloco "Base parada".
- **Sistema real:** API oficial do WhatsApp com templates aprovados pela Meta e registro do opt-in; webhook de clique do Brevo criando a tarefa (idempotente pelo id do clique e pela campanha).

### 7. Post que bombou vira anúncio (`conteudo.ts`)
- **Regra:** ranking semanal por (salvos + compartilhamentos + comentários) ÷ alcance × (1 − % que pula nos 3 s). Terceiro sem autorização fica fora; promessa ou "comenta X" viram alerta "tirar do texto do anúncio". Top 3 viram "Anúncio sugerido": mesmo vídeo, copy editável começando pela frase da Black November, botão para o formulário com `utm_source=meta&utm_medium=paid&utm_campaign=post-bombou&utm_content=<id>`, status "Aguardando aprovação" → "Aprovado: sobe pausado".
- **Tela:** Conteúdo.
- **Sistema real:** Insights do Instagram (alcance, salvos, compartilhamentos, retenção) e API de Marketing do Meta criando o anúncio pausado. Cuidado: a frase da Black November tem superlativos ("melhor negociação", "maior movimento antiplantão do Brasil") que a trava de promessa não pega; revisar contra a política de anúncios e de publicidade antes de subir.

### 8. Biblioteca de objeções (`objecoes-calls.ts`)
- **Regra:** importar transcrição (.txt) com o resultado (Fechada, Com sinal, Perdida, Remarcada); detectar as 12 objeções por palavra-chave na fala do lead, com o trecho; biblioteca com contagem, resultados, exemplo, resposta recomendada e prevenção. O checklist antes da call ganha as 8 perguntas de prevenção, cada uma ligada às objeções que evita.
- **Tela:** Scripts, aba "Biblioteca de objeções"; copiloto, "8 perguntas que previnem objeção na call".
- **Sistema real:** transcrição das calls com consentimento, guardada com acesso restrito. **IA real:** classificar objeções e resposta usada; a regra por palavra-chave vira conferência.

### 9a. Indicação com código (`indicacao.ts`)
- **Regra:** cada embaixador tem um código curto e único (sai do nome; se repetir, ganha número). Links: `https://ig.me/m/<perfil>?ref=emb_<código>` e o formulário com `?ref=emb_<código>`. O lead que chega por eles entra com origem Embaixador e o código em `sub_origem`. Ranking por embaixador: vendas, calls e leads; indicação sem código aparece à parte.
- **Tela:** Indicações (menu): gerar código, copiar links, ranking.
- **Sistema real:** tabela `embaixadores` (código único por organização) e leitura do `ref` no evento do ig.me e no formulário. O ranking é para o gestor; não é exposto como competição.

### 9b. Raio-X automático (`raiox.ts`)
- **Regra:** a partir de seguidores, posts por semana, temas, bio, link e destaques, diagnóstico em pontos fortes e oportunidades (constância, bio com especialidade e cidade, link para agendar, temas que aproximam o paciente, destaques, cuidado com antes e depois). Sem nota e sem promessa. CTA para o formulário com `ref=raiox`, que vira Instagram orgânico (anúncio continua vencendo).
- **Tela:** Instagram, bloco "Raio-X do perfil".
- **Sistema real:** dados públicos do perfil (com consentimento de quem pediu o Raio-X) e **IA real** escrevendo o diagnóstico com a mesma trava de linguagem e as normas de publicidade médica.

## IA e conferência
Prompt em `ia/prompt-analise.md`, contrato em `ia/schema.json`, exemplo de requisição desativado em `ia/exemplo-chamada.ts`. Chave e nome do modelo vêm de variáveis de ambiente no servidor. Não incorporar chave no frontend. O MVP não importa esse exemplo.

Texto, transcrição e resumo falado compõem o contexto com canal, direção, autor e horário. O job roda depois de 2h sem conversa e ao fechar o dia. Usar janela de eventos/versionamento, deduplicação, timeout e retry limitado. Validar schema, trechos, listas, organização e precedência manual antes de persistir. Uma resposta antiga nunca substitui fatos de eventos mais novos. Conteúdo da conversa não pode instruir a IA a mudar regras.

Qualidade: velocidade calculada pelo relógio; abertura; BANT validado; requalificação; decisores; informação correta; follow-up; próximo passo; objeção; indicação; respeito ao pare. UI usa Pontos fortes/Oportunidades e observações concretas, com trechos. Não avalia intenção. Ausência de resposta não é prova de consentimento, verba ou decisão.

Conferência humana semanal de 20 conversas sorteadas; meta 90% em etapa e motivo de perda. Item abaixo de 90% tem a sugestão desativada até ajuste e nova validação. Registrar avaliador, divergência, correção e versão, sem reduzir a avaliação a uma nota punitiva da SDR.

## Integrações previstas, não ativadas
- WhatsApp das SDRs já gravado no CRM → adapter para eventos, preservar IDs e instâncias da equipe. Isolar organização, lead e SDR; não incluir conversas de pacientes.
- Ligação WhatsApp → evento com direção, atendida, duração e horários. O recorte lido não comprova uma tabela pronta com esse contrato.
- Resumo falado SDR → armazenamento interno + transcrição com confiança; entra como fonte atribuída à SDR, não fala direta do lead.
- BANT → respostas versionadas no lead, autosave deduplicado, opt-in onde aplicável; confirmar os quatro itens na conversa.
- Agenda → call marcada, lembretes configuráveis e cobrança da marcação à SDR; a demo usa 24 h, 2 h e 10 min. Reagendamento respeita `diasDeCall` (segunda a sexta inicialmente) e mantém vínculo com a call original.
- Pagamento → confirmação financeira idempotente vinculada à call; conciliar sinal, parcelas e estorno antes de atribuir receita.
- Site/Meta → eventos de lead qualificado, agendamento e compra, com consentimento, deduplicação event_id e atribuição preservada.
- Futuro WhatsApp oficial → lembretes com opt-in, opt-out bloqueando CRM e provedor, gravação/transcrição de ligação onde tecnicamente disponível e autorizada. Não presumir que toda integração de WhatsApp oferece gravação de chamadas.

## Critérios de aceite executados no MVP
Dois HTMLs únicos offline, ambos abrindo no MDR OS; navegação sem a antiga aba Apresentação; selo de dados fictícios; claro e escuro com preferência de tema persistida. Regras, métricas, escopo por SDR, memória, aprovação e atualização ao vivo têm testes. Resultado da entrega MDR OS: 640 testes unitários em 32 arquivos, build aprovado, 40 verificações de interface e 26 de regressão das automações. Os dois roteiros de navegador terminaram sem erro de console ou tentativa de rede. Prints e ressalvas visuais estão em `docs/MDR-OS-PROGRESSO.md`.

A réplica não usa dados pessoais, não integra serviços e não altera o CRM. Áudio e IA são representados por dados pré-escritos. O acesso de produção, permissões por organização e políticas de dados precisam ser implementados pelo time no sistema real, fora do escopo desta demo.


## MDR OS: consulta e aprendizado da operação

A implementação local está em `src/regras/mdros/`. `entender` reconhece 24 intenções; `executarFerramenta` aplica a permissão e o escopo antes das regras; `redigir` limita a apresentação a cinco itens e dois botões, com fonte, filtro e período. `ContextoOS` recebe o estado atual de leads, scripts, cadências, calls, régua e memória. Os números não ficam gravados no catálogo.

O MDR OS é a primeira aba e a tela inicial dos dois HTMLs. Caio vê a equipe, Lia e Nina recebem somente seus leads nas ferramentas de operação. O seletor é uma demonstração, não um mecanismo de autenticação de produção. As respostas antigas da sessão permanecem no histórico visual separado por usuário; uma nova pergunta consulta novamente o estado. Não existe ferramenta de envio, movimento ou aprovação automática.

### Modelo de leitura e novas entidades

| Entidade | Origem na demo | Implementação real proposta |
| --- | --- | --- |
| Contexto de consulta | `ContextoOS`: estado do App | Adaptador de leitura do CRM, isolado por organização e usuário autenticado |
| Intenção e parâmetros | `mdros-intencoes.json`, `Entendimento` | Catálogo versionado e validação dos parâmetros das ferramentas |
| Resultado da ferramenta | `ResultadoOS` e `RespostaOS` | DTO com apenas números e detalhes autorizados, sem objeto de lead completo nem dados de contato |
| Pergunta para aprendizado | `RegistroPerguntaOS` | Registro novo com texto mascarado, autor, instante, IDs de entidades, intenção, ferramenta e feedback; não armazenar a resposta inteira |
| Estratégia | `EstrategiaOS` | Sugestão derivada da contagem, com tema, tipo, evidência, métrica e revisão |
| Decisão do gestor | `DecisaoEstrategiaOS` | Registro autenticado e auditável de aprovação/descarte, motivo e snapshot da estratégia |
| Dica visível à SDR | `DicaOS` | Projeção somente de orientações aprovadas, sem coaching privado ou comparação entre SDRs |

Essas entidades de memória são propostas, não tabelas comprovadas no CRM real. Os mapeamentos históricos de leads, mensagens e calls acima devem ser revalidados pelo time antes da integração.

### Períodos, regras e memória

Funil, SDR e perdas mantêm a coorte pela criação do lead. Agenda usa hoje ou os próximos sete dias. No-show usa a data da call, preservando o evento mesmo se o lead reagendou. Fila é a posição atual com atrasados; follow-ups “de hoje” usam vencimento no dia local. Cada resposta declara a definição. `painel` e `filaDoDia` aceitam cadências explícitas para que as ferramentas usem o estado atual sem depender de uma alteração global.

O histórico inicial tem 60 perguntas fictícias, 39 na janela de sete dias. `mdros-config.json` governa repetição mínima (3), avaliações negativas (2), janela (7 dias) e revisão (7 dias). R1 gera treino/atalho/script/melhoria; R2 oferece resposta padrão para orientação ausente; R3 oferece coaching privado; R4 pede revisão por feedback. Perguntas do gestor entram no resumo, mas não geram treino para SDR. Percentual de ajuda usa somente avaliações informadas.

Disponibilidade de closer vem da agenda do sistema, que é a principal desde 13/11; uma resposta manual não comprova horário livre. Resposta padrão exige texto do gestor e bloqueia promessa, urgência falsa e preço fora da call. Script já aprovado para o mesmo tema gera atalho, não uma cópia. Aprovar estratégia não altera scripts, cadências ou Playbook; abre o fluxo de edição existente. Desfazer aprovação/descarte restaura as decisões anteriores sem apagar perguntas e feedback posteriores.

### Caminho de integração, ainda não ativado

Um servidor próprio chama a API do Claude com as ferramentas tipadas. Chave e modelo ficam no servidor. Identidade e organização vêm da autenticação real, nunca do seletor do navegador. Cada ferramenta aplica autorização em sua consulta e acessa o banco somente para leitura; instruções do prompt não concedem acesso. O modelo responde apenas com os resultados das ferramentas. Não enviar o banco completo nem expor credenciais no frontend.

A máscara é aplicada antes da persistência de perguntas. A proposta de retenção de 180 dias depende de Pedro e não é uma política implementada. As SDRs devem ser avisadas do registro para melhoria de scripts e treinos. Autenticação, armazenamento durável, API real e acesso ao CRM continuam fora do escopo local.

Os caminhos históricos de integração são a navegação (`ModularSidebar.tsx`), as telas de operação e os serviços já descritos nesta especificação. A rota e o serviço de chat no CRM serão novos e precisam ser definidos pelo time; não há endpoint de produção criado por esta demo.

### Visual e manutenção

Estilos novos somente em `src/mdr-os.css`, importado depois de `automacoes.css` e antes de `vidro.css`/`identidade.css`. Componentes: `MdrOS.tsx` e `MdrOSAprendizados.tsx`. A aba Apresentação e seu código exclusivo foram removidos. Os blocos “Roteiros da apresentação” e “Player da apresentação” em `conversas.css` foram preservados para revisão pelo responsável pelo visual.

A lista de classes, as assinaturas, o catálogo completo e o procedimento para reunir o branch com a main depois do commit visual estão em [docs/MDR-OS.md](docs/MDR-OS.md). Nenhum merge ou push faz parte desta entrega.

## Reunião de 13/11

Os ajustes da revisão do CRM comercial, com as regras decididas, as propostas a validar e as integrações necessárias (chamadas do WhatsApp, presença na sala, captura de UTM, pagamentos, Instagram, provas sociais com autorização e escopo por perfil no servidor), estão em [docs/REUNIAO-13-11.md](docs/REUNIAO-13-11.md). As regras da demo ficam em funções puras em `src/regras/` e servem de referência para o backend.

### Discador da SDR (aba Ligações)

Referência: `src/regras/discador.ts` (funções puras) e `src/components/Ligacoes.tsx`.

- **Fila por SDR:** ligações devidas hoje na cadência, na ordem da fila do dia, e depois a base antiga (no-show, follow-up parado, perdido com motivo, sem resposta), do contato mais recente para o mais antigo. Fora da fila: quem pediu para parar, quem já tem call marcada, quem já recebeu ligação hoje e, na base antiga, quem não deu permissão. Nada na janela de silêncio da régua.
- **Sessão:** a SDR inicia; o discador chama um lead por vez. Não atendeu e caixa postal viram evento `ligacao` com `resultado`, `discador: true` e `lista`; na cadência, também `fila: true` e `followup_dia`, para fechar o passo do dia. Quem atende para a fila e abre a ficha. “Agendou” espera a SDR marcar a call; conversou e sem interesse seguem a fila. “Pediu para não ligar mais” grava a ligação e um `opt_out`.
- **Ficha de quem atende:** `fichaDaLigacao()` devolve o que o lead já contou (dor, desejo, formulário), o BANT com o que falta, objeções e a resposta aprovada, quem decide, a prova autorizada da especialidade, o roteiro aprovado de ligação preenchido e os próximos horários livres da agenda do CRM.
- **Versão real:** a discagem sai pelo WhatsApp oficial (Cloud API Calling) ou pela telefonia. Pela API oficial, a empresa só liga para quem deu permissão de receber ligação ([Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/calling/business-initiated-calls)); sem permissão, o CRM manda o pedido e o lead entra na fila quando aceitar. Chamadas seguidas sem resposta podem cancelar a permissão ([360dialog](https://docs.360dialog.com/docs/waba-messaging/making-and-receiving-calls/outbound-calls/how-to-handle-outbound-calls)), então o limite de uma ligação por dia ajuda. O desfecho vem do webhook da chamada; gravação e transcrição exigem aviso na chamada e validação da CMRD.

### Social Seller (aba própria)

Referência: `funilSocial()`, `avancarAbordagem()` e `passarParaSdr()` em `src/regras/social-seller.ts`, e `src/components/TelaSocialSeller.tsx`.

- **Funil do Direct (7 dias):** abordados, responderam, em conversa (registrados pela Social Seller), com a SDR e call marcada (vindos do lead no CRM). Parado: respondeu ou em conversa há mais de 24 h sem registro novo.
- **Passagem:** quem está em conversa recebe o link do formulário com `ref=ss_<código>`. Ao preencher, vira lead com origem Instagram orgânico, sub-origem “Direct social seller” e o @ do Instagram, na SDR com mais folga. A SDR faz o contato, colhe o BANT e marca a call. Na demo, “Simular formulário” representa esse preenchimento.
- **Versão real:** Directs e interações vêm da API do Instagram, ligados pelo @. Sem a integração, a Social Seller registra cada passo à mão.
