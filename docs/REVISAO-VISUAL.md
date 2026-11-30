## verdict

> Registro histórico. A aba Apresentação foi removida no MDR OS; as capturas e instruções abaixo descrevem a versão anterior.

Autor: Pedro · 12/11/2026 · Rodada de verificação das três correções materiais da revisão independente.

As 16 capturas substituídas foram reabertas nos mesmos caminhos: `docs/prints/{1440,1280}-{light,dark}-{kanban,lead,painel,apresentacao}.png`. Todas são válidas: topo do documento visível, módulo e tema correspondentes, conteúdo renderizado e largura conforme o nome. Não há área preta, vazia ou captura corrompida. As alturas são de página completa; os cortes nas regiões de trabalho continuam correspondendo à rolagem interna deliberada.

| Tela | 1440 px, light e dark | 1280 px, light e dark |
| --- | --- | --- |
| Kanban | 1440 × 1356 | 1280 × 1342 |
| Lead | 1440 × 1424 | 1280 × 1400 |
| Painel | 1440 × 2702 | 1280 × 2633 |
| Apresentação | 1440 × 1191 | 1280 × 1175 |

1. **Resolvido — autoria, origem da etapa e análise pendente na apresentação.** Nas quatro capturas do passo 10/17, a fala está identificada como “Lead respondeu”; o card “Etapa do lead” informa “Origem da etapa: Formulário BANT dentro do critério”; “Conversa aguardando análise” explica por que os fatos ainda não apareceram. Os seis vazios ambíguos foram substituídos por esse estado explícito. A correção resolve a interpretação do evento e a aparente contradição entre qualificação e ficha vazia. Evidências: [1440 claro](prints/1440-light-apresentacao.png), [1440 escuro](prints/1440-dark-apresentacao.png), [1280 claro](prints/1280-light-apresentacao.png) e [1280 escuro](prints/1280-dark-apresentacao.png).
2. **Resolvido — remoção dos quatro eyebrows.** Kanban, lead, painel e apresentação agora começam pelo título principal; subtítulos, breadcrumb e navegação permanecem. O conteúdo sobe 28 px, sem reservar uma faixa vazia para o rótulo removido. Confirmado nas 16 capturas, incluindo [Kanban 1280 claro](prints/1280-light-kanban.png) e [Painel 1440 escuro](prints/1440-dark-painel.png).
3. **Resolvido — corpo das mensagens e fatos em 14 px.** Mensagens, transcrições e fatos mostram a nova escala e as quebras de linha correspondentes; a inspeção restrita dos seletores `.bubble` e `.fact > p` em `src/styles.css` confirma `font-size: 14px`. As três colunas, os controles inferiores e o card da apresentação permanecem contidos nas duas larguras. Evidências: [Lead 1280 claro](prints/1280-light-lead.png), [Lead 1440 escuro](prints/1440-dark-lead.png) e as quatro capturas de apresentação.

Regressões introduzidas pelo lote: nenhuma observada nas capturas fornecidas. A identidade MDR, as duas paletas, o selo fictício e a hierarquia operacional permanecem preservados.

## remaining

**clear — nenhum dos três achados materiais permanece aberto.**

Este `ship` cobre somente as correções pontuadas nesta rodada, não uma nova aprovação integral de toda a superfície.

Limites preservados: revisão por imagens e leitura restrita de código, sem browser, execução do app, nova busca de defeitos ou segundo detector. As imagens não demonstram hover, foco em uso, modais abertos, todas as abas, conteúdo abaixo da rolagem interna, demais passos e roteiros, teclado, leitores de tela ou áudio. A apresentação foi avaliada no passo 10/17. `reducedMotion: reduce` impede julgar movimento e temporização visual. Não foram avaliados mobile, larguras menores que 1280 px ou a equivalência integral entre o HTML entregue e o código-fonte. A informação de 33 verificações de layout e 23 de fluxos repetidas sem rede/erros foi recebida do responsável pela implementação; esses testes não foram reexecutados pelo revisor. Nenhuma pasta do CRM original, credencial, arquivo de ambiente, banco ou rede foi acessado. Somente este relatório foi alterado.

disposition: ship
