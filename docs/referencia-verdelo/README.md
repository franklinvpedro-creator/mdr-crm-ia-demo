# Referência Verdelo — análise integral do vídeo

Fonte fornecida: `verdelo.mp4`. Duração: **24,800 s**. Resolução: **1280 × 720**, **60 fps**. Análise visual realizada sobre o vídeo inteiro por amostragem exata a cada 0,5 s, complementada por 16 frames PNG em instantes específicos. Nenhum dado do CRM ou arquivo de ambiente foi consultado. Nenhum arquivo da interface foi alterado nesta análise.

## Material consultável

- [Galeria completa de 50 quadros, com timestamps](index.html).
- [Sequência 1: 0,0 a 12,0 s](sequencia-01.jpg), lida da esquerda para a direita e de cima para baixo, incremento de 0,5 s.
- [Sequência 2: 12,5 a 24,5 s](sequencia-02.jpg), mesma ordem.
- [Fotografia original visível antes da interface, 0,0 s](00.00-abertura.png).
- [Dashboard estabilizado, 1,5 s](01.50-dashboard.png).
- [Tooltip do gráfico, 8,5 s](08.50-grafico-tooltip.png).
- [Sidebar recolhida, 10,5 s](10.50-sidebar-recolhida.png).
- [Metas, 13,0 s](13.00-metas.png).
- [Modal e overlay, 14,5 s](14.50-modal-meta.png).
- [Meta preenchida e confirmação, 16,0 s](16.00-meta-atualizada.png).
- [Insights, 18,7 s](18.70-insights-completo.png).
- [Categorias e donut, 20,0 s](20.00-categorias-completo.png).
- [Mapa de calor e hover, 21,0 s](21.00-heatmap.png).
- [Sidebar expandida após rolagem, 23,5 s](23.50-sidebar-expandida.png).

## Leitura determinante

A identidade nasce da combinação de **fotografia residencial verde escura + vidro escuro translúcido + menta luminosa + gráficos com profundidade discreta**. O fundo não é uma cor plana, uma malha geométrica, uma névoa abstrata ou um conjunto de blobs decorativos. O primeiro frame mostra uma sala com janelas à esquerda, sofá, mesa baixa, planta ao centro, quadro e poltrona à direita. Depois da entrada do aplicativo, esses volumes permanecem perceptíveis, muito desfocados, através das superfícies.

A janela ocupa praticamente toda a tela, com margem externa pequena e cantos arredondados. O conteúdo tem alta densidade, porém a hierarquia é calma: título de página claro, legendas pequenas, um número principal forte, painéis grandes. O verde mais vivo é reservado para estados ativos, ação primária e dados. Não há cabeçalhos gigantes, cromados brancos, mosaico decorativo ou sombras coloridas volumosas.

## Evidência cronológica

Tempos de início/fim abaixo são aproximações de observação; os arquivos PNG nomeados têm timestamps exatos.

