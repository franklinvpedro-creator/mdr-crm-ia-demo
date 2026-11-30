# Validação das duas opções visuais

Autor: Pedro

Esta bateria cobre o primeiro build com Verdelo, Esmeralda e a restauração da assinatura antiga. Foi concluída antes do ajuste posterior para mostrar apenas MDR e acrescentar novos gráficos; estes últimos precisam da conferência da entrega final.

## Resultado

- `npm test`: 295 testes aprovados, em 13 arquivos. Duração reportada pelo Vitest: 978 ms.
- Verdelo: 19 verificações de Kanban e 72 de usabilidade aprovadas.
- Esmeralda: 19 verificações de Kanban e 72 de usabilidade aprovadas.
- Total de navegador: 182 verificações aprovadas, sem erros de console e sem chamadas de rede.

As verificações de interface usaram Chromium headless com o contexto offline. Exercitaram navegação, busca, edição e recuperação de dados, regras de movimento, confirmação de arraste, agenda, venda, travas, gráficos existentes e os temas claro/escuro.

## Preparação dos testes

A suíte antiga começava supondo que o arquivo abria em Conversas. A opção Esmeralda abre no Painel, então essa suposição impediu o primeiro cenário de menu. A cópia temporária da suíte passou a navegar até Conversas antes de executar cada cenário. Não houve alteração nos scripts originais nem na aplicação para resolver isso.

O executor `scripts/verificar-opcoes-regressao.mjs` cria cópias temporárias das duas suítes existentes, aponta cada uma ao HTML correspondente e grava resultados em pastas separadas. A opção `--somente=esmeralda/usabilidade` permite repetir uma suíte mantendo os outros resultados.

Relatório consolidado: `docs/testes-opcoes-regressao.json`. Relatórios individuais e capturas: `docs/regressao-opcoes/`.
