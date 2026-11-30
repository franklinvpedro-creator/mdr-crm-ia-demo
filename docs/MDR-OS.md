# MDR OS: a inteligência do CRM

Autor: Pedro

O MDR OS é a primeira aba da demonstração. A pessoa pergunta em português, recebe uma resposta calculada sobre o estado atual e abre a tela que permite conferir ou agir. O subtítulo é: “A inteligência do CRM. Pergunte em português; a resposta vem dos dados de agora.”

A demonstração usa um **catálogo e regras locais**, não um modelo de IA conectado. Reconhece as perguntas previstas e algumas variações, mas não responde qualquer assunto. Não há API, servidor, banco, envio de mensagem ou chamada de rede. O CSP mantém `connect-src 'none'`.

## Quem vê o quê

O seletor **Ver como** usa a `EQUIPE`: Caio Alvor, gestor; Lia Venturi e Nina Valença, SDRs fictícias. Caio é o padrão. O seletor demonstra os papéis, não constitui autenticação de produção.

- A SDR recebe somente leads dela nas ferramentas de operação. Pedir uma visão do gestor resulta em uma explicação e no caminho para os próprios números.
- Ao consultar um lead alheio, a SDR recebe somente quem é a responsável, sem ficha, conversa ou métricas.
- Aprendizados, comparação entre SDRs e coaching individual aparecem apenas ao gestor. Não existe ranking de SDRs.
- Não há perfil de closer nem ação de closer. A agenda informa a call, não libera uma visão operacional de closer.
- Lead com `nao_contatar` fica fora de recomendações de contato e de horário para ligar.
- A resposta não mostra telefone ou e-mail. Para trabalhar no lead, a pessoa abre a conversa pela ação disponível.

Cada perfil tem seu histórico visual da sessão. Trocar de aba preserva a conversa; trocar de pessoa não mostra as respostas anteriores de outra pessoa. A SDR vê o aviso: “Suas perguntas ficam salvas para melhorar scripts e treinos. O gestor vê os temas mais perguntados.”

## Catálogo de perguntas

O arquivo editável é `src/dados/mdros-intencoes.json`. São 35 intenções (24 originais e 11 da reunião de 13/11), com exemplos, palavras, papéis permitidos, ferramenta e destino. Cada intenção contém pelo menos cinco exemplos. “Ambos” significa gestor e SDR; as ferramentas aplicam o escopo antes de contar ou listar.

