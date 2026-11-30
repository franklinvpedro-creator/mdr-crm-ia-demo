# Revisão visual independente — Verdelo

> Registro histórico. A aba Apresentação foi removida no MDR OS; as capturas e instruções abaixo descrevem a versão anterior.

Data: 13 de novembro de 2026. Revisão do resultado implementado, por leitura das capturas e do código, sem alteração do produto.

## 1. Disposition

**ship** — a implementação pode ser entregue no escopo desktop demonstrado. Não identifiquei defeito material de fidelidade, composição, legibilidade visual ou acesso às ações que exija correção, reconstrução ou nova captura.

A direção é a referência Verdelo explicitamente escolhida pelo usuário. Fotografia original, Urbanist, menta, janela contínua de vidro e gramática dos gráficos são os critérios determinantes. As seis áreas e o domínio do CRM permanecem preservados; o parecer não exige substituir o produto por um aplicativo financeiro nem simular uma etapa de conceitos que não ocorreu.

## 2. Escopo e evidência conferida

- Contrato [DIRECAO-VERDELO.md](DIRECAO-VERDELO.md), `PRODUCT.md`, análise [referencia-verdelo/README.md](referencia-verdelo/README.md) e `craft-floor.md` da skill Impeccable. As restrições visuais antigas de `PRODUCT.md` não prevalecem sobre o pedido explícito de adotar Verdelo.
- Imagens de referência abertas e inspecionadas: `01.50-dashboard.png`, `18.70-insights-completo.png` e `19.50-categorias.png`.
- **24 capturas finais inspecionadas individualmente** em `docs/prints-verdelo/`: todas as combinações de `1440`/`1280`, `dark`/`light` e `conversas`/`prospeccao`/`kanban`/`scripts`/`painel`/`apresentacao`. A matriz corresponde a 1440 × 1000 e 1280 × 800.
- **6 capturas complementares inspecionadas:** aparência nos dois temas, painel vazio, menu recolhido, painel com movimento habilitado e Prospecção a 1280 × 720. A imagem denominada `painel-animado` foi tratada como quadro estático, não como prova de fluidez.
- Código conferido: `src/vidro.css`, `src/tema.css`, partes relevantes de `src/styles.css` e `src/App.tsx`, `src/efeitos.ts`, `AtividadeChart.tsx`, `OrigemChart.tsx` e `verdelo-charts.css`.
- Relatório [testes-verdelo.json](testes-verdelo.json): **92 de 92 verificações aprovadas**, listas de erros de console e requisições vazias. Conferi o conteúdo do relatório; não repeti sua execução nesta revisão independente.
- Artefato `DEMO-ABRIR-AQUI.html` presente, com 2.887.991 bytes no momento da conferência, Urbanist incorporada e sem `src`/`href` externos HTTP(S) encontrados na verificação estática. A ausência de rede durante uso vem do relatório de execução citado acima.

## 3. Achados materiais com prioridade

**P0/P1/P2: nenhum achado material aberto no escopo conferido.**

A fotografia aparece na moldura externa e sua luz continua atravessando a janela e os painéis. Sidebar e conteúdo formam a mesma superfície; a direção não depende de uma cor plana ou de um fundo abstrato. Menta, raio dos painéis, bordas discretas, hierarquia compacta e fonte reproduzem os elementos centrais da referência.

As seis áreas mantêm títulos, seleção de navegação, controles e aviso de dados fictícios. A redução para 1280 px conserva o uso das áreas de conversa e apresentação, a tabela de prospecção e as ações dos cartões. Os cortes de conteúdo no fim dos viewports correspondem a áreas roláveis; o funil dispõe de comandos de navegação horizontal. A captura de 720 px mantém os controles inferiores da sidebar.

Os gráficos usam trilhas verticais arredondadas, barras com reflexo contido, linha fina e anel com legenda operável. O total de 60 aparece de forma consistente. A legenda das origens tem rolagem interna, e o código representa todas as origens, inclusive as que não cabem simultaneamente no quadro. O estado vazio zera os dados e orienta a ajustar os filtros. O gráfico de atividade também oferece tabela textual de valores.

O código muda a área imediatamente e aplica a entrada de 460 ms depois da mudança. As barras e a linha têm animações configuradas de 950 e 1100 ms; o menu e os números têm efeitos localizados. Há tratamento de `prefers-reduced-motion` nos efeitos JavaScript, no gráfico e no CSS. Foco visível, seleção de texto, caret e scrollbars usam os tokens do tema.

**Nota documental, sem mudança de interface requerida:** no início da revisão, o contrato chamava o produto de Operate, embora as telas preservem MDR, e `PRODUCT.md` ainda descrevia quatro telas e claro inicial. A equipe informou que a documentação está sendo alinhada ao resultado. Isso não é motivo para alterar o produto ou recapturar telas.

## 4. Ações exatas para resolver

Nenhuma correção do produto é exigida por este parecer. Concluir somente a reconciliação documental já em curso: identificar MDR como produto, registrar as seis áreas, a escolha explícita de Verdelo, Urbanist e o comportamento atual dos temas. Manter a matriz e o relatório de verificações junto da entrega para que o escopo aprovado continue verificável.

Não é necessária recaptura por mudança exclusiva de documentação ou de metadados dos JPEGs sem alteração de pixels. Uma alteração posterior de layout, tokens, fotografia, tipografia ou controles deve ser conferida na respectiva tela antes de reutilizar este parecer.

## 5. Limites e risco residual

Este é um parecer visual independente sobre **snapshots finais**, complementado por leitura de código e evidência de testes existente. Não mede FPS, continuidade temporal, percepção de easing, estabilidade durante rolagem, velocidade real dos tooltips nem desempenho em outro equipamento. Os tempos citados são configurações verificadas no código, não medições de fluidez.

Não foi executada uma auditoria quantitativa completa de contraste em todas as combinações de fotografia, intensidade do vidro e estado. Não há falha evidente de leitura nas capturas conferidas. Também não foram cobertos tamanhos móveis, zoom ampliado, leitores de tela, todos os diálogos do CRM ou combinações arbitrárias de conteúdo. O limite de aprovação é a matriz desktop descrita acima.

Nenhum CRM real, banco, arquivo de ambiente ou credencial foi acessado. Nenhum arquivo de implementação foi alterado por esta revisão.
