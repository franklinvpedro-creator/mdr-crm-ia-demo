# MDR · CRM com IA de conversa e MDR OS

Autor: Pedro

Demonstração local do Médicos de Resultado, com 62 leads fictícios, duas SDRs, um gestor e uma Social Seller inventados. O **MDR OS** consulta os dados da sessão em português e transforma perguntas recorrentes em sugestões para o gestor. O chat usa um catálogo e regras locais; as análises das conversas são pré-escritas. Não há modelo conectado, API, banco ou envio de mensagem.

## Abrir com dois cliques

| Arquivo | Visual | Tela inicial |
| --- | --- | --- |
| [DEMO-ABRIR-AQUI.html](DEMO-ABRIR-AQUI.html) | Vidro original, Verdelo | MDR OS |
| [DEMO-OPCAO-2-ESMERALDA.html](DEMO-OPCAO-2-ESMERALDA.html) | Esmeralda | MDR OS |

Cada HTML contém a aplicação, os dados fictícios, fontes, ícones e fotografias. Abra em um navegador moderno, mesmo sem internet. Não digite nem importe dados reais.

A assinatura mostra somente **MDR**. O tema inicial é vidro escuro, com intensidade de 50%; preferências anteriores do navegador são respeitadas. **Aparência** alterna visual, claro/escuro e intensidade. Somente tema e intensidade persistem localmente. As alterações comerciais, perguntas, feedback e aprovações ficam em memória e são restauradas ao recarregar ou usar **Reiniciar demo**.

## MDR OS

É a primeira aba do menu. Em **Ver como**, selecione Caio, Lia ou Nina. Pergunte “Como está o funil?”, “Quem eu chamo agora?” ou “Como respondo ‘tá caro’?”. `Enter` envia; `Shift+Enter` quebra linha. A resposta é imediata e inclui a regra, os filtros, o período e a fonte pelo relógio fixo.

- Números vêm das mesmas regras da operação, aplicadas ao estado atual. Uma ação em outra aba muda a próxima resposta.
- A SDR consulta somente seus leads. Visões individuais de outra SDR e aprendizados ficam com o gestor; não há ranking de SDRs.
- Telefone e e-mail não aparecem nas respostas. O botão abre a conversa para a pessoa trabalhar no lead.
- Pergunta desconhecida recebe uma resposta honesta e perguntas que o chat sabe atender.
- O gestor vê temas recorrentes, lacunas, estratégias e feedback. Uma orientação só vira dica após **Aprovar**. **Descartar** exige motivo e **Desfazer** restaura as decisões anteriores sem apagar perguntas ou avaliações posteriores.
- Nada é enviado ou movido pelo chat. Criar script abre o editor existente, sem salvar ou aprovar automaticamente.

A memória inicial tem 60 perguntas fictícias, 39 na janela inicial de sete dias. Perguntas salvas são mascaradas; a memória analítica não guarda a resposta inteira com dados de leads. O histórico visual da sessão fica separado por pessoa.

Catálogo completo, contratos, limites dos números e proposta de integração futura: [docs/MDR-OS.md](docs/MDR-OS.md). Resultados por fase e decisões: [docs/MDR-OS-PROGRESSO.md](docs/MDR-OS-PROGRESSO.md).

## Reunião de 13/11