| Intervalo | Evidência observada | Implicação para reprodução |
|---|---|---|
| 0,0–0,6 s | Sala inicialmente nítida; a janela do aplicativo aparece sobre ela, escurecendo e desfocando o que está atrás. Título e dados entram em sequência. | Manter uma imagem fotográfica real sob o shell e permitir que sua iluminação atravesse o vidro. |
| 0,6–1,7 s | Saldo conta até o valor final. Linha de saldo e barras ganham altura/comprimento. Sidebar está expandida. | Animação breve na entrada, vinculada à informação, sem movimento contínuo gratuito. |
| 2,0–4,5 s | Aproximação do vídeo ao painel de cartões; o cartão frontal muda de verde para cinza. Cartões posteriores continuam empilhados. | A troca real de cartão usa deslocamento e perspectiva. O zoom de câmera é editorial e não deve virar zoom global da aplicação. |
| 4,5–6,0 s | Cartão gira e mostra verso com faixa magnética, número mascarado e comandos próximos. | Interação espacial localizada no objeto. |
| 6,0–9,5 s | Vídeo retorna ao painel e aproxima o gráfico; cursor percorre previsão. Tooltip muda valor/data e uma guia vertical acompanha o ponto. | Gráficos devem ter hover real, área sensível suficiente e tooltip próximo ao dado. |
| 9,5–11,5 s | Volta ao plano geral. Sidebar recolhe para ícones; área útil se expande e painéis se acomodam. | O recolhimento altera o grid; não deixa coluna vazia. |
| 11,5–13,5 s | Navegação para Goals. Conteúdo anterior desvanece; cards, números e preenchimentos aparecem progressivamente. | Troca de página com transição curta e reentrada coordenada dos dados. |
| 13,5–15,5 s | Modal central Add to Ada’s laptop; ações de valores rápidos; campo de valor; Cancel e Add money. Overlay escurece a página. | Diálogo compacto, um objetivo, ações claras e mesma linguagem de vidro. |
| 15,5–17,5 s | Modal fecha; coluna de progresso sobe, valor e total mudam, status vira Full. Toast inferior oferece Undo. | Confirmar ação visualmente na área alterada e com feedback reversível. |
| 17,5–19,0 s | Insights/In & out. Quatro resumos no topo, dois gráficos largos. Barras crescem em sequência; linha é traçada. | Dados animados não podem ser apenas decoração estática. |
| 19,0–20,5 s | Tab Spending. Barras por categoria, donut 85%, barras por pessoa e heatmap entram. | Tabs têm sublinhado mint e conteúdo coerente; não exigem cards de navegação extras. |
| 20,5–22,5 s | Rolagem interna revela mapa de calor; hover em célula cria borda clara e tooltip de valor/data. Barra superior e sidebar ficam fixas. | Scroll do conteúdo com contexto de navegação persistente. |
| 22,5–24,8 s | Sidebar expande e conteúdo recalcula largura, preservando a rolagem e o heatmap. | Layout responsivo à navegação sem reset de página. |

## Fundo, vidro e luz

1. **Fotografia base:** `00.00-abertura.png` mostra o fundo antes do shell. É o ponto de partida mais fiel para o protótipo. A imagem contém a marca do criador do vídeo no canto inferior direito; ela foi mantida no arquivo de referência.
2. **Tonalidade:** quase preto com verde-floresta; luz cinza-esverdeada à esquerda e no centro. As áreas claras do fundo aparecem como faixas verticais muito suaves, não como gradientes radiais em cores saturadas.
3. **Shell:** camada escura verde translúcida, aproximadamente 55–75% de opacidade como ponto inicial de implementação, com blur forte. A opacidade real e o blur original não podem ser recuperados de um vídeo composto.
4. **Painéis internos:** mais escuros que o shell, ainda translúcidos. A luz do fundo continua visível. Borda de 1 px branca/esverdeada com pouca opacidade, mais perceptível em cima e à esquerda; sombra interna pequena.
5. **Separadores:** linhas muito finas. Evitar bordas sólidas cinza-claro repetidas em todos os elementos.
6. **Profundidade:** cartões financeiros, colunas de metas e trilhas dos gráficos têm reflexos/gradientes próprios. O resto permanece contido.

Uma reconstrução inicial plausível usa foto `cover`, shell com `backdrop-filter: blur(28px)`, painel com camada verde-preta de 45–65% e borda clara em 10–15%. Esses números são **parâmetros sugeridos**, não medições do código original. Validar por comparação com o PNG de 1,5 s.

## Paleta amostrada

As cores abaixo são pixels já misturados com fotografia, transparência e compressão de vídeo. Não representam tokens originais. As amostras e coordenadas estão em [cores-amostradas.json](cores-amostradas.json), com mediana de uma janela de 5 × 5 pixels no frame de 1,5 s.

