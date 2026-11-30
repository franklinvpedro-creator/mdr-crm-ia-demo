# Duas opções visuais · MDR

Autor: Pedro · 13/11/2026

A direção Verdelo aprovada permanece disponível. Esmeralda acrescenta uma segunda composição com verde profundo, navegação separada e indicadores numa faixa contínua. As duas opções exibem somente **MDR** na assinatura em **Michroma 400**; Urbanist continua como norma de interface.

## Abrir e comparar

| Arquivo | Visual inicial | Área inicial |
| --- | --- | --- |
| [DEMO-ABRIR-AQUI.html](../DEMO-ABRIR-AQUI.html) | Verdelo — Vidro original | Conversas |
| [DEMO-OPCAO-2-ESMERALDA.html](../DEMO-OPCAO-2-ESMERALDA.html) | Esmeralda | Painel de growth |

Cada HTML é completo e pode ser aberto sozinho, sem instalar nada ou acessar a rede. A aplicação, os dados fictícios, as fontes, os ícones e as quatro fotografias estão incorporados.

Em **Aparência**, alterne Vidro original e Esmeralda mantendo a área, os filtros e as ações da sessão. A opção visual não é persistida; cada arquivo reabre na opção e área que lhe correspondem. Tema claro/escuro e intensidade do vidro são persistidos no navegador. O padrão inicial é escuro e 50%; **Padrão Verdelo** restaura essas duas preferências sem trocar a opção visual.

## O que mudou

- A marca voltou à assinatura linear em Michroma 400: 27 px com menu aberto, 25 px em notebook até 1320 px de largura, 13 px com menu recolhido. Não acompanha o nome por extenso.
- Esmeralda mantém a fotografia do mundo Verdelo e separa menu e área de trabalho, com painéis de contraste mais estável e uma faixa de indicadores.
- **Da agenda à conversa** combina cinco barras de status, anel de comparecimento e filtros com/sem decisor. Comparecimento é realizadas ÷ (realizadas + no-show); sem desfecho, mostra N/D.
- **Ritmo da operação** organiza a atividade diária em semanas, alterna Leads/Contatos e oferece detalhe por hover, foco, clique e setas.
- O anel de origens, calls, funil e SDR revelam seus dados ao entrar na área visível via `useEmCena`; o mapa usa seu próprio observador. Os gráficos mantêm os valores textuais e respeitam movimento reduzido.

As seis áreas, os fluxos comerciais e a base inicial de **60 leads fictícios** são os mesmos. A troca de aparência preserva os dados em memória. Abrir outro arquivo ou recarregar inicia outra sessão; nenhum dado comercial fica persistido. Nenhuma mensagem é enviada e nenhum CRM real é conectado.

## Evidências e estado da revisão

- **301 testes Vitest**, em 15 arquivos: passaram; resultado em [testes-unitarios.json](testes-unitarios.json).
- **230 verificações de navegador**, com **68 capturas**: passaram; zero erros de console e zero tentativas de rede em [testes-opcoes.json](testes-opcoes.json).
- Capturas das duas opções em [prints-opcoes](prints-opcoes/).
- Build TypeScript + Vite: concluído, com os dois HTMLs de entrega.
- **Revisão visual final: ship**, conforme [REVISAO-OPCOES.md](REVISAO-OPCOES.md), sem achado material P0/P1/P2 introduzido pela extensão. O parecer examinou as 68 capturas, código e resultados automatizados e autoriza a apresentação local no escopo desktop acordado.

As [182 verificações de regressão](testes-opcoes-regressao.json), registradas antes dos últimos gráficos e do ajuste final da logo, são evidência contextual e não são somadas às 230 verificações atuais. A revisão visual não mediu FPS, não realizou sessão própria no navegador e não auditou integralmente leitor de tela ou contraste sobre todas as superfícies. Não houve deploy ou publicação pública. A demonstração é desktop e local; não é uma integração de produção.

## Fontes de verdade

[DESIGN.md](../DESIGN.md) mantém os tokens Verdelo canônicos, os tokens da assinatura e os overrides Esmeralda. [.impeccable/design.json](../.impeccable/design.json) contém metadados, variantes, sombras, motion e exemplos. [DIRECAO-ESMERALDA.md](DIRECAO-ESMERALDA.md) registra o contrato da alternativa. [verdelo-proveniencia.json](../src/assets/verdelo-proveniencia.json) registra a origem dos quatro JPEGs incorporados; a alternativa usa esses mesmos ativos.
