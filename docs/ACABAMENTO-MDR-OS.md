# Acabamento do MDR OS

Autor: Pedro

- Perfil lateral corrigido: em 1280 × 800, antes terminava em 870 px, fora do painel que termina em 784 px. Agora termina em 773 px, inteiro dentro da lateral.
- A marca e o bloco inferior mantêm seu espaço. A navegação pode encolher e rolar quando faltar altura; o foco de teclado continua visível dentro do botão.
- O Esmeralda usa espaçamento compacto em alturas de até 900 px. Nenhuma cor, fonte ou texto foi trocado.
- Removidas 171 linhas dos três blocos sem uso em `conversas.css`: roteiros, digitação e player da antiga Apresentação. Busca em todo `src` confirmou ausência dos seletores e da animação exclusiva.
- Nenhum TypeScript, TSX, dado, regra ou texto da interface foi modificado. O JavaScript dos dois HTMLs gerados é idêntico ao da entrega anterior; apenas o estilo mudou.

## Validação

Build aprovado. Foram aprovadas 74 verificações em Chromium offline: os visuais Esmeralda e Verdelo, claro e escuro, em 1280 × 800, 1280 × 720 e 1440 × 1000, com menu aberto e recolhido. Conferidos perfil dentro do painel, ausência de sobreposição, última aba acessível por teclado e alinhamento do indicador ativo. Zero erros no console e zero requisições de rede.

Relatório em `docs/testes-acabamento-mdr-os.json`. Capturas em `docs/prints/acabamento-mdr-os/`.

## Isolamento

Alteração preparada no branch `mdr-os-acabamento`, a partir de `c2e3eb4`, na pasta `mdr-os-acabamento` (worktree local). Nenhum arquivo de `.claude/worktrees` foi alterado.

A main estava com uma integração em andamento e conflitos nos HTMLs gerados. Esse trabalho foi preservado. Este acabamento ainda precisa ser incorporado à versão reunida; os HTMLs devem ser regenerados a partir das fontes finais. Sem push.
