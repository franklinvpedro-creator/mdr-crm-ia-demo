# Demonstração do MDR OS em cinco minutos

Autor: Pedro

Abra `DEMO-OPCAO-2-ESMERALDA.html` com dois cliques. Use **Reiniciar demo** antes de começar. O MDR OS abre como primeira aba, no perfil Caio. Todos os nomes, conversas e números são fictícios; o relógio é fixo. Não existe aba Apresentação: o roteiro usa as telas de trabalho.

| Tempo | Clique ou pergunta | Frase sugerida |
| --- | --- | --- |
| 0:00–0:35 | Como Caio, pergunte **“Tem lead esperando há mais de 5 minutos?”**. Compare com o badge da Prospecção e abra **Como cheguei nisso**. | “A resposta usa a mesma regra do alerta. O número vem dos leads que estão no CRM neste momento, com filtro e período explicados.” |
| 0:35–1:10 | Pergunte **“Como está o funil?”** e clique **Painel**. Mostre a quebra e volte ao MDR OS. | “O chat leva à tela que permite conferir o dado. Ele não calcula outro funil nem cria uma métrica diferente da operação.” |
| 1:10–1:55 | Abra Conversas, selecione **Caetano, L-0062**, digite **“E aí, Caetano, beleza? Aqui é a Nina, do MDR. O que você quer mudar na sua rotina?”** e registre com Enter. Volte ao MDR OS e repita a pergunta dos cinco minutos. | “A ação da SDR muda o estado. Agora há um lead a menos sem primeiro contato. Não atualizamos uma resposta pronta; fizemos a consulta de novo.” |
| 1:55–2:40 | Em Aprendizados, abra o treino de **“Preciso falar com meu marido / meus pais”**, confira a evidência e clique **Aprovar**. Use **Desfazer**, confira que voltou e aprove novamente. | “As perguntas do time mostram o que precisa de treino. O gestor vê a evidência e aprova. A dica entra para a SDR; nenhum script ou lead muda sozinho. Desfazer não apaga perguntas novas.” |
| 2:40–3:25 | Troque **Ver como** para Lia. Pergunte **“Quem eu chamo agora?”** e depois **“Como a Nina está indo?”**. | “A Lia recebe a fila dela. Número individual de outra SDR fica com o gestor. O objetivo é apoiar a operação, sem ranking.” |
| 3:25–4:05 | Como Lia, pergunte **“Como respondo ‘preciso falar com meu marido’?”**. Mostre o combinado no topo e marque **Ajudou**. | “A orientação aprovada aparece no momento da dúvida. A conversa vira aprendizado, e o feedback ajuda a revisar a resposta. A SDR continua escolhendo o que falar.” |
| 4:05–4:40 | Volte a Caio e pergunte **“Tem horário livre do closer amanhã?”**. Mostre os horários e, em Aprendizados, o tema “Horários livres do closer”. | “Essa pergunta se repetia e o CRM não tinha a fonte. Na reunião de 13/11, a agenda do sistema virou a principal: a lacuna virou resposta. Nenhum horário é inventado; ele vem da agenda.” |
| 4:40–5:00 | Mostre **Combinado com o gestor**, a data de revisão e o aviso de dados fictícios. | “Esta demo é offline e usa regras locais. Na implementação real, um servidor pode conectar a IA às mesmas ferramentas de leitura, com autenticação e aprovação preservadas.” |

O primeiro contato de Caetano é apenas um registro fictício; nenhuma mensagem sai do navegador. As respostas antigas permanecem no histórico, e a nova resposta reflete o contato registrado.

Se alguém pedir uma consulta fora do catálogo, use uma pergunta realmente não prevista e mostre a limitação. Se perguntarem sobre execução automática, esclareça: o MDR OS responde e abre a tela; aprovação não publica scripts nem envia mensagens.

O roteiro automatizado equivalente está em `scripts/testar-mdr-os.mjs`. O catálogo, as regras de aprendizado e a arquitetura futura estão em `docs/MDR-OS.md`.

