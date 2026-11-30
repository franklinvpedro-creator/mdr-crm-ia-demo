# Reunião de 13/11: progresso por fase

Autor: Pedro

Registro do que cada fase entregou e de como foi conferida. O resumo para a equipe está em [REUNIAO-13-11.md](REUNIAO-13-11.md).

## Fases

| Fase | Itens da reunião | Entrega | Testes unitários | Roteiro da reunião |
| --- | --- | --- | --- | --- |
| 1 | 04 | Régua: parado +24h, 7 dias sem chamar, cadência de 8 toques, expediente, plantão e capacidade em `regua.json` | passou | começou |
| 2 | 04, 15 | Troca automática de SDR, vigência, acúmulo para o gestor, Manter com a SDR, capacidade | passou | passou |
| 3 | 02, 03 | Fila com o mais antigo primeiro, SLA de 5 min com aviso aos 3, plantão 3 + 2 | passou | passou |
| 4 | 05, 06 | Agenda do CRM sem conflito, horários livres, filtros de agendamento, nutrição, presença na sala, resultado das calls, cancelar com motivo | passou | passou |
| 5 | 07 | Sinal em aberto, converteu, desistiu e recuperação | 680 | 29 |
| 6 | 08, 09 | Indicações em três categorias, registrar quem indicou, pedidos de indicação por SDR | 690 | 41 |
| 7 | 10, 11 | Ligações com resultado; Social Seller com roteiro, metas propostas e bônus a definir | 699 | 52 |
| 8 | 01, 12, 13, 14, 15, 16, 17, 19 | Qualificação, origem desconhecida, variantes A/B/C, provas sociais, ficha em abas, selo Instagram, operação por SDR, campanha e publicações | 709 | 68 |
| 9 | 20 | MDR OS com 11 perguntas novas, documentação e entrega | 777 | 72 |
| 10 | 11, 18 | Aba Ligações com o discador da SDR (fila, registro automático, ficha de quem atende, a SDR marca a call, pediu para parar, desfazer sessão) e aba Social Seller no formato das telas da SDR (meta do dia, funil do Direct, parados, passou para a SDR, ritmo) | 792 | 95 |

Ao fim de cada fase: `npm test`, `npm run build`, `testar-reuniao`, `testar-automacoes` e `testar-mdr-os`, sem erro de console e sem tentativa de rede.

## Regressão dos roteiros antigos

Os roteiros antigos rodaram contra a base (0fc9a41) e contra esta entrega, para separar o que mudou pela reunião do que já falhava.

| Roteiro | Base | Agora | Nota |
| --- | --- | --- | --- |
| testar-mdr-os | 40 | 40 | Igual. “Discador” também é entendido como ligações. |
| testar-automacoes | 26 | 26 | O aviso de código novo continua com “Código marta criado”. |
| testar-conversas | parava na 5ª verificação | 28 | Ajustado à fila com o mais antigo primeiro (decisão da reunião) e ao menu com dois contadores. |
| testar-fluxos | 21 | 21 | O BANT agora fica na aba BANT da ficha. A call do Jonas volta a ser marcada à mão; a presença automática passou para a call da Mirela. |
| testar-kanban | 19 | 19 | Igual. |
| testar-usabilidade | 58, 2 falhas | 58, as mesmas 2 falhas | “Conversas abre com menu recolhido” e “limpar restaura base completa” já falhavam antes. |
| testar-scripts | 35 | 35 | Igual. Usa os arquivos de `docs/exemplos/`. |

## Correções feitas no caminho

- O editor de script reabria ao voltar para a aba Scripts depois de um “Criar script”. Agora abre uma vez por pedido.
- Abas dentro de modais (editor de script e ficha) mostravam a pílula por cima do texto da aba ativa. Em modal, a aba ativa agora tem sublinhado, como nas telas.
- A linha de pagamento na conversa dizia “Sinal” para venda integral antiga. Agora diz Sinal, Restante ou Venda.
- Os Aprendizados do MDR OS sugeriam “Mostrar horários livres ao agendar”. A melhoria foi feita na fase 4; a sugestão saiu e as perguntas sobre horários livres passaram a ter resposta.

## Para o Codex

O acabamento visual fica com o Codex. Todo CSS novo está em `src/reuniao.css`, importado depois de `mdr-os.css`, usando os tokens existentes (`--vd-*` com reserva nos tokens base).

| Classe | Onde |
| --- | --- |
| `rn-painel`, `rn-sub`, `rn-nota`, `rn-acoes`, `rn-grade` | Painel, bloco Operação comercial |
| `rn-cap`, `rn-cap-linha`, `rn-barra` | Capacidade das SDRs (Trocas de SDR) |
| `rn-aviso` | Acúmulo, falta de script aprovado |
| `rn-tempo` (`ok`, `atencao`, `estourou`) | SLA de 5 min e plantão |
| `rn-grade-agenda`, `rn-livres` | Agenda do closer e horários livres no agendamento |
| `rn-ind-resumo`, `rn-ind-card` (`on`) | Cartões das categorias em Indicações e da Social Seller |
| `rn-roteiro`, `rn-roteiro-n`, `rn-check`, `rn-social` | Social Seller |
| `cv-inc`, `cv-ig` | Respostas que não batem e selo Instagram em Conversas |
| `rn-ficha-abas` e `[role="dialog"] .tabbar` | Abas da ficha e abas em modal |
| `rn-lg-*` (`controles`, `contagem`, `chamando`, `toque`, `ficha`, `grade`, `bloco`, `largo`, `bant`, `roteiro`, `resultado`, `pos`, `fila`, `fora`, `prova`) | Aba Ligações (discador e ficha de quem atende) |
| `rn-ss-*` (`funil`, `coluna`, `quem`, `crm`, `vazio`) | Aba Social Seller (funil do Direct) |
| `html[data-visual] .shell .sidebar nav.nav` | Menu com 11 itens: linhas de 42 px (38 px em telas até 900 px de altura) e rodapé compacto no vidro original |

Pontos para revisar:

- O Painel ficou longo. Vale agrupar Operação comercial em seções recolhíveis ou abas.
- Na ficha em abas aparece uma linha dupla logo abaixo das abas (borda da aba e da seção).
- O cartão ativo das categorias em Indicações tem destaque discreto.
- A tabela de ligações tem nove colunas; em 1280 px pode pedir rolagem horizontal.
- O anel do discador (`rn-lg-toque`) pulsa enquanto chama; com movimento reduzido fica parado.
- O funil do Direct tem cinco colunas e rola na horizontal abaixo de 1100 px.
- Com 11 itens, o menu cabe sem rolar a partir de 800 px de altura; abaixo disso, rola.

## Arquivos novos

- Regras: `trocas.ts`, `plantao.ts`, `agenda-crm.ts`, `calls.ts`, `sinal.ts`, `ligacoes.ts`, `social-seller.ts`, `qualificacao.ts`, `aquisicao.ts`, `provas.ts`, `discador.ts`.
- Telas: `TrocasSdr.tsx`, `Plantao.tsx`, `AgendaCloser.tsx`, `PainelReuniao.tsx`, `SocialSeller.tsx`, `ProvasSociais.tsx`, `Ligacoes.tsx`, `TelaSocialSeller.tsx`.
- Dados: `closers.json`, `presenca-calls.json`, `sinais-demo.json`, `indicadores.json`, `indicacoes-demo.json`, `ligacoes-demo.json`, `social-seller.json`, `provas.json`, `discador-demo.json`.
- Testes: `src/test/reuniao.test.ts`, `src/test/discador.test.ts` e `scripts/testar-reuniao.mjs`.
