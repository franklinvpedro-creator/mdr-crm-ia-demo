# Decisões: scripts, cadências e prospecção
Autor: Pedro

Registro do que foi decidido sem perguntar, para conferir depois. Cada item diz o quê e por quê.

## Fase 1: scripts
1. **Versão em uso e proposta.** O tipo `Script` ganhou `proposta?` (a nova versão em validação) e `comentarios?`. Assim a regra "a anterior continua em uso até a nova ser aprovada" fica explícita: `corpo` é sempre o texto aprovado que a SDR usa; `proposta` é o que o gestor revisa.
2. **Campo `dia`.** Follow-ups de cadência têm `dia` (1, 3, 7, 14). É o que liga o passo "Follow-up D3" do copiloto ao script certo, sem depender do título.
3. **Variável `{{quem_indicou}}`.** Acrescentada à lista do pedido, porque a abertura por indicação precisa citar quem indicou. `{{empresa}}` (vista no outro sistema) não entra: o MDR é sempre o mesmo, e variável desconhecida é bloqueio.
4. **Validação por regras escritas.** Expressões regulares em português, em `src/regras/scripts.ts`. São conservadoras de propósito: "os valores a gente apresenta na call" não conta como preço; "faturar 50 mil por mês" conta como promessa. A lista de entregáveis por tópicos só vale para mensagem; o roteiro de ligação é escrito em tópicos de propósito.
5. **Último follow-up.** Reconhecido por `dia: 14` ou por "D14", "último" ou "encerramento" no título ou nas etiquetas. Nele não se cobra "valor": cobra-se a saída respeitosa.
6. **Pendência na importação.** Conta como pendência tanto campo faltando (sem título, categoria desconhecida) quanto bloqueio da validação. Por isso o exemplo mostra "4 scripts lidos, 1 com pendência".
7. **Ver como gestor ou SDR.** A demonstração abre na visão do gestor (é o que o menu lateral já diz). Um seletor na tela Scripts troca para a SDR, que não vê Aprovar, Devolver nem Arquivar. Em produção, isso vem do login.
8. **Roteiro de ligação fora da busca rápida.** Na conversa, `S` só traz mensagem e áudio. O roteiro de ligação aparece na biblioteca e na Prospecção, não vira texto no campo.
9. **Promessa no campo da conversa bloqueia o Enter.** O aviso mostra o trecho e uma alternativa. Achamos melhor segurar do que deixar registrar com um alerta: a regra do MDR é "nunca prometer".
10. **"Gerar com IA" virou "Rascunho do playbook".** Um texto-base por categoria, escrito com as regras do MDR, que nasce rascunho e passa pela mesma validação. O botão é dourado (IA). Na versão real, a IA gera no servidor.
11. **Exportar.** Baixa o arquivo pelo navegador (Blob). Como plano B para `file://`, o texto aparece na janela para copiar.
12. **Sem dependência nova.** Diferença por linha (LCS), leitura de arquivo (FileReader) e destaque de variáveis no campo (camada por trás do textarea) foram escritos à mão.

## Fase 2: cadências
13. **Cadência do lead.** Ordem: a escolhida pela SDR (evento com `cadencia_id`), depois a regra mais específica (lista, etapa, origem, funil), depois a padrão. Sem nenhuma, vale a régua de `regua.json`. A régua continua sendo o plano B.
14. **Cadências em uso num registro do módulo.** `followups()` é chamada em muitos lugares (painel, fila, copiloto). Em vez de passar a lista por todos, o App informa as cadências editadas com `definirCadencias()`. A função também aceita a cadência como parâmetro, para testes.
15. **A "Cadência padrão" é a régua.** Mesmos dias (D1/D3/D7/D14) e mesmo início da contagem. O teste compara, lead a lead, o resultado pela cadência com o resultado pela régua.
16. **Números do painel mudaram um pouco.** Leads de reativação passaram para o "Reengajamento do banco" (D2/D5/D10) e os de no-show para a "Cadência no-show" (D0/D1/D3). Follow-ups devidos foram de 79 para 77 (Nina) e de 42 para 40 (Lia) em `docs/metricas-base-ficticia.json`. É o efeito esperado de cada lead seguir a sua cadência.
17. **Arrastar muda a sequência, não os dias.** Os dias ficam nas posições, sempre crescentes; o que se move é a etapa (nome, canal, script). Mudar o dia num seletor reordena a lista pelos dias. Assim a ordem vista é sempre a ordem real.
18. **Fim da cadência leva ao Banco.** O motor passou a aceitar `fim_cadencia: true` além do `dia: 14`, para cadências que terminam em outro dia (D3, D10). A regra antiga do D14 continua valendo.
19. **Resposta "pausa" a cadência** do jeito que a régua já fazia: a contagem recomeça da última mensagem do lead. Em produção, o ideal é guardar ciclos de cadência (ver especificação).
20. **Etapa de ligação no copiloto** oferece "Registrar ligação" em vez de "Usar script", e a ligação registrada marca o dia da cadência.
21. **Só o gestor edita cadências.** A SDR vê tudo em leitura.