| Papel | Cor observada | Uso |
|---|---|---|
| Ação primária mint | `#6EDC9F` | Botão primário, gráficos, progresso |
| Item ativo mint claro | `#7AE3A9` | Seleção de navegação |
| Painel escuro | `#131A12` | Superfície sobre a foto |
| Sidebar escura | `#101A11` | Navegação |
| Cabeçalho de vidro | `#111D0F` | Superfície superior |
| Borda composta | `#2F3526` | Borda discreta, não usar como cor rígida universal |
| Preto externo com verde | `#000B04` | Partes mais escuras da foto |
| Marcador âmbar | `#E2CA87` | Contas/previsão e estado de atraso |

Texto principal é branco com leve verde; texto secundário é cinza-sálvia. Na página de metas e categorias aparecem ciano, sálvia clara, amarelo suave, azul e coral apenas para distinguir séries ou objetivos.

## Geometria medida visualmente em 1280 × 720

Todas as medidas abaixo são aproximadas, extraídas dos frames sem zoom editorial de 1,5 s, 10,5 s e 13,0 s.

| Elemento | Medida aproximada |
|---|---|
| Shell externo | x=15, y=15, largura=1250, altura=690 px |
| Raio externo | 26–30 px |
| Sidebar expandida | 196 px dentro do shell; borda direita em x≈211 |
| Sidebar recolhida | 67 px dentro do shell; borda direita em x≈82 |
| Início do conteúdo expandido | x≈230 px |
| Início do conteúdo recolhido | x≈102 px |
| Padding de conteúdo | 18–20 px |
| Gaps entre painéis | 14–16 px |
| Título de página | 29–32 px; baseline visual por volta de y≈120 |
| Texto de apoio | 11–12 px |
| Título de painel | 12–14 px |
| Valor principal do dashboard | 36–38 px |
| Itens da sidebar | altura≈36 px; gap pequeno; label≈11–12 px |
| Botão padrão | 31–34 px de altura; raio≈10–12 px |
| Botão/ícone circular no topo | 34–36 px |
| Raio de painel | 18–21 px |
| Faixa superior de ações | y≈27–61 px |
| Busca | x≈690, y≈27, largura≈330, altura≈34 px |
| Painéis do dashboard | começam em y≈170; coluna esquerda≈414px, direita≈586px |
| Cards resumo de Goals | y≈152, altura≈104 px; 4 colunas iguais |
| Cards de meta | y≈269, altura≈263 px; 4 colunas iguais |
| Modal | x≈432, y≈235, largura≈416, altura≈250 px; raio≈22 px |

A tipografia é uma sans contemporânea de formas arredondadas. O arquivo de vídeo não permite identificar a família original com segurança. A reprodução deve comparar a forma das letras e a densidade com os PNGs; não atribuir uma fonte específica como fato.

## Construção dos gráficos

### Saldo e previsão — 1,5 s / 8,5 s

- Linha fina mint, aproximadamente 2 px na escala original.
- Área com gradiente verde que desaparece para baixo.
- Traçado histórico em segmentos, com curvas discretas ou quinas; sem ondulação ornamental exagerada.
- Continuação pontilhada para previsão; pontos mint e âmbar representam eventos.
- Linha vertical de Today e rótulo pequeno acima.
- Tooltip quase preto, borda/raio discreto, data pequena e valor branco maior; guia vertical e ponto com halo.
- Legenda pequena na base; cabeçalho contém valor dominante e pequenos resumos temporais.

### Barras mensais — 1,5 s / 18,7 s

- Pares de barras por mês: entrada mint, saída cinza-sálvia.
- Cada barra ocupa uma trilha vertical escura arredondada que percorre a altura disponível; isso cria um visual de colunas de vidro.
- Borda e brilho interno leves na trilha, topo arredondado nas barras.
- Eixos e grid muito sutis; ticks monetários compactos.
- Entradas crescem da base com atraso entre meses. Valores da legenda também contam até o total.

### Metas — 13–16 s