## Reunião de 13/11 em cinco minutos

Use **Reiniciar demo** antes. Cada passo mostra um item da reunião funcionando nas telas de trabalho. Detalhes e propostas a validar: [docs/REUNIAO-13-11.md](docs/REUNIAO-13-11.md).

| Tempo | Clique | Frase sugerida |
| --- | --- | --- |
| 0:00–0:40 | **Prospecção**, bloco Trocas de SDR. Mostre a troca da Lia para a Nina, o acúmulo e a capacidade. | “Oito follow-ups sem resposta ou sete dias sem chamar, o lead vai para a outra SDR, a que tem mais folga. O que já estava atrasado antes da regra fica com o gestor.” |
| 0:40–1:20 | Ainda na Prospecção, bloco Plantão. Mostre o Caetano e o cronômetro do lead novo. | “Depois das 17h, quem assume em 3 minutos chama em 2. Se não, passa para a próxima. Meta de primeiro contato: 5 minutos.” |
| 1:20–2:00 | **Conversas**: mostre os filtros 7 dias sem chamar e Agendados. Abra o **Breno** e mostre “Respostas que não batem”. Clique **Agendar call**: horários livres e a pergunta sobre quem decide. | “A agenda é a do sistema: não deixa marcar em cima de outra call e já mostra os horários livres. Sem responder quem decide, a call não entra.” |
| 2:00–2:40 | **Painel de growth**, Operação comercial: calls por SDR, sinal, indicação por SDR e ligações. | “A call da Mirela foi marcada sozinha pela presença na sala. Quem pagou sinal e desistiu vira tarefa de recuperação.” |
| 2:40–3:20 | **Indicações**: abas Embaixadores, Mentorados e Tools. Em Mentorados, mostre a Amélia. | “A Nina pediu indicação para a Amélia, que já é cliente. Ela indicou o Ravi, e o pedido conta no número da Nina. O ranking é para o gestor saber quem agradecer.” |
| 3:20–4:00 | **Social Seller**: meta do dia, funil do Direct e perfis parados. Em Em conversa, clique **Simular formulário** e mostre o lead em Com a SDR. Depois **Scripts**, aba Provas sociais. | “A Social Seller tem tela própria, como a SDR: abordou, respondeu, conversou e passou. Quem preenche o formulário pelo link dela vira lead da SDR, e a SDR marca a call. Prova social só sai com autorização.” |
| 4:00–4:40 | **Painel de growth**: Campanha e conteúdo e Publicações com melhor resultado. | “Cada canal, campanha e post mostra o que virou lead, call e venda.” |
| 4:40–5:00 | **MDR OS** como Caio: “Quantas ligações a Lia fez?” e “Quem tem mais folga?”. | “Tudo isso também se pergunta em português. A resposta vem dos dados de agora.” |

As metas da Social Seller, a vigência da troca e as janelas do closer são propostas e estão listadas para validação.

### Discador em dois minutos

| Tempo | Clique | Frase sugerida |
| --- | --- | --- |
| 0:00–0:30 | **Ligações**, discando como Lia. Mostre a fila: cadência de hoje primeiro, depois a base antiga, e o “Fora da fila”. | “A SDR não disca número por número. Entra quem tem ligação hoje e a base antiga com permissão. Quem pediu para parar nunca entra.” |
| 0:30–1:10 | **Iniciar discador**. Espere a Cecília atender. | “Quem não atende ou cai na caixa postal fica registrado sozinho. Quando alguém atende, a ficha abre: o que ele já contou, o que falta do BANT, a objeção, a prova, o roteiro aprovado e os horários livres.” |
| 1:10–1:40 | Clique um horário em **Marcar a call**, responda quem decide e salve. | “Quem marca é a SDR, na agenda do CRM, sem conflito. A agenda do closer não muda.” |
| 1:40–2:00 | **Continuar discador** até o fim. Mostre Ligações de hoje e **Desfazer sessão**. | “Tudo vai para o histórico do lead, para a fila do dia e para o painel. Aqui é simulação: nada é discado.” |
