# Revisão independente · duas opções MDR

> Registro histórico. A aba Apresentação foi removida no MDR OS; as capturas e instruções abaixo descrevem a versão anterior.

## 1. Disposition

**ship** — as duas opções estão prontas para apresentação local no escopo desktop acordado. Não encontrei problema material P0, P1 ou P2 introduzido pela restauração da assinatura, pela alternativa Esmeralda ou pelos gráficos adicionais. Não há motivo visual para rebuild ou recapture do conjunto final.

## 2. Escopo e evidências

Revisão em 13/11/2026, independente da implementação e sem alteração da interface. Base: [direção Esmeralda](DIRECAO-ESMERALDA.md), [DESIGN.md](../DESIGN.md), craft floor do Impeccable e os quadros locais da referência [dashboard](referencia-verdelo/01.50-dashboard.png) e [mapa diário](referencia-verdelo/21.00-heatmap.png).

Conferi as **68 capturas finais** relacionadas em [testes-opcoes.json](testes-opcoes.json): 48 telas de seis áreas, em duas opções, dois temas e dois tamanhos; 16 vistas dos gráficos de calls e atividade; quatro extras de Aparência e notebook. A triagem usou oito folhas de contato, seguida de ampliações dos gráficos, marca, Conversas, Scripts, Painel e extras. Os arquivos existem e não se repetem no manifesto. Tamanhos: 1440 × 1000, 1280 × 800 e dois extras em 1280 × 720.

Li a composição do App e Painel, a entrega dos dois HTMLs, `identidade.css`, os componentes e estilos de CallsChart e AtividadeMapa, agregação de atividade, `useEmCena` e movimento reduzido. Evidência automatizada consultada: **230 verificações finais aprovadas**, zero erros de console e zero chamadas externas; [301 testes unitários aprovados](testes-unitarios.json). As [182 verificações de regressão](testes-opcoes-regressao.json) são evidência anterior aos últimos gráficos e ajuste da logo, não uma nova execução desta revisão.

## 3. Achados priorizados

**Nenhum achado material P0/P1/P2 nesta mudança.**

O texto “MDR” fica inteiro e separado do controle de recolhimento, sem nome por extenso nem fundo de selo. Nas vistas ampliadas, os gráficos novos mantêm títulos, valores, controles, legenda e notas dentro dos painéis. As capturas chamadas `calls` e `mapa` mostram integralmente o componente correspondente; os elementos anteriores parcialmente visíveis no topo são resultado da rolagem interna, não corte do componente em avaliação.

O destaque do copiloto Esmeralda apresenta texto legível nos dois temas. Os pares opacos de texto/fundo definidos para ele medem **6,90:1 no escuro** e **6,37:1 no claro**. Na amostragem numérica das células do mapa, o menor contraste verificado foi **4,73:1**, no nível 2 escuro. Essa verificação é localizada; não equivale a uma certificação de todas as superfícies translúcidas.

## 4. Cobertura e direção

| Requisito | Resultado observado |
| --- | --- |
| Identidade solicitada | Somente MDR, linear, Michroma 400 na marca; Urbanist permanece na interface. |
| Verdelo preservado | Janela contínua, fotografia residencial e menta conservados no arquivo principal. |
| Segunda opção distinguível | Esmeralda usa menu separado, verde profundo, contornos mais discretos e faixa contínua de indicadores. A alternativa não substitui a primeira. |
| Seis áreas consistentes | Conversas, Prospecção, Funil, Scripts, Painel e Apresentação mantêm a mesma organização funcional nos dois visuais e temas. |
| Gráficos da referência adaptados ao CRM | Tubos e anel permanecem; mapa diário, barras por status e comparecimento ampliam a leitura operacional, sem inserir objetos financeiros alheios ao produto. |
| Dados verificáveis | Calls e mapa recebem a mesma base filtrada do Painel. A taxa explicita o denominador; ausência de desfecho resulta em N/D; dias sem atividade conservam zero. Os números não dependem da animação. |
| Interação e movimento | Código e verificações registram filtro de decisor, seleção de status, seleção do dia e navegação por setas. Revelações acontecem ao entrar em cena; CSS/hooks respeitam movimento reduzido. |
| Entrega local | Os HTMLs inicializam a opção indicada pelo arquivo. Aparência permite comparar opções mantendo o estado de trabalho; a evidência final registra funcionamento sem rede. |

A primeira vista do Painel privilegia resumo, tubos e origens. Calls, mapa e funil continuam pela rolagem. Essa hierarquia permanece clara em 1440 e 1280 px; não exige comprimir todos os gráficos na primeira tela.

## 5. Limites

Este parecer resulta de capturas finais, leitura de código e resultados automatizados existentes. Não fiz uma sessão própria no navegador, medição de FPS, perfil de GPU, auditoria integral de leitor de tela ou medição de contraste de cada pixel sobre a fotografia. Motion foi revisado quanto a gatilhos, duração, preservação dos números e preferência reduzida, não quanto à fluidez física em diferentes máquinas.

O escopo é a mudança atual e os tamanhos desktop acordados. Mobile, combinações arbitrárias de zoom, outras plataformas e problemas legados sem relação com esta entrega não foram reabertos. O conjunto final permite o verdict **ship** dentro desses limites.