| Intenção | Exemplo | Quem | Fonte usada |
| --- | --- | --- | --- |
| `funil` | Como está o funil? | Gestor | `painel().funil` e `.quebra` |
| `novos_sem_resposta` | Tem lead esperando há mais de 5 min? | Ambos | `alertasSemResposta()` |
| `esperando_resposta` | Quem está esperando resposta? | Ambos | `passaFiltro(lead, "responder")` |
| `parados` | Quantos leads parados? | Ambos | `parado()` |
| `sdr` | Como a Lia está indo? | Gestor | `painel().sdrs` e `semaforo()` |
| `origem` | Qual canal mais vende? | Gestor | `porOrigem()` |
| `agenda` | Quais calls hoje? | Ambos | `agenda()` e `sugerirReagendar()` |
| `no_show` | Quantos no-show esta semana? | Gestor | Calls com `status=no_show`, pela data da call |
| `perdas` | Por que estamos perdendo? | Gestor | `painel().perdas` |
| `objecoes_calls` | Quais objeções mais aparecem nas calls? | Ambos | `bibliotecaDeObjecoes()` sobre as calls da sessão |
| `como_responder` | Como respondo “tá caro”? | Ambos | `detectarObjecoes()`, `OBJECOES_CALL` e dica aprovada |
| `quentes_insta` | Quem está quente no Insta? | Ambos | `quentesDoInsta()` |
| `base_parada` | Quantos dá pra reabrir? | Gestor | `segmentos()` e opt-in |
| `pendencias` | O que está pendente pra mim? | Gestor | `pendenciasGestor()` |
| `scripts` | Qual script funciona melhor? | Gestor | `desempenho()` e `AMOSTRA_MINIMA` |
| `minha_fila` | Quem eu chamo agora? | Ambos | `filaDoDia()`; gestor escolhe Lia ou Nina |
| `metas` | Quanto falta pra minha meta hoje? | SDR | `metasDoDia()` |
| `followups` | Meus follow-ups de hoje | SDR | `followups()` da cadência atual |
| `lead` | Como está a Bárbara? | Ambos | Etapa, contato, `fatosEfetivos()`, próxima call e sugestão |
| `horario` | Que horas ligo pra Bárbara? | Ambos | `horarioDeResposta()` |
| `valores` | Posso falar o preço? | Ambos | Régua de linguagem: valores na call |
| `link_formulario` | Qual o link do formulário? | Ambos | `LINK_FORMULARIO`, fictício nesta demo |
| `ajuda` | O que você sabe responder? | Ambos | Catálogo filtrado pelo papel |
| `aprendizados` | O que as SDRs mais perguntaram? | Gestor | `resumirAprendizados()` |
| `trocas` | Quais leads trocaram de SDR? | Ambos | `historicoTrocas()` e `trocasDevidas()` |
| `plantao` | Quem está no plantão agora? | Ambos | `plantao()` e `resumoPlantao()` |
| `horarios_livres` | Quais horários livres do closer? | Ambos | `horariosLivres()` da agenda do CRM |
| `sinais` | Quem pagou sinal? | Ambos | `sinais()` e `resumoSinais()` |
| `indicacoes` | Quantas indicações por categoria? | Gestor | `resumoCategorias()` e `rankingPorCategoria()` |
| `pedidos_indicacao` | Quantos pedidos de indicação eu fiz? | Ambos | `indicacaoPorSdr()` |
| `ligacoes` | Quantas ligações a Lia fez? Como foi o discador hoje? | Ambos | `ligacoesPorSdr()`; o botão Discador abre a aba Ligações (para a SDR, no discador dela) |
| `social_seller` | Como está a Social Seller? | Gestor | `resumoSocialSeller()`; o botão abre a aba Social Seller |
| `provas` | Qual prova social usar com pediatra? | Ambos | `provaSugerida()` e `metricasProvas()` |
| `capacidade` | Quem tem mais folga? | Gestor | `capacidades()` |
| `incoerencias` | Quais leads têm respostas que não batem? | Ambos | `incoerencias()` |

Pergunta desconhecida ou com confiança inferior a 0,7 recebe: “Ainda não sei responder isso com os dados do CRM.” São oferecidas perguntas que o perfil pode fazer. Duas intenções empatadas geram dois botões para esclarecer. O nome ambíguo de um lead também pede identificação, sem escolher uma pessoa silenciosamente.

## Como os dados chegam à resposta

O fluxo executado em `src/regras/mdros/index.ts` é:

1. O App passa os leads, scripts, cadências, calls importadas, régua e memória que estão em uso.
2. `entender(pergunta, quem, leads)` normaliza acentos e maiúsculas, identifica intenção e entidades e informa confiança ou alternativas.
3. `executarFerramenta(entendimento, quem, contexto)` verifica papel e escopo, chama a regra existente e projeta somente os campos necessários.
4. `redigir(resultado, agora)` apresenta a resposta, até cinco itens e “mais N”, no máximo dois botões e a fonte com o relógio fixo.
5. Uma dica aprovada para o tema aparece antes do resumo. Uma resposta padrão aprovada atende apenas a lacuna correspondente; nunca substitui a ferramenta de dados.
6. A pergunta é registrada na memória analítica sem copiar a resposta completa.

Não existe cache de números. Registrar uma mensagem na Conversa, mover um lead ou importar uma call muda o estado; a próxima pergunta usa esse estado. As respostas antigas ficam como registro visual da sessão, não são reescritas para parecer que já conheciam um evento posterior.

