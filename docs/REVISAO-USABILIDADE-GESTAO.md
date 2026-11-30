# Revisão de usabilidade para gestão e atendimento

Autor: Pedro.

A revisão mantém os visuais Esmeralda e Vidro, os dados fictícios e a execução offline. O trabalho prioriza a leitura de números, a investigação pelo gestor e a continuidade do atendimento.

## Problemas corrigidos

- Operação comercial recebia todos os leads enquanto o topo do Painel exibia um recorte filtrado. Agora recebe a mesma seleção de leads. Ao escolher uma SDR, as tabelas de operação, qualidade e diário mostram essa SDR.
- Busca e etapa também valem nas métricas mensais. Essas métricas continuam com sua janela própria, explicitada no texto: mês do relógio da demo, em vez de período de entrada do filtro.
- A busca aceita nome, ID, cidade e especialidade, ignora acentos e espaços nas extremidades.
- Os filtros incluem hoje, últimos 7 dias, esta semana e últimos 30 dias, além de etapa atual, SDR, origem e funil. O contexto mostra datas, quantidade e filtros ativos removíveis. Limpar volta à seleção inicial.
- O Painel foi dividido em Visão geral, Equipe e perdas, Operação e Aquisição. As abas têm foco visível, setas de teclado, Home e End.
- Recorte vazio explica o que aconteceu e oferece limpeza dos filtros; não apresenta blocos de outra seleção.
- Conversas preserva busca, SDR, filtro, ordenação e rascunhos ao sair e voltar. Se o lead aberto estiver fora da lista filtrada, um aviso explica e oferece Mostrar todos.
- Prospecção preserva os filtros. A fila aparece antes dos blocos auxiliares. Trocar os filtros limpa a seleção de lote e mantém o lead ativo dentro da lista visível.
- A fila se adapta ao notebook: origem e etapa ficam junto do lead; canal e horário, junto da tentativa. Os mesmos dados continuam presentes. As ações permanecem acessíveis, sem depender da rolagem horizontal.
- A navegação lembra a posição de leitura de cada tela na sessão.
- O gráfico de equipe volta a observar a entrada na área visível ao trocar de aba.
- Perdas permite abrir a conversa para conferir o caso.
- O gráfico identifica a janela móvel como 30 dias, evitando confundir com mês fechado.

## Semântica dos filtros

Funil e Painel compartilham o recorte de leads. O período principal filtra a entrada do lead, como informa o rótulo. Dentro desse conjunto, diário, mês e atividade de sete dias explicitam suas próprias janelas. Conversas e Prospecção têm filtros de trabalho próprios, preservados na sessão.

Comentários de publicações são o total da publicação; as conversões em lead, call e venda seguem o recorte. A redação explicita essa diferença. A visão geral de Social Seller, que possui abordagens sem lead associado, só aparece sem filtros específicos; não é apresentada como se fosse resultado de uma carteira filtrada.

## Verificação

- Base inicial: 792 testes unitários passavam antes desta revisão.
- Base final: 805 testes em 35 arquivos, incluindo regressões de busca, interseção, recorte vazio, período, mês e SDR.
- Matriz de gestão: 182 verificações nos dois visuais, temas claro e escuro, larguras 1280 e 1440. Inclui 12 ciclos de navegação por visual, números comparados com as funções de regra, recuperação de filtros vazios e preservação de rascunhos.
- Regressão de atendimento: 64 verificações de interface.
- Kanban: 19 verificações de arrastar, mover, confirmar e respeitar bloqueios.
- As 11 áreas foram percorridas em 1280 × 720; não houve rolagem horizontal da página nem recorte do perfil lateral.
- Os roteiros registraram zero erro de JavaScript e zero requisição externa. As capturas dos dois temas estão em docs/prints/gestao.
- A revisão visual foi feita nas capturas renderizadas. Não é uma certificação de contraste de todos os pixels do vidro ou teste físico em celular.

Os roteiros antigos de usabilidade foram ajustados à entrada pelo MDR OS, à quantidade efetiva da base e à existência de dois controles chamados Contatos, sem remover as verificações de comportamento.

## Limites mantidos

Sem APIs, banco, mensagens reais, dados reais ou novas regras comerciais. O reset limpa os dados e o contexto de trabalho da sessão. Recarregar o HTML também reinicia a sessão. A revisão não adiciona previsões financeiras nem transforma metas ilustrativas em resultados reais.

O repositório já tinha alterações pendentes antes deste trabalho; elas foram preservadas. Não foi feito commit, push ou edição em .claude/worktrees. O catálogo auxiliar .impeccable/design.json está anterior ao DESIGN.md; sua sincronização fica separada desta revisão.
