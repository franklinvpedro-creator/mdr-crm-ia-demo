# Duas opções visuais · MDR

Autor: Pedro · Atualizado em 13/11/2026

Modo da superfície: Operate. Extensão do mundo Verdelo solicitado pelo usuário; a primeira opção foi aprovada. A segunda é uma alternativa local, não uma substituição.

## Direction contract

THESIS: preservar a operação do CRM e sua fotografia; dar à alternativa uma hierarquia mais forte entre navegação, trabalho e evidências.

OWN-WORLD: assinatura original MDR em Michroma 400, linear, verde, sem o nome por extenso, conforme o ajuste final do usuário. Urbanist na interface. Esmeralda usa verde profundo, vidro de contraste estável, menu como peça separada, contornos finos e indicadores numa faixa contínua. A opção original conserva seu acabamento e ganha o seletor de opção. As duas recebem os gráficos adicionais solicitados.

STORY: reconhecer o MDR, percorrer as seis áreas, mover leads e ler evidências sem reaprender os controles. Os mesmos dados alimentam ambos os visuais.

FIRST VIEWPORT: a segunda opção abre o Painel, com marca no canto superior esquerdo, menu isolado, título e filtros acima de uma faixa de quatro indicadores, tubos de atividade e anel de origens lado a lado. A foto continua visível entre as superfícies. A primeira abre Conversas como antes.

FORM: extensão code-led da direção Verdelo já escolhida, com restauração explícita da logo enviada pelo usuário. Sem rodada de conceito; escopo e mundo fixados pelo pedido.

INTERAÇÃO: a pílula acompanha a seleção; a entrada usa revelação curta de vidro, sem loop. Aparência alterna as opções mantendo os dados e permite os dois temas. Novos gráficos: mapa diário de atividade, barras por status das calls e anel de comparecimento. Células, barras, anéis e funil se revelam ao entrar na área visível; movimentos respeitam a preferência reduzida. Cada gráfico mantém seus números legíveis e vem da mesma base fictícia filtrada.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance


## Contrato implementado

- **Marca:** somente MDR em Michroma 400, sem nome por extenso ao lado. Menu aberto: 27 px; até 1320 px de largura: 25 px; recolhido: 13 px. Urbanist é a norma da interface e dos gráficos; exceções técnicas/BANT legadas estão descritas em DESIGN.md.
- **Isolamento:** `src/identidade.css` vem depois de `src/vidro.css`. A marca vale para as duas opções; os overrides de Esmeralda usam `html[data-visual="esmeralda"]`. Verdelo permanece canônico.
- **Arquivos:** `DEMO-ABRIR-AQUI.html` abre Vidro original em Conversas; `DEMO-OPCAO-2-ESMERALDA.html` abre Esmeralda no Painel de growth. O meta `mdr-visual` determina a opção inicial. Não há preferência persistida de visual.
- **Aparência:** alternar Vidro original/Esmeralda mantém a área aberta, filtros e dados comerciais em memória. Tema e intensidade são persistidos separadamente. Padrão Verdelo repõe apenas escuro e 50%, mantendo o visual escolhido.
- **Gráficos:** CallsChart mostra status e comparecimento; AtividadeMapa mostra dias e semanas. Origem, calls, funil e SDR usam `useEmCena`; o mapa possui observador próprio. O limiar é 12% de entrada na área visível; animações são únicas por montagem e respeitam movimento reduzido.
- **Dados:** os mesmos 60 leads fictícios, sem conexão de rede, backend, CRM real ou envio. Uma troca visual mantém o estado; abrir outro arquivo ou recarregar inicia outra demonstração em memória.

## Verificação da extensão

301 testes Vitest passaram em 15 arquivos. O navegador verificou 230 condições nas duas opções, gerou 68 capturas e registrou zero erros de console e zero tentativas de rede. Evidências em [testes-opcoes.json](testes-opcoes.json) e [prints-opcoes](prints-opcoes/). A [revisão visual final independente](REVISAO-OPCOES.md) registrou **ship** para apresentação local desktop, sem achado material P0/P1/P2 introduzido pela extensão. O parecer considerou 68 capturas, código e evidência automatizada; não mediu FPS nem auditou integralmente contraste ou leitor de tela. O parecer da entrega Verdelo anterior continua limitado àquela versão.

Tokens e regras em [DESIGN.md](../DESIGN.md); metadados, motion e exemplos em [.impeccable/design.json](../.impeccable/design.json); resumo de entrega em [ENTREGA-OPCOES.md](ENTREGA-OPCOES.md).