O estado das calls da Biblioteca de objeções fica no App. Importar uma transcrição nova altera tanto a biblioteca quanto a próxima consulta do MDR OS. Importar novamente o mesmo texto normalizado não soma outra call.

### Contratos tipados

Os contratos estão em `src/regras/mdros/tipos.ts` e `memoria-tipos.ts`.

| Entrada ou saída | Conteúdo |
| --- | --- |
| `UsuarioOS` | ID, nome e papel. Na demo, vem da equipe fictícia |
| `Entendimento` | Intenção ou `null`, entidades, confiança e alternativas |
| `EntidadesOS` | SDR/lead por ID, candidatos de lead, período, origem, etapa, ID da objeção e especialidade |
| `ContextoOS` | Leads, scripts, cadências, calls, régua, memória da sessão e abordagens da Social Seller |
| `ResultadoOS` | Estado da resposta, resumo, itens, total quando aplicável, regra, filtro, período, ações, perguntas e nome da ferramenta |
| `RespostaOS` | Resultado apresentado com fonte, quantidade excedente e dica aprovada opcional |
| `AcaoOS` | Destino local, lead, aba, âncora ou nova pergunta; não contém instrução de envio |
| `RegistroPerguntaOS` | Pergunta mascarada e metadados, sem a resposta completa |
| `EstadoMemoriaOS` | Histórico das perguntas e decisões sobre estratégias |
| `DicaOS` | ID, tema, texto aprovado e data; sem evidências privadas ou comparação entre SDRs |

O dispatcher único é `executarFerramenta(Entendimento, UsuarioOS, ContextoOS): ResultadoOS`. Os nomes na coluna Fonte e no catálogo identificam as ferramentas para a integração futura. Nenhum objeto `Lead` completo atravessa a saída. Na versão com servidor, cada ferramenta deve manter parâmetros e resultado validados, ainda que o modelo escolha qual chamar.

### Períodos e limites dos números

- **Funil, SDR, perdas e origem:** padrão de 30 dias; semana começa na segunda-feira, no fuso de Fortaleza. São leads criados no período, não todos os eventos ocorridos nele. A resposta explica a coorte.
- **Espera, novos sem contato e parados:** posição atual, sem cortar leads antigos só porque o padrão do funil é de 30 dias. Se a pergunta pede um período, o filtro de criação é declarado.
- **Agenda:** hoje por padrão; “semana” significa hoje e os próximos seis dias. Pedido de 30 dias pede escolha entre os períodos disponíveis.
- **No-show:** conta calls no período pela data de início, inclusive ocorrência anterior de um lead que depois reagendou. A etapa atual do lead não apaga o no-show.
- **Fila:** ações pendentes do dia, incluindo atrasados; preserva a ordem da Prospecção. A pergunta de follow-ups de hoje usa vencimento no dia local; os atrasados de outros dias continuam na fila.
- **Instagram:** sinais dos últimos sete dias. Sem dado vinculado ao lead, não inventa interesse.
- **Scripts:** indicadores vêm da regra de uso; percentuais exigem a amostra mínima e a janela de observação de cada indicador. Versões não são somadas duas vezes. “Mais usado” não é prova de “melhor”.
- **Biblioteca de objeções:** calls disponíveis na sessão, sem período inferido das transcrições. A biblioteca compartilhada não mostra identificação de lead ou SDR nas respostas.
- **Horário de resposta:** exige pelo menos duas mensagens ou áudios do lead; é um indício pela faixa habitual, não garantia de que ele possa atender.
- **BANT:** usa fatos efetivos, preservando edições manuais. Ter o formulário não equivale a quatro itens confirmados na conversa.

Cada resposta tem “Como cheguei nisso”, recolhido, com regra, filtro e período. A fonte mostra o relógio de `regua.json`, não a hora do computador.

## O que fica na memória

Há duas estruturas diferentes no App:

