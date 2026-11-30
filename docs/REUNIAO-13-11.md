# Reunião de 13/11: ajustes no CRM comercial

Autor: Pedro

A reunião “Revisão do CRM comercial” levantou 20 itens. Este documento mostra o que entrou na demonstração, onde ver cada item, as decisões tomadas, as propostas que ainda precisam de validação e o que depende da versão real. Tudo continua fictício e offline: base de 62 leads, relógio fixo em 12/11 às 18:30 e nenhuma mensagem enviada.

Abra [DEMO-OPCAO-2-ESMERALDA.html](../DEMO-OPCAO-2-ESMERALDA.html) com dois cliques. Para apresentar à liderança, use o [roteiro de cinco minutos da reunião](../ROTEIRO-DE-APRESENTACAO.md#reunião-de-1311-em-cinco-minutos).

## Status dos 20 itens

| # | Item | Status | Onde ver na demo |
| --- | --- | --- | --- |
| 01 | Qualificação | Feito | Formulário com principal dificuldade e situação de atendimento (Editar ficha da Bárbara, aba Formulário). A agenda exige a resposta sobre quem decide. A conversa mostra “Respostas que não batem” (Breno: prazo do formulário contra a conversa). |
| 02 | Fila e SLA | Feito | Prospecção: cronômetro do SLA de 5 min no lead novo, aviso aos 3 min. Conversas: quem espera há mais tempo vem primeiro. |
| 03 | Distribuição | Feito | Prospecção, bloco Plantão: depois das 17h, regra 3 + 2. Caetano passou por todas e pela Nina e agora está com a Lia. |
| 04 | Follow-up | Feito | Conversas: filtros Parados +24h e 7 dias sem chamar. Prospecção, Trocas de SDR: troca automática, acúmulo para o gestor e Manter com a SDR. |
| 05 | Funil | Feito | Conversas: filtros Aguardando agendamento e Agendados, com quem pediu para remarcar. Agenda das calls: nutrição até a call. |
| 06 | Calls | Feito | Painel, Operação comercial: calls por SDR e geral. A presença na sala marca realizada ou no-show sozinha (Mirela); a call do Jonas fica para marcar. Cancelar exige motivo. |
| 07 | Sinal | Feito | Painel, Sinal: em aberto, converteu, desistiu com motivo e recuperação. Quem desistiu vira tarefa na fila da SDR. |
| 08 | Indicações | Feito | Indicações: abas Embaixadores, Mentorados e Tools, ranking, lista com etapa, conversão e “Registrar quem indicou”. Cliente da base que indica (Amélia) entra em Mentorados. |
| 09 | SDR indicações | Feito | Painel, Indicação por SDR: pedidos, respostas, indicações obtidas e vendas. Conversas, Mais ações: Registrar pedido de indicação. |
| 10 | Ligações | Feito na demo | Registrar ligação com resultado: agendou, conversou, sem interesse, não atendeu, caixa postal. Agendou abre a agenda. Painel, Ligações: atendidas e duração média por SDR. |
| 11 | Social Seller | Feito na demo | Aba Social Seller, no formato das telas da SDR: meta do dia, funil do Direct (abordados, responderam, em conversa, com a SDR, call marcada), perfis parados há mais de 24 h, quem passou para a SDR, ritmo da semana, roteiro com aderência e registro. Quem preenche o formulário pelo link da Duda vira lead da SDR com mais folga, e a SDR marca a call. Painel: bloco da Social Seller, bônus a definir. |
| 12 | Origem | Feito | Conversa de lead com origem desconhecida pede a classificação (Olívia Ventolago). Painel, Campanha e conteúdo. |
| 13 | Scripts | Feito | Scripts: selo Variante A/B/C. Variantes aprovadas do mesmo passo se revezam por lead. Painel, Scripts no uso: comparação das variantes. |
| 14 | Provas sociais | Feito na demo | Scripts, aba Provas sociais: por especialidade, com autorização, usos e resposta. A conversa e a nutrição sugerem a prova da especialidade. |
| 15 | Operação | Feito | Painel, Operação por SDR nos últimos 7 dias: recebidos, contatos, 1ª resposta, % em 5 min, perdas e onde mais perdeu. Capacidade em Trocas de SDR. Filtro de SDR do Painel. |
| 16 | Ficha do lead | Feito | Editar ficha em sete abas: Dados, BANT, Dor e desejo, Decisores, Objeções, Indicação e próximo passo, Formulário. |
| 17 | Instagram | Feito | Conversas: selo Instagram na lista para quem interagiu nos últimos 7 dias. |
| 18 | Discador | Feito na demo | Aba Ligações: o discador da SDR liga em sequência (cadência de hoje, depois a base antiga com permissão), registra sozinho quem não atendeu ou caiu na caixa postal e abre a ficha de quem atende: o que já contou, o que falta do BANT, objeções e quem decide, prova, roteiro aprovado e horários livres. A SDR marca a call na agenda do CRM. “Pediu para não ligar mais” leva a Não contatar. Discagem de verdade é da versão real. |
| 19 | Aquisição | Feito | Painel: Campanha e conteúdo (UTM, anúncio, código do link) e Publicações com melhor resultado. |
| 20 | Validação | Este documento | Consolidar com o time comercial, apresentar à liderança e só então alinhar a implementação com tecnologia. |

O MDR OS também responde os itens novos: trocas, plantão, horários livres do closer, sinal, indicações por categoria, pedidos de indicação, ligações, Social Seller, provas sociais, capacidade e respostas que não batem. A pergunta “Tem horário livre do closer amanhã?”, que antes era uma lacuna nos Aprendizados, agora tem resposta pela agenda do CRM.

A agenda do closer não mudou nesta entrega: `AgendaCloser.tsx`, `closers.json` e as regras da agenda continuam como estavam. O discador e a Social Seller só usam a agenda do CRM para a SDR marcar a call.

## Decisões de 13/11

| Tema | Decisão |
| --- | --- |
| Troca de SDR | Depois de 8 follow-ups sem resposta ou 7 dias sem a SDR chamar. Confirmado de novo depois do relatório do Plaud, que registrava a dúvida com 7. |
| Fora do horário | Depois das 17h, com a regra 3 + 2: assumir em 3 minutos e chamar nos 2 seguintes. |
| Indicações | A aba de Indicações fica. Entram também as indicações do Tools (o “Toulouse” do relatório do Plaud é o Tools). |
| Agenda | A agenda principal é a do próprio sistema. |

## Para o Pedro validar

Propostas usadas na demo para fechar as regras. Cada uma está num arquivo de configuração ou numa função isolada.

- **Vigência da troca automática:** 11/11 às 18:30. O que venceu antes vira acúmulo (26 leads na base) e o gestor redistribui em lote.
- **Troca uma vez só:** na segunda vez por follow-ups, o lead vai para o Banco; na segunda por 7 dias sem chamar, o gestor decide.
- **Destino da troca:** a outra SDR com mais folga. Capacidade de 60 leads ativos por SDR (`regua.json`).
- **Troca por follow-ups:** acontece no dia seguinte ao 8º, para a SDR ter o dia.
- **Plantão:** oferecido a todas por 3 minutos; sem ninguém, vai para a próxima com mais folga; todas tentaram, fila da manhã. Sábado incluso. Silêncio das 21h às 8h e no domingo.
- **Agenda do closer:** janelas das 9h às 12h e das 14h às 18h, calls de 60 minutos, segunda a sexta (`closers.json`).
- **Pagamento antigo sem tipo:** até R$ 10 mil conta como sinal; acima, venda integral.
- **Tools:** categoria de quem indica, com código `tools_<nome>`. Nome confirmado.
- **Social Seller:** metas de 30 abordagens por dia, 25% de resposta e 3 leads por semana; roteiro de quatro passos (aquecer, comentar, Direct com script aprovado, convite com `ref=ss_<código>`). Tudo proposta. Bônus a definir com a liderança. Ainda não há script aprovado para o Direct: o botão “Criar script do Direct” abre o editor vazio para o gestor escrever.
- **Ligação:** cinco resultados (agendou, conversou, sem interesse, não atendeu, caixa postal). Ligação antiga sem resultado vale pela atendida.
- **Decisor na agenda:** resposta obrigatória entre “confirmou presença”, “decide sozinho” e “ainda não confirmou”.
- **Variantes A/B/C:** cada lead recebe sempre a mesma variante. Só as aprovadas entram no revezamento.
- **Provas sociais:** só prova com autorização registrada é sugerida.
- **Respostas que não batem:** regras fechadas (especialidade, prazo do formulário contra a conversa, situação de atendimento contra a semana, decisor da agenda contra a conversa). As regras apontam; a SDR confirma com o lead.
- **Operação por SDR:** janela de 7 dias; perdas contam a base inteira.
- **Discador:** só os leads da SDR que está discando; uma ligação por lead por dia; nunca para quem pediu para parar nem para quem já tem call marcada; base antiga só com permissão de contato (opt-in); nada na janela de silêncio. Ordem: ligações da cadência de hoje, depois no-show, follow-up parado, perdido com motivo e sem resposta, do contato mais recente para o mais antigo. Quem atende para o discador; “Agendou” espera a SDR marcar a call; os outros resultados seguem a fila. A ligação da cadência conta como o passo do dia. “Desfazer sessão” volta os leads ao que eram antes do discador começar.
- **Social Seller na aba própria:** perfil parado é quem respondeu ou está em conversa há mais de 24 h sem registro novo. “Simular formulário” representa o médico preenchendo o formulário pelo link da Duda (`ref=ss_duda`): nome e especialidade vêm do @ e o lead vai para a SDR com mais folga. Depois das 17h, entra no plantão como qualquer lead.

## O que depende da versão real

| Item | Integração |
| --- | --- |
| Ligações (10, 18) | Discagem e registro de verdade pelo WhatsApp oficial (Cloud API Calling) ou pela telefonia: duração, atendimento, gravação, transcrição e resumo. Pela API oficial, a empresa só liga para quem deu permissão de receber ligação ([Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/calling/business-initiated-calls)), e chamadas seguidas sem resposta podem cancelar essa permissão ([360dialog](https://docs.360dialog.com/docs/waba-messaging/making-and-receiving-calls/outbound-calls/how-to-handle-outbound-calls)). Gravação passa pela CMRD e toca aviso na chamada. |
| Calls (06) | Presença na sala vinda da ferramenta de reunião para marcar realizada ou no-show. |
| Agenda (04, 05) | A agenda do sistema é a principal. Se o closer usa calendário externo, sincronizar só para consulta, sem conflito. |
| Origem e aquisição (12, 19) | Captura automática de UTM no formulário e do referral no Direct. Sem isso, a classificação manual continua. |
| Sinal (07) | Pagamentos do checkout com o tipo (sinal, restante, venda). |
| Instagram e Social Seller (11, 17) | Comentários, Directs e interações da API do Instagram, ligados pelo @. Sem isso, a Social Seller registra cada passo à mão, como na demo. |
| Provas sociais (14) | Arquivos reais com autorização registrada, enviados pelo WhatsApp oficial. |
| Escopo por perfil | Autenticação e permissões no servidor. O seletor “Ver como” é só da demonstração. |

## Verificação

- **792 testes unitários** em 34 arquivos e build aprovado.
- **95 verificações** no roteiro da reunião (`scripts/testar-reuniao.mjs`), com prints em `docs/prints/reuniao-*.png`.
- Regressão: MDR OS 40, automações 26, scripts 35, conversas 28, fluxos 21, kanban 19. Todos sem erro de console e sem tentativa de rede.
- `testar-usabilidade` termina com duas falhas (menu recolhido e limpar busca do Painel). A versão de antes da reunião, rodada no mesmo ambiente, falha nos mesmos dois pontos.

Detalhes por fase e notas para o Codex: [REUNIAO-13-11-PROGRESSO.md](REUNIAO-13-11-PROGRESSO.md).

## Conferência com o relatório do Plaud

O relatório “MDR | Revisão do CRM comercial” (transcrição do Plaud, 13/11) traz 20 tarefas, as regras discutidas, o painel mínimo de indicadores e os pontos a confirmar. Na demo:

- As 20 tarefas estão representadas. A 18 (discador) entrou por último; a 20 (validação) é o caminho daqui: time comercial, liderança e só então tecnologia.
- As regras discutidas estão na régua: 1ª resposta em até 5 min com o mais antigo primeiro, plantão 3 + 2, parados de 24 h, 7 dias sem chamar e a troca de SDR, agenda do CRM sem conflito e desqualificação sugerida pela IA com confirmação da SDR.
- O painel mínimo está no Painel de growth e nos blocos da reunião (atendimento e funil, SDR, calls e vendas, indicações, scripts e Social Seller, aquisição).
- Ficam para a versão real: discagem, gravação e transcrição de verdade, captura automática de UTM, provas enviadas pelo WhatsApp oficial e Directs lidos da API do Instagram.
- Confirmado depois do relatório: a troca de SDR fica em 8 follow-ups sem resposta ou 7 dias sem chamar, e a terceira categoria de indicação é o Tools (transcrita como “Toulouse”).
- A confirmar: responsáveis e prazos de cada tarefa.

## Dados fictícios acrescentados

A base dos testes (`criarBase()`) continua igual. As camadas abaixo entram só na App, ao abrir a demo:

- `presenca-calls.json` (presença na sala), `closers.json` (agenda do closer), `sinais-demo.json` (sinal e desistência).
- `indicadores.json` e `indicacoes-demo.json` (mentorados, Tools, quem indicou e pedidos de indicação).
- `ligacoes-demo.json` e o uso de provas de `provas.json`, inseridos no meio do histórico para não mudar o último contato.
- `social-seller.json` (Duda Marinho, fictícia, e 165 abordagens da semana).
- `discador-demo.json`: quem atende, quem cai na caixa postal e a duração sugerida de cada chamada simulada. Nada é discado.
- Formulário novo em `novos-agora.json` (Bárbara e Caetano) e variantes A e B em `scripts.json`.

Nenhum dado real foi lido ou copiado. `referencias-locais/` não foi aberta.