Os 20 itens da revisão do CRM comercial entraram na demonstração, inclusive o discador (aba Ligações) e a aba própria da Social Seller, com as decisões do dia: troca de SDR depois de 8 follow-ups sem resposta ou 7 dias sem chamar, plantão depois das 17h com a regra 3 + 2, Indicações com Embaixadores, Mentorados e Tools, e a agenda do sistema como principal. Status de cada item, onde ver, propostas para validar e integrações da versão real: [docs/REUNIAO-13-11.md](docs/REUNIAO-13-11.md). Roteiro de cinco minutos para a liderança: [ROTEIRO-DE-APRESENTACAO.md](ROTEIRO-DE-APRESENTACAO.md#reunião-de-1311-em-cinco-minutos), com o discador em dois minutos.

## Telas da operação

| Área | O que demonstra |
| --- | --- |
| MDR OS | Consulta ao estado atual, atalhos, feedback e aprendizado com aprovação |
| Conversas | Fila com o mais antigo primeiro, filtros de 24 h, 7 dias e agendamento, selo Instagram, respostas que não batem, prova social e ações SDR |
| Prospecção | Fila do dia, SLA de 5 min, plantão 3 + 2, trocas de SDR e capacidade, agenda das calls e do closer, base parada |
| Ligações | Discador da SDR: liga em sequência (cadência de hoje e base antiga com permissão), registra sozinho quem não atendeu e abre a ficha de quem atende para a SDR continuar a venda e marcar a call. Simulação: nada é discado |
| Funil de leads | Kanban com arraste ou Mover, histórico, fila e pendências |
| Instagram | Comentário com palavra-chave, DM simulada, formulário e Raio-X do perfil |
| Social Seller | O dia da Social Seller no formato da SDR: meta do dia, funil do Direct, perfis parados, quem passou para a SDR, ritmo da semana, roteiro e registro de abordagens |
| Conteúdo | Desempenho fictício de reels e rascunhos de anúncios com aprovação |
| Indicações | Embaixadores, Mentorados e Tools: códigos, ranking, indicados e quem indicou |
| Scripts | Biblioteca com variantes A/B/C, editor, Cadências, Playbook, Biblioteca de objeções e Provas sociais |
| Painel de growth | Funil, operação comercial (calls, sinal, indicação, ligações, Social Seller, operação por SDR), campanha e publicações |

A antiga aba Apresentação foi retirada. O [roteiro de cinco minutos](ROTEIRO-DE-APRESENTACAO.md) usa as telas reais da demonstração.

Na **Conversa**, uma sugestão só preenche o campo; a SDR registra a ação. `S` abre scripts aprovados e `Ctrl+K` ou `⌘K` abre a paleta, incluindo “Ir para › MDR OS”. `J` e `K` navegam entre leads; `?` mostra atalhos. Evidências apontam para trechos da conversa. Edição manual tem precedência sobre a análise.

Na **Biblioteca de objeções**, importar novamente a mesma transcrição normalizada não soma outra call. As calls importadas ficam no estado da sessão e podem ser consultadas pelo MDR OS. Nos **Scripts**, rascunho, validação e aprovação continuam separados; promessa e urgência falsa são bloqueadas.

O reagendamento usa os dias configurados em `src/dados/regua.json`: segunda a sexta por padrão. A reabertura da base parada inclui o primeiro nome da SDR. O Raio-X usa um fato verdadeiro do perfil como ponto forte quando nenhuma outra regra se aplica.

## Executar com npm

Requer Node compatível com o projeto e npm. A instalação usa as dependências existentes; o aplicativo não se conecta à rede.

```sh
cd ~/projetos/mdr-crm-ia-demo
npm install
npm test
npm run build
npm run dev
```

`npm run dev` compila e serve o build com Vite Preview, sem atualização automática. Depois de editar, interrompa e rode novamente. `npm run build` gera `dist/index.html` e os dois HTMLs de entrega. O meta `mdr-visual=esmeralda` escolhe o visual da segunda opção; os dois arquivos abrem no MDR OS.

O CSP mantém `connect-src 'none'`. O exemplo de integração existente em `ia/` fica desligado e não entra no bundle.

## Onde está cada parte

| Caminho | Responsabilidade |
| --- | --- |
| `src/App.tsx` | Estado vivo, navegação, ações, reset, desfazer e memória MDR OS |
| `src/regras/mdros/` | Intérprete, ferramentas, redação, privacidade, contratos e aprendizado |
| `src/dados/mdros-intencoes.json` | Catálogo editável com exemplos e permissões |
| `src/dados/mdros-historico.json` e `mdros.ts` | Histórico fictício, reclassificado ao carregar |
| `src/dados/mdros-config.json` | Janela, repetição, feedback e intervalo de revisão |
| `src/components/MdrOS.tsx` e `MdrOSAprendizados.tsx` | Chat, seletor, feedback, dicas e painel do gestor |
| `src/mdr-os.css` | Estilos novos, usando tokens e componentes existentes |
| `src/reuniao.css` | Estilos da reunião de 13/11, para o acabamento do Codex |
| `src/regras/trocas.ts`, `plantao.ts`, `agenda-crm.ts`, `calls.ts`, `sinal.ts` | Troca de SDR, plantão 3 + 2, agenda do closer, resultado das calls e sinal |
| `src/regras/indicacao.ts`, `ligacoes.ts`, `social-seller.ts`, `provas.ts`, `qualificacao.ts`, `aquisicao.ts` | Indicações, ligações, Social Seller, provas sociais, respostas que não batem, campanha e operação |
| `src/regras/discador.ts`, `src/components/Ligacoes.tsx`, `src/dados/discador-demo.json` | Discador: fila, regras, sessão, ficha de quem atende e desfechos simulados |
| `src/components/TelaSocialSeller.tsx` | Aba Social Seller: funil do Direct e passagem para a SDR |
| `scripts/testar-reuniao.mjs` | Roteiro de navegador dos itens da reunião |
| `src/regras/motor.ts` e `movimentacao.ts` | Eventos, movimentos e travas comerciais |
| `src/regras/metricas.ts`, `prospeccao.ts`, `inbox.ts` | Métricas, fila e regras da conversa |
| `src/regras/scripts.ts`, `cadencias.ts`, `uso.ts`, `playbook.ts` | Conteúdo aprovado, cadência, uso e treino |
| `src/dados/calls.ts` | Calls fictícias iniciais da biblioteca |
| `src/dados/regua.json` | Relógio, dias de call, metas e limites operacionais |
| `src/test/` | Testes das regras e componentes |
| `scripts/testar-mdr-os.mjs` | Roteiro de navegador offline do MDR OS |
| `ia/` | Análise de conversa: prompt, schema e exemplo de chamada desativado |

## Verificação e documentos

```sh
npm test
npm run build
node scripts/testar-mdr-os.mjs
node scripts/testar-automacoes.mjs
node scripts/testar-reuniao.mjs
```

Os roteiros usam o Playwright instalado no computador de construção. Para repetir em outro computador, defina a variável `PLAYWRIGHT_MODULE` com o caminho do Playwright (ou instale o pacote `playwright`) e disponibilize o Chromium. O roteiro MDR OS verifica navegação, escopo, aprovação/desfazer, lacuna, números e atualização ao vivo, além de observar erros de console e tentativas de rede.

Validação desta entrega (reunião de 13/11): **792 testes unitários em 34 arquivos**, build aprovado, **95 verificações do roteiro da reunião**, **40 do MDR OS** e **26 de regressão das automações**, todos sem erro de console ou tentativa de rede. Os demais roteiros antigos estão comparados com a base em [docs/REUNIAO-13-11-PROGRESSO.md](docs/REUNIAO-13-11-PROGRESSO.md).

Os resultados por fase ficam em [MDR-OS-PROGRESSO.md](docs/MDR-OS-PROGRESSO.md). As capturas do MDR OS ficam em [docs/prints](docs/prints/). Relatórios antigos de Verdelo e Esmeralda continuam como evidência histórica, sem serem apresentados como testes novos desta entrega.

- [Reunião de 13/11](docs/REUNIAO-13-11.md) e [progresso por fase](docs/REUNIAO-13-11-PROGRESSO.md)
- [Entrega](docs/ENTREGA.md)
- [MDR OS e integração futura](docs/MDR-OS.md)
- [Especificação para os devs](ESPECIFICACAO-PARA-DEVS.md)
- [Roteiro em cinco minutos](ROTEIRO-DE-APRESENTACAO.md)
- [Leitura histórica do CRM](docs/LEITURA-DO-CRM.md)
- [Sistema visual](DESIGN.md) e [direção Esmeralda](docs/DIRECAO-ESMERALDA.md)

## Limites e preservação

Tudo é fictício e offline. Não há login real, acesso ao banco, WhatsApp, telefonia, API de IA, backend, mentorados/CS nem versão mobile. O discador simula as chamadas. O seletor de perfis serve à demonstração; produção precisa de autenticação e escopo aplicados no servidor. Áudios e análises de conversa são simulados. O MDR OS reconhece um catálogo, não substitui uma IA geral.

A fonte histórica lida do CRM foi uma cópia local do código do CRM (`cssystem-master`). A documentação anterior registra que essa cópia não tem `.git`; portanto não se afirma que seu `git status` está limpo. A implementação do MDR OS não releu nem alterou essa pasta, não abriu credenciais e não consultou o banco.

A entrega da reunião de 13/11 parte da main em `0fc9a41` (MDR OS e automações já reunidos) e vai para o branch `reuniao-13-11`. Não houve push. O histórico de como as entregas anteriores foram reunidas está em [docs/MDR-OS.md](docs/MDR-OS.md#juntar-na-main-depois-do-visual).