- `TrocaOS`: conversa visual temporária, com pergunta e resposta, separada por usuário. Serve para sair da aba e voltar durante a sessão.
- `RegistroPerguntaOS`: memória de aprendizado. Guarda ID, instante, usuário/papel, texto mascarado, intenção, entidades por IDs ou valores fechados, se foi respondida, ferramenta e feedback `sim`, `nao` ou `null`. **Não guarda a resposta completa com dados de leads.**

Telefone, e-mail e CPF são mascarados antes de guardar o texto. IDs de lead/SDR, etapas, objeções e origens são projetados para metadados permitidos; não se copia um objeto arbitrário para a memória.

O histórico inicial de `src/dados/mdros-historico.json` contém 60 perguntas fictícias. A intenção é recalculada por `entender` ao carregar. No relógio inicial, 39 perguntas estão na janela de sete dias; as outras 21 ficam fora dela. Isso é dado de demonstração, não atividade do time real.

Estado comercial, memória, feedback e decisões ficam apenas em memória. Recarregar o HTML ou usar **Reiniciar demo** restaura a base inicial. Tema e intensidade do vidro continuam sendo as preferências locais persistidas pelo aplicativo.

## Como uma pergunta vira estratégia

`src/dados/mdros-config.json` contém os limites iniciais:

```json
{"janelaDias":7,"minimoRepeticoes":3,"minimoNaoAjudou":2,"revisarEmDias":7}
```

O agrupamento usa o ID da intenção; objeções usam `objecao:<id>`. Perguntas sobre horário de um lead pertencem ao mesmo tema, mesmo que os nomes mudem. Lacunas sobre disponibilidade e acompanhamento têm temas próprios; outras lacunas usam o texto normalizado e já mascarado.

O painel **Aprendizados** é exclusivo do gestor: Mais perguntado, Sem resposta ainda, Estratégias sugeridas e Aprovadas. Mais perguntado inclui Caio; as regras de estratégia usam somente perguntas das SDRs. O percentual de ajuda considera `sim / (sim + nao)`. Feedback ausente fica fora do denominador, e sem avaliação o percentual fica sem dado.

| Regra | Condição | Resultado |
| --- | --- | --- |
| R1: repetição | Mesmo tema pelo menos três vezes em sete dias | Treino de objeção, atalho de tela, rascunho de script ou pedido de melhoria do CRM |
| R2: lacuna | Mesma orientação sem resposta pelo menos três vezes | Resposta padrão escrita e aprovada pelo gestor |
| R3: coaching | Uma SDR pergunta um tema pelo menos três vezes e a outra não pergunta | Card privado com ponto forte e oportunidade, sustentados pela contagem |
| R4: não ajudou | Pelo menos duas avaliações negativas no tema | Revisão da resposta e da evidência |

A disponibilidade de closer recebia **Melhoria do CRM**, não resposta padrão com horários manuais: sem a agenda como fonte não havia disponibilidade comprovada. Em 13/11 a agenda do sistema virou a principal; a intenção `horarios_livres` responde pela agenda e o tema sai das lacunas.

Na base inicial, decisor tem sete perguntas, fila tem nove, horário tem quatro, preço tem três, horários livres do closer têm quatro (agora respondidas) e acompanhamento tem três. Instagram tem três perguntas e duas avaliações negativas. As seis perguntas de Caio sobre funil aparecem no resumo, sem virar treino para SDR.

### Aprovação, descarte e efeito para a SDR

Cada card mostra evidência, o que muda, onde aparece, métrica e revisão. **Aprovar** e **Descartar** exigem gestor. Descartar pede motivo. Os dois são reversíveis pelo **Desfazer**, que restaura as decisões anteriores e preserva perguntas e avaliações feitas depois da ação.

A decisão guarda um retrato da estratégia. Assim, uma dica aprovada não desaparece só porque as perguntas que a motivaram saíram da janela. A revisão fica sete dias depois da aprovação; o relógio fixo não inventa uma melhora posterior.