- Cada meta traz uma coluna vertical larga em formato de cápsula, com fundo transparente e preenchimento colorido de baixo para cima.
- Volume é dado por highlight à esquerda, sombra interna à direita e bolha circular com ícone no rodapé.
- Status textual com ponto colorido evita depender apenas da cor.
- Alterar o valor aumenta o nível da coluna, atualiza números e muda o status. Não é um gráfico sem função.

### Categorias / donut / heatmap — 20–24,8 s

- Categorias: barras horizontais finas com trilha escura. Um traço mais fraco comunica comparação com o período anterior.
- Donut: traço mint largo com pontas arredondadas; centro mostra percentual e rótulo. Resto do círculo é verde escuro.
- Barras por pessoa: mesma gramática visual das categorias, em mint uniforme.
- Heatmap: 12 colunas de semanas × 7 linhas de dias. Células amplas, gaps≈3 px, raio≈5 px; escala verde dessaturada → mint.
- Célula sob hover recebe outline claro e tooltip com data e valor. Cabeçalhos de semanas ficam acima e dias à esquerda.

## Movimento e usabilidade

**O que é comprovado no vídeo:** counters; crescimento e traçado de gráficos; transição de tela; troca de tabs; tooltip móvel; virada localizada de cartão; sidebar expandível com reflow; modal com overlay; progresso atualizado depois de salvar; toast com Undo; rolagem interna mantendo topo e sidebar.

**O que é cinematográfico:** aproximações que recortam a sidebar e aumentam o cartão ou o saldo. Reproduzir esses zooms no produto prejudicaria a usabilidade e não corresponderia à navegação do aplicativo.

Tempos iniciais recomendados para reconstrução, a ajustar por comparação visual:

| Movimento | Faixa proposta |
|---|---|
| Hover / botão / tooltip | 120–180 ms |
| Modal e overlay | 180–260 ms |
| Sidebar e reflow | 350–500 ms |
| Transição entre páginas / tabs | 300–500 ms |
| Card em perspectiva | 500–700 ms |
| Counters / preenchimentos / gráficos | 800–1200 ms |
| Atraso entre barras/cards | 25–60 ms |

Os efeitos de navegação parecem combinar opacity, pequeno deslocamento vertical e blur breve. O vídeo não permite determinar curvas de easing ou durações exatas. Usar uma curva suave de desaceleração e reduzir movimento quando solicitado pelo sistema.

Os controles preservam feedback perceptível: item de menu ativo verde, tooltip em ícones da sidebar recolhida, aba com sublinhado, seleção de período em pill verde, confirmação no toast, botão de desfazer e campo com valores rápidos. No CRM, essas mesmas funções devem produzir resultados reais sobre a demonstração, com nomes e conteúdo próprios do CRM.

## Prioridades de fidelidade para o CRM

1. Substituir o fundo geométrico por fotografia residencial com iluminação equivalente, mantendo o shell como vidro verde escuro e a foto perceptível atrás dele.
2. Reproduzir a proporção do shell, largura da sidebar e sua retração real, cabeçalho compacto, gaps e raios dos painéis.
3. Usar mint como única ação primária e reservar cores secundárias para séries/estados.
4. Dar aos gráficos a gramática Verdelo: trilhas arredondadas, gradiente de área discreto, tooltip interativo, labels pequenos e animação de entrada.
5. Ligar o movimento a ações: navegação, filtros, mudança de período, progresso, confirmação. Evitar ornamentação em movimento permanente.
6. Adaptar métricas e interações ao CRM sem copiar objetos bancários sem função. As cápsulas de meta podem representar progresso de metas; as barras mensais podem mostrar atividade comercial; o heatmap pode mostrar cadência/atividade diária.
7. Conferir legibilidade e foco por teclado. A referência é um vídeo desktop; não demonstra comportamento móvel, acessibilidade ou uma tela clara. Esses comportamentos precisam de decisões próprias, sem afirmar que vêm do vídeo.