## Fase 3: prospecção
22. **O que entra na fila do dia.** Lead sem primeiro contato (abertura, tentativa 1) e lead com follow-up devido e não feito, pela cadência dele. Também ficam as linhas que a fila já fez hoje, para o contador "Feito hoje: X de Y" e para marcar Respondeu ou Sem resposta depois do envio. Não contatar e etapas encerradas ficam fora.
23. **Tentativa N de M.** M = 1 (primeiro contato) + etapas da cadência. A Cadência padrão dá "de 5".
24. **Respondeu e Sem resposta vêm depois da ação.** Só aparecem na linha já feita. "Respondeu" registra uma mensagem do lead marcada como simulação; ela pausa a cadência e leva a conversa para "Responder agora". "Sem resposta" registra o resultado; na última etapa, leva ao Banco.
25. **Registrar envio exige script aprovado e todas as variáveis com dado.** Se faltar, o aviso manda abrir a conversa, onde a SDR preenche. O lote faz o mesmo e diz quantas linhas ficaram de fora.
26. **Canal de hoje** filtra a fila (Todos, Mensagem, Ligação). Na linha de ligação, a ação principal é "Ligação", que abre o registro de ligação e marca o dia da cadência.
27. **Importação.** O telefone é conferido antes contra a base (avisa "já está na base" com o ID), depois é validado (DDI 55, DDD existente, 9º dígito) e, por fim, comparado com as linhas anteriores do arquivo. Leads importados entram como Novo, com o nome da lista, sem nenhum envio. A cadência pode ser escolhida na importação (vai no evento de entrada).
28. **Rodízio** dá cada lead à SDR com menos leads ainda sem primeiro contato.
29. **Quentes.** Dois ou mais sinais: respondeu em até 5 min, BANT com 3 ou mais itens, perguntou valor ou horário, decisor confirmado. Um sinal só não basta, para o filtro não virar "quase todos". Os sinais aparecem no copiloto.
30. **Telefones de exemplo** usam o padrão 90000-0xxx, o mesmo da base, com DDD real só para exercitar a validação. Os nomes são inventados.
31. **Metas do dia e janela de silêncio** ficaram na régua (`regua.json`: `metasDia`, `janelaSilencio`), porque são configuração da operação. As metas mostram quanto falta e o ritmo esperado, sem posição entre SDRs.

## Fase 4: validar no uso
32. **`src/dados/uso-scripts.json` é gerado** por `scripts/gerar-uso-scripts.mjs`, com regras de texto fixas sobre as mensagens de SDR que já existem em `leads.json` (sem alterar o arquivo). 76 mensagens ligadas a 9 scripts. Rodar de novo dá o mesmo arquivo.
33. **Versão pelo dia.** A versão de cada uso é a que estava aprovada na data da mensagem. A abertura tem 35 usos na v1 e 19 na v2. Os 19 não foram ajustados para passar de 20: é o que a base dá, e mostra a regra de amostra mínima na comparação.
34. **Janela fechada.** A resposta em 24 h só conta mensagens com 24 h passadas ou já respondidas; o agendamento em 7 dias, o mesmo com 7 dias. Senão, mensagens de hoje puxariam a taxa para baixo.
35. **Amostra mínima por métrica.** "Amostra pequena" aparece quando a base daquela métrica tem menos de 20, mesmo que o script tenha mais usos.
36. **Aderência** vem pronta no JSON (`seguiu`, `adaptou`, `pulou` e uma observação), no lugar da leitura que a IA fará. Aparece em dourado (IA) em cada mensagem da SDR, e o checklist ganha "Seguiu o roteiro" em Pontos fortes ou Oportunidades, sem nota.
37. **Objeções sem resposta** contam todos os tipos que o texto toca. A base fictícia tem "já tentou agência" e "não confia"; "não confia" foi acrescentado à classificação (é um motivo de perda que já existe), sem entrar na biblioteca obrigatória do pedido.
38. **Relatório no Painel** respeita os filtros de SDR, origem, funil e período do Painel.

## Fase 5: além
39. **Feito:** Playbook (aba de Scripts, com regras, BANT, quem decide, etapas com entrada e saída, o que a SDR faz e scripts aprovados), biblioteca de objeções (as 8 do pedido, com resposta aprovada ou "Criar script"), aviso de linguagem no campo (Fase 1), modo treino (dois roteiros prontos), checklist antes da call (no copiloto, com pendência do gestor a menos de 24 h), horário em que o lead responde (no copiloto), janela de silêncio (régua) e metas do dia (Prospecção).
40. **Playbook é um rascunho para a liderança.** O texto em `src/dados/playbook.json` é fictício e marcado "Rascunho para a liderança revisar". O copiloto mostra a linha "No playbook" da etapa do lead; a edição do gestor aparece na hora.
41. **Pendência antes da call** é uma função nova (`pendenciasAntesDaCall`), somada às pendências do gestor no Funil. `pendenciasGestor` não mudou, porque tem testes com contagem exata.
42. **Treino não grava nada no CRM.** A avaliação usa as mesmas regras da validação de scripts, mais o que cada objeção pede (valores para a call, convite ao decisor, pergunta aberta). O resultado é checklist, sem nota.
43. **Ficou para depois:** Indicações (registro do indicado e status até a venda) e Agenda do dia. O script de pedido de indicação já aparece no copiloto quando o lead está Vendido. Os três itens só de documentação estão na especificação.

## Ambiente
- O sandbox desta sessão bloqueia o Chromium do Playwright (`bootstrap_check_in … Permission denied`). Os scripts de interface e os prints dependem de liberação ou de serem rodados fora do sandbox. Os resultados estão em `docs/testes-*.json` quando rodados.