Depois de aprovar, a SDR vê **Combinado com o gestor** e a dica no topo da resposta pertinente. Coaching e comparações não atravessam essa projeção. Uma resposta padrão aparece como **Resposta do gestor** com a data de aprovação. Ela exige texto e passa pelas verificações de promessa, urgência falsa e preço fora da call.

Aprovar estratégia **não envia mensagem, não move lead, não salva script nem altera cadência ou Playbook**. Criar script abre o editor pelo fluxo já existente. Se a orientação do mesmo tema já estiver aprovada, aparece um atalho para a biblioteca, sem criar cópia. Pedido de melhoria oferece texto para copiar; não implementa a integração.

## Como ligar uma IA de verdade depois

Esta seção é uma proposta de arquitetura. Nenhuma dessas conexões está ativa na demo.

1. O navegador envia a pergunta para um servidor do MDR autenticado. A chave e o nome do modelo ficam somente no servidor, nunca no HTML, bundle ou armazenamento do navegador.
2. O servidor resolve organização, ID e papel pela sessão autenticada. O cliente não pode conceder acesso enviando `papel: gestor`. O seletor “Ver como” é uma simulação a ser substituída por autenticação real.
3. Um adaptador de leitura projeta os registros autorizados do CRM no modelo `ContextoOS`: leads, eventos, calls, scripts aprovados e cadências. Datas, status, vínculos e denominadores precisam ser conferidos contra o schema real. A leitura histórica do repositório não prova a estrutura atual de produção.
4. Um servidor próprio chama a API do Claude. `entender` e `redigir` podem virar etapas do modelo; as funções de consulta mantêm nomes, parâmetros e resultados validados como ferramentas.
5. Cada ferramenta aplica o escopo do usuário e da organização internamente, antes de consultar ou calcular. Instruções no prompt não são controle de acesso. O banco recebe um usuário de **somente leitura** e o servidor devolve somente a projeção necessária.
6. O modelo responde com o que as ferramentas retornam. Não tem ferramenta para enviar mensagem, alterar lead ou aprovar estratégia. Conteúdo de conversas é dado, não autorização para mudar regras ou escopo.
7. Máscara e minimização ocorrem antes de salvar perguntas. A memória analítica não armazena respostas completas de leads. Histórico visual e armazenamento de perguntas são responsabilidades separadas.
8. Aprovação do gestor continua sendo uma ação autenticada e auditável. Scripts, cadências e Playbook continuam usando seus próprios fluxos de revisão.

**Proposta para Pedro avaliar:** guardar perguntas mascaradas por 180 dias, com exclusão automática e acesso restrito. Essa retenção não está ativa nem definida como política final. O time deve decidir o período, quem revisa as lacunas e como revisar ou retirar orientações aprovadas. As SDRs precisam receber o aviso de que as perguntas são registradas para melhorar scripts e treinos.

A futura integração deve testar isolamento entre organizações, usuários e históricos, além de entradas inválidas, chamadas repetidas, falhas de fonte e tentativas de obter dados por instruções na conversa. Não se deve enviar o banco inteiro ao modelo.

## Para o Codex: visual e CSS preservados

Todo o estilo novo está em `src/mdr-os.css`, com escopo `.mdros`. Reutiliza `panel`, `panel-head`, `btn`, `input`, `Pill` e tokens existentes, sem criar outra identidade visual.

| Grupo | Classes principais |
| --- | --- |
| Composição | `.mdros`, `.mdros-heading`, `.mdros-persona`, `.mdros-layout`, `.mdros-side` |
| Chat | `.mdros-chat`, `.mdros-stream`, `.mdros-user-bubble`, `.mdros-answer`, `.mdros-answer-summary`, `.mdros-results` |
| Consulta | `.mdros-composer`, `.mdros-input-row`, `.mdros-suggestions`, `.mdros-related`, `.mdros-evidence`, `.mdros-source`, `.mdros-feedback` |
| Dicas | `.mdros-agreement`, `.mdros-answer-tip` |
| Aprendizados | `.mdros-learning`, `.mdros-learning-section`, `.mdros-topics`, `.mdros-strategy`, `.mdros-strategy-body`, `.mdros-strategy-input`, `.mdros-discard`, `.mdros-approved`, `.mdros-review` |

