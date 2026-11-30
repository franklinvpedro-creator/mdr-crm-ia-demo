# Entrega: MDR OS e ajustes da demonstração

Autor: Pedro

> **Atualização de 13/11:** os ajustes da reunião do CRM comercial estão em [REUNIAO-13-11.md](REUNIAO-13-11.md). O MDR OS ganhou 11 perguntas novas, e a disponibilidade do closer passou a ter resposta pela agenda do CRM. Depois entraram a aba **Ligações**, com o discador da SDR (simulado: nada é discado), e a aba **Social Seller**, no formato das telas da SDR. A agenda do closer não mudou.

O branch `mdr-os` acrescenta um chat local que consulta o estado do CRM e aprende temas recorrentes das perguntas. O trabalho parte do merge `4c31e71` e fica em `~/projetos/mdr-crm-ia-demo/.claude/worktrees/mdr-os`. Não houve merge ou push; o visual pendente na main foi preservado.

## O que foi entregue

| Fase | Entrega |
| --- | --- |
| 0 | Reabertura com nome da SDR; templates com “E aí”; reagendamento em dias configurados; bloqueio de call repetida; ponto forte factual no Raio-X |
| 1 | Retirada da aba Apresentação, do player, dos dados e dos testes exclusivos dela; demonstração pelas telas operacionais |
| 2 | Motor do MDR OS, catálogo de intenções, ferramentas tipadas, números das regras atuais, acesso por perfil e casos sem resposta |
| 3 | MDR OS como primeira aba e tela inicial, chat imediato, Ver como, sugestões, ações, fonte, explicação e feedback |
| 4 | Histórico mascarado, temas, estratégias, coaching privado, aprovação, descarte, desfazer, respostas padrão e dicas para SDR |
| 5 | Roteiro de navegador, capturas, documentação e HTMLs únicos de entrega |

A base é fictícia: 62 leads, duas SDRs, um gestor, conversas, scripts, cadências e calls de exemplo. O histórico do MDR OS acrescenta 60 perguntas, sendo 39 na janela inicial de sete dias. Essas contagens não representam o time real.

## Abrir

- [DEMO-ABRIR-AQUI.html](../DEMO-ABRIR-AQUI.html): Vidro original.
- [DEMO-OPCAO-2-ESMERALDA.html](../DEMO-OPCAO-2-ESMERALDA.html): Esmeralda.

Os dois abrem no MDR OS, com um único arquivo e sem internet. Mantêm fontes, ícones, fotografias e dados incorporados. O modo escuro e a intensidade de 50% são os padrões; preferências anteriores do navegador são respeitadas. Claro/escuro e visual são escolhidos em Aparência.

## Comportamento e limites

O MDR OS usa um motor de catálogo e funções locais. A cada pergunta recebe o estado atual; não inventa números nem envia mensagens. Os botões levam à operação. A SDR consulta apenas seus leads; as comparações e o painel Aprendizados ficam com o gestor. Não há perfil de closer.

Aprovar estratégia libera uma dica ou uma resposta padrão. Não move lead, não salva script, não modifica cadência nem edita Playbook. Script novo abre o editor existente e precisa seguir a validação normal. Coaching privado não aparece nas dicas para SDR.

A pergunta é mascarada antes de entrar na memória analítica, que não guarda a resposta completa. O histórico visual permanece separado por usuário durante a sessão. Recarregar ou Reiniciar demo restaura a base. Não há servidor, banco, API externa, telemetria ou autenticação real. O CSP mantém `connect-src 'none'`.

## Verificação

Cada fase tem resultado de `npm test` e `npm run build` registrado em [MDR-OS-PROGRESSO.md](MDR-OS-PROGRESSO.md). O roteiro [testar-mdr-os.mjs](../scripts/testar-mdr-os.mjs) exercita o HTML offline: primeira aba, ausência da antiga Apresentação, números, navegação, pergunta desconhecida, escopo SDR, dica aprovada, desfazer e atualização após uma ação em outra tela.

As capturas conferidas são:

- [Gestor](prints/mdr-os-gestor.png)
- [SDR](prints/mdr-os-sdr.png)
- [Aprendizados](prints/mdr-os-aprendizados.png)
- [Estratégia aprovada](prints/mdr-os-estrategia-aprovada.png)

**Resultado final:** 640 testes unitários em 32 arquivos; build TypeScript + Vite aprovado; 40 verificações do MDR OS e 26 verificações de regressão das automações. Os dois roteiros terminaram com zero erro de console e zero tentativa de rede. Os quatro prints acima e [a captura clara em 1280 px](prints/mdr-os-1280-claro.png) foram inspecionados. A observação do menu lateral em 1280 px fica em “Para o Codex” no progresso. Relatórios anteriores continuam históricos e não entram nessas contagens.

## Decisões e pontos configuráveis

- MDR OS abre por padrão nos dois HTMLs.
- “Semana” da agenda é futura; funil usa coorte pela criação. A resposta explica seu período.
- Disponibilidade de closer virava pedido de melhoria, sem inventar horários em resposta padrão. Em 13/11 a agenda do sistema virou a principal e a pergunta passou a ter resposta.
- Percentual de ajuda usa somente avaliações informadas.
- Dias de call são segunda a sexta. Pedro pode incluir `6` em `diasDeCall` se liberar sábado.
- Janela, repetição e revisão ficam em `mdros-config.json`.
- Retenção de 180 dias é apenas proposta para uma implementação com servidor, sujeita à avaliação de Pedro.

## Integração posterior

O estilo novo está somente em `src/mdr-os.css`, antes de `vidro.css` e `identidade.css`. Os blocos de CSS da apresentação antiga foram mantidos para o responsável pelo visual revisar separadamente. As pendências e classes estão em [MDR-OS.md](MDR-OS.md#para-o-codex-visual-e-css-preservados).

Depois do commit do visual na main, reunir o branch seguindo [Juntar na main depois do visual](MDR-OS.md#juntar-na-main-depois-do-visual). Conflitos dos HTMLs devem ser resolvidos gerando-os novamente depois de reunir as fontes. Não substituir arquivos inteiros para resolver diferenças sem revisão.

A implementação não consultou o CRM real, `referencias-locais/`, banco ou credenciais. Não é uma versão de produção.
