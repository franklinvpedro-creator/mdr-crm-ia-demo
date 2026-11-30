# MDR OS · Progresso

Autor: Pedro.

## Base

- Worktree: `.claude/worktrees/mdr-os`; branch `mdr-os`, derivada da `main` no merge `4c31e71`.
- `npm install` concluído usando as dependências do lock existente, sem dependência nova.
- Base: 25 arquivos de teste, 404 testes aprovados; build aprovado, dois HTMLs offline gerados.
- Arquivos pendentes da main preservados. Nenhum acesso a `referencias-locais/` ou ao banco.
- Sem push e sem merge.

## Fase 0

- Reabertura e quatro templates com o tom pedido, usando o nome da SDR.
- Reagendar respeita `diasDeCall`; sexta vai para segunda.
- Transcrição repetida não soma, inclusive calls de exemplo.
- Raio-X sem pontos fortes usa evidência do perfil: Helena tem 820 seguidores.
- Validação: 410 testes em 25 arquivos e build aprovados; 26 verificações de interface, sem erro no console nem requisição de rede.

## Fase 1

- Removidos menu, atalho, render, player e código exclusivo da Apresentação.
- Preservados os cenários e testes do motor; removidos somente os dois testes da legenda.
- Roteiros de interface e documentação corrente atualizados. Relatórios antigos mantidos com aviso de versão histórica.
- Validação: 408 testes em 25 arquivos e build aprovados.

## Fase 2

- Catálogo com 24 intenções (inclui aprendizados), 120 exemplos e classificação sem acento.
- Ferramentas tipadas reutilizam as regras atuais, aplicam escopo e nunca executam ações.
- Calls importadas sobem para o App; voltar à biblioteca preserva a sessão.
- Respostas limitadas a cinco itens e dois botões, com fonte, filtro e regra.
- Revisão independente corrigiu período operacional, máscara nos botões, taxa de no-show e identificador inexistente.
- Validação: 591 testes em 28 arquivos e build aprovados.

## Fase 3

- MDR OS é a primeira aba e a tela inicial nos dois HTMLs.
- Seletor Caio/Lia/Nina, histórico separado por pessoa no App, sugestões, detalhes da conta e botões de navegação.
- Enter envia; Shift+Enter quebra linha; feedback e aviso de uso das perguntas para SDR.
- CSS novo somente em `src/mdr-os.css`, com tokens existentes.
- Validação: 597 testes em 29 arquivos e build aprovados. Smoke offline validou navegação, preservação do histórico, isolamento do perfil e dois temas, sem erro no console ou rede.

## Fase 4

- 60 perguntas fictícias são classificadas ao carregar; 39 pertencem à janela inicial de sete dias.
- Agrupamento por tema, contagens por pessoa e feedback; estratégias R1–R4 com evidência, métrica e revisão.
- Aprovar libera dica; resposta padrão exige texto do gestor. Descartar exige motivo. Desfazer reverte só a decisão e preserva perguntas posteriores.
- Coaching e comparação permanecem exclusivos do gestor. Scripts seguem o editor e aprovação existentes; script já aprovado vira atalho.
- Resposta padrão recusa promessa, urgência falsa e preço; textos pessoais são mascarados.
- Validação: 640 testes em 32 arquivos e build aprovados; smoke offline de aprovação, desfazer, dica para SDR, escopo e reset aprovado.

## Fase 5

- Roteiro `scripts/testar-mdr-os.mjs` com 40 verificações aprovadas, zero erro no console e zero requisição de rede. Relatório em `docs/testes-mdr-os.json`.
- A interface confirmou o dado ao vivo: registrar o primeiro contato em Conversas reduz em um o total de leads esperando; importar uma call nova atualiza a consulta da biblioteca.
- Verificados escopo de SDR, restrições do gestor, dica aprovada, resposta padrão, descarte com motivo, desfazer preservando pergunta posterior, feedback, reset, teclado, dois HTMLs e tema claro em 1280 px.
- Os quatro prints solicitados e a captura adicional `mdr-os-1280-claro.png` foram gerados em `docs/prints/` e inspecionados.
- Regressão de automações: 26 verificações aprovadas, zero erro no console e zero requisição de rede. Prints regenerados com a navegação final.
- Validação final: 640 testes em 32 arquivos e build aprovados. CSP preservado; nenhum recurso remoto nos HTMLs.
- Manual do MDR OS, README, entrega, especificação e roteiro atualizados para a versão final.
- A main continua no commit `4c31e71`, com os mesmos arquivos visuais pendentes. Nenhum arquivo visual protegido, dependência ou lockfile mudou neste worktree. Sem merge e sem push.

## Decisões

- Dia de call configurável: configuração vazia ou inválida é recusada para impedir busca infinita de horário.
- Horário livre do closer gera apenas Melhoria do CRM, seguindo o caso específico do pedido. Uma resposta manual não comprova disponibilidade; a lacuna de acompanhamento gera Resposta padrão.
- Histórico analítico não contém respostas. O chat visual é memória efêmera separada, filtrada por pessoa, e desaparece ao reiniciar.
- O percentual Ajudou usa somente avaliações informadas; ausência de feedback não conta como Não ajudou.
- A tela inicial passa a ser MDR OS para expor a nova função; a operação existente continua no menu.
- A resposta usa DTOs mínimos: nunca o objeto Lead completo. Textos livres são mascarados antes da exibição.
- As ferramentas recebem as cadências explicitamente; os usos existentes mantêm seus parâmetros padrão.
- Perguntas operacionais sobre espera e parados mostram a posição atual; “hoje” não limita por criação do lead.
- Período de funil usa a coorte por criação do lead, como o Painel; agenda da semana significa próximos sete dias. A resposta explica esse recorte.
- A demonstração mantém o relógio fixo em 12/11, 18:30, conforme a régua existente.

## Para Pedro

- Liberar sábado significa acrescentar `6` em `diasDeCall`; padrão segunda a sexta.
- Para uma integração real, definir o tempo de guarda das perguntas (proposta de 180 dias), o responsável pelas revisões e a conexão pelo servidor. Nada disso bloqueia a demonstração offline.
- Juntar o branch `mdr-os` somente depois do commit visual das automações na main. O passo a passo está em `docs/MDR-OS.md`.

## Para o Codex

- Os estilos pendentes na main não serão incluídos neste worktree; a integração deve ocorrer depois do commit visual.
- Em 1280 px, a barra lateral legada pode cortar parte do perfil inferior; o CSS protegido foi mantido. Conferir esse trecho junto com a integração visual da main.

CSS morto preservado para o Codex: `src/conversas.css`, blocos “Roteiros da apresentação” (`.cv-rot*`, linha 669), “Player da apresentação” (`.cv-player*`, `.cv-step`, `.cv-caption`, `.cv-progress`, linha 1597) e digitação do player (`.cv-typing*`, linha 1322). Os arquivos visuais protegidos não foram editados.