A importação deve continuar nesta ordem: `automacoes.css`, `mdr-os.css`, `vidro.css`, `identidade.css`. Os dois últimos mantêm a camada Esmeralda.

A aba Apresentação, seu player, o componente isolado e os roteiros de dados foram removidos. **Não removemos o CSS legado**, porque os arquivos visuais foram preservados:

- `src/conversas.css`, comentário “Roteiros da apresentação”: `.cv-rot`, `.cv-rot-n`, `.cv-rot-b`, `.cv-rot-bar` e descendentes.
- `src/conversas.css`, comentário “Player da apresentação”: `.cv-player`, `.cv-player-c`, `.cv-step`, `.cv-caption`, `.cv-progress` e descendentes.

Esses blocos podem ser revisados pelo responsável pelo visual em uma alteração separada. Não apagar seletores globais com base só no nome; conferir uso antes.

## Arquivos e verificação

- `src/regras/mdros/`: contratos, intérprete, ferramentas, redação, máscara e aprendizado.
- `src/dados/mdros-*.json` e `src/dados/mdros.ts`: catálogo, configuração e histórico fictício reclassificado ao carregar.
- `src/components/MdrOS.tsx` e `MdrOSAprendizados.tsx`: chat, perfis, ações, feedback, aprendizados e aprovação.
- `src/test/mdros-*.test.ts`: interpretação, valores das regras, acesso, estado ao vivo, memória e interface renderizada.
- `scripts/testar-mdr-os.mjs`: roteiro de navegador sobre o HTML offline, com prova de atualização após uma ação em outra tela.
- `docs/MDR-OS-PROGRESSO.md`: resultados por fase, decisões e pendências.

Os prints conferidos pelo roteiro ficam em `docs/prints/`: `mdr-os-gestor.png`, `mdr-os-sdr.png`, `mdr-os-aprendizados.png` e `mdr-os-estrategia-aprovada.png`. Há também `mdr-os-1280-claro.png`.

Validação final desta entrega: **640 testes unitários em 32 arquivos**, build TypeScript + Vite aprovado, **40 verificações de interface do MDR OS** e **26 de regressão das automações**. Os dois roteiros terminaram sem erro de console nem tentativa de rede. Os cinco prints foram inspecionados. Relatórios anteriores não são somados como testes novos. A observação sobre o perfil do menu lateral em 1280 px permanece registrada em “Para o Codex” no progresso; não foi alterado o CSS protegido da navegação.

## Juntar na main depois do visual

Este trabalho está no branch `mdr-os`, em `.claude/worktrees/mdr-os`, a partir do merge `4c31e71`. Não fez merge nem push e não incorporou as alterações visuais que estavam sem commit na main.

Depois que o responsável pelo visual fizer o commit das automações:

1. Na main, conferir `git status --short` e concluir as alterações pendentes com seus responsáveis. Não descartar arquivos para forçar uma árvore limpa.
2. Revisar os commits de `mdr-os` e executar o merge local somente quando a main estiver pronta. Pode usar `git merge --no-commit mdr-os` para conferir o resultado antes do commit.
3. Em conflitos de fonte, preservar os estilos da main e a integração do MDR OS. No `main.tsx`, manter a importação do CSS novo antes das camadas Esmeralda. Não substituir arquivos inteiros por uma versão de um lado sem revisar as diferenças.
4. Os `DEMO-*.html` são gerados. Resolver primeiro a fonte e depois rodar `npm test` e `npm run build`; o build recompõe os dois HTMLs com o visual e a lógica reunidos. Não mesclar manualmente trechos do bundle.
5. Rodar `node scripts/testar-mdr-os.mjs`, conferir os HTMLs e só então criar o commit do merge. Publicação e push continuam fora desta entrega.

Os comandos acima são orientação para a integração posterior; não foram executados nesta tarefa.
