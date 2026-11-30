# Automações · acabamento Esmeralda

Autor: Pedro

Extensão do visual existente em `src/automacoes.css`, restrita a `html[data-visual="esmeralda"]`. Usa os tokens Esmeralda já documentados no DESIGN.md; não cria outra paleta ou família tipográfica.

Cobertura: Instagram e Raio-X, Conteúdo e anúncios sugeridos, Indicações, Quentes do Insta, agenda, base parada, blocos de aquisição do Painel e Biblioteca de objeções em Scripts.

Indicadores seguem a faixa contínua do Painel. Tabelas recebem cabeçalho fixo e rolagem interna; mensagens, avisos, listas e formulários compartilham o contraste, contornos e espaçamentos Esmeralda. A Biblioteca mantém largura de leitura e rolagem horizontal para as seis colunas. O menu ampliado se ajusta à altura de notebook e oferece rolagem quando necessária. Movimento reduzido permanece respeitado.

Regras, dados, componentes TSX e textos não foram alterados por este acabamento. A alteração fonte está somente no CSS. Os dois HTMLs offline foram recompilados.

Validação final: TypeScript e Vite passaram; 23 checks funcionais de automações passaram; 56 capturas/checks de overflow em 1440 × 1000 e 1280 × 800, claro e escuro, sem erros de console ou chamadas externas. Capturas em `docs/prints-automacoes-esmeralda/`; relatórios em `testes-automacoes-esmeralda.json` e `testes-visuais-automacoes-esmeralda.json`.

Revisão visual local: quatro folhas de contato cobrindo as 56 capturas e ampliações de Instagram, anúncios, Indicações, Biblioteca, agenda e base parada. Conferidos contraste visual, alinhamento, rolagem e controles. Não é certificação quantitativa de todas as superfícies nem medição de FPS. Nenhum alerta do detector foi suprimido.

O índice Git já continha conflitos de merge em `src/main.tsx` e `DEMO-ABRIR-AQUI.html` ao iniciar. O acabamento não marca conflitos como resolvidos, não conclui o merge e não realiza commit.
