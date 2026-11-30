# Direção visual Verdelo — MDR · CRM de conversa

Autor: Pedro · Modo da superfície: Operate (uso operacional)

Este documento é o contrato para a próxima revisão visual do **MDR · CRM de conversa**, demonstração local de CRM. A direção foi escolhida explicitamente pelo usuário: seguir com fidelidade a referência Verdelo, sobretudo **fundo, animações, gráficos e usabilidade**. A implementação parte do código existente e de uma referência já definida; não houve rodada de conceitos nem escolha entre propostas visuais alternativas.

## Escopo preservado

A linguagem visual de Verdelo é aplicada ao produto MDR · CRM de conversa. Permanecem as seis áreas do CRM, na navegação existente:

| Área | Identificador |
|---|---|
| Conversas | `conversas` |
| Prospecção | `prospeccao` |
| Funil de leads | `kanban` |
| Scripts | `scripts` |
| Painel de growth | `painel` |
| Apresentação | `apresentacao` |

Os gráficos apresentam dados fictícios da demonstração. A adaptação visual preserva o conteúdo, as ações e os fluxos comerciais do CRM. Os exemplos bancários de Verdelo servem de referência para composição e comportamento visual, não redefinem o domínio do MDR · CRM de conversa.

## Referência e procedência

A referência pública é a [demonstração Verdelo](https://demo.codeandchill.store/verdelo/). Seu comentário HTML atribui o demo a **Hasib (OVERSHOOT), © 2026**. A atribuição se refere ao demo; o comentário não individualiza a autoria de cada fotografia.

O fundo utilizado na demonstração local vem dos arquivos exatos publicados no diretório `https://demo.codeandchill.store/verdelo/photos/284-verdelo/`. Não foi gerado um fundo substituto. Os pares nítido/desfocado da própria referência foram baixados e incorporados localmente:

| Origem pública | Arquivo local | Papel no MDR · CRM de conversa |
|---|---|---|
| [room.jpg](https://demo.codeandchill.store/verdelo/photos/284-verdelo/room.jpg) | `src/assets/verdelo-room.jpg` | Fotografia da sala no tema escuro |
| [room-blur.jpg](https://demo.codeandchill.store/verdelo/photos/284-verdelo/room-blur.jpg) | `src/assets/verdelo-room-blur.jpg` | Versão desfocada sob o vidro no tema escuro |
| [day.jpg](https://demo.codeandchill.store/verdelo/photos/284-verdelo/day.jpg) | `src/assets/verdelo-day.jpg` | Fotografia no tema claro |
| [day-blur.jpg](https://demo.codeandchill.store/verdelo/photos/284-verdelo/day-blur.jpg) | `src/assets/verdelo-day-blur.jpg` | Versão desfocada sob o vidro no tema claro |

O manifesto [verdelo-proveniencia.json](../src/assets/verdelo-proveniencia.json) registra fontes, arquivos locais, hashes, atribuição e uso. O HTML da referência foi inspecionado na cópia de trabalho `/private/tmp/mdr-verdelo-reference.html`; a folha de estilos correspondente, em `/private/tmp/mdr-verdelo-readable.css`, confirma a família **Urbanist**, os pares de fotografias e os tokens de cor. Esses caminhos temporários documentam a verificação desta sessão; não são dependências do aplicativo.

A análise do vídeo fornecido pelo usuário e seus timestamps permanecem em [referencia-verdelo/README.md](referencia-verdelo/README.md). Os frames são evidência de composição e movimento; os quatro JPEGs públicos acima são os ativos de fundo efetivamente utilizados na implementação.

## Primeiro viewport

A primeira tela deve comunicar a direção escolhida imediatamente, sem depender de rolagem:

- **Foto de sala reconhecível**, usando os ativos originais, com a luz e os volumes do ambiente ainda perceptíveis através do desfoque.
- **Sidebar e área principal integradas em vidro contínuo**, com sobreposição translúcida, bordas discretas e profundidade contida.
- **Urbanist** como família principal, com hierarquia compacta e números legíveis.
- **Menta** como destaque do tema escuro, alinhada ao token original `#6EE0A1`, para seleção, ações e séries de dados.
- Identificação do produto **MDR · CRM de conversa** e acesso imediato às seis áreas preservadas.

O modo escuro já era o padrão do aplicativo antes desta direção. Ele continua sendo a apresentação padrão; o modo claro permanece como alternativa e utiliza o par `day.jpg`/`day-blur.jpg`. A preferência existente do navegador continua sendo respeitada. Não se apresenta a existência desses dois temas como uma nova escolha feita pelo usuário nesta etapa.

## Movimento e interação

A navegação muda de área **imediatamente**. A entrada visual de **460 ms** acompanha o conteúdo depois da mudança; ela não retém o clique, não cria fila de navegação e não impede a interação com a área ativa. A opção do sistema `prefers-reduced-motion: reduce` deve ser respeitada.

Animações devem reforçar ações e dados: entrada do conteúdo, recolhimento da sidebar, atualização de métricas, preenchimento ou traçado dos gráficos e feedback de controles. Os zooms cinematográficos presentes no vídeo não são comportamento da navegação do produto.

Os gráficos usam dados fictícios e devem manter a gramática visual da referência: menta, trilhas e superfícies discretas, linhas finas, preenchimentos contidos e feedback de interação quando aplicável. A legibilidade e o acesso às ações continuam sendo critérios de fidelidade funcional.

## Contrato da revisão visual independente

A revisão começa pelo primeiro viewport, comparando-o com a referência escolhida, e verifica:

1. A fotografia correta e a continuidade do vidro entre sidebar e área principal são perceptíveis antes de qualquer rolagem.
2. Urbanist, menta, densidade, hierarquia e profundidade correspondem à direção Verdelo, mantendo MDR · CRM de conversa como identidade do CRM.
3. As seis áreas continuam presentes, identificáveis e navegáveis; a troca ocorre imediatamente, com entrada de 460 ms e respeito ao movimento reduzido.
4. Os gráficos exibem os dados fictícios da demonstração com legibilidade e comportamento coerentes.
5. Escuro padrão e claro alternativo usam seus respectivos pares de fotografias e preservam a preferência existente.
6. A execução é avaliada contra esta referência explícita. Não é necessário simular uma etapa de conceitos que não ocorreu.

Este contrato registra a direção e os critérios de revisão; não declara que a revisão visual já foi aprovada. Sua criação não altera `PRODUCT.md`, `DESIGN.md`, sidecars de design ou arquivos de implementação.
