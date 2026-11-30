# Revisão de usabilidade e visual
Autor: Pedro

O HTML offline incorpora o redesign do vídeo de referência: grafite neutro, painéis contidos, navegação recolhível, verde MDR e transições funcionais. O modo claro continua padrão.

## Interações
- Arrastar um card ou usar Mover abre a confirmação apropriada. A interface preserva o histórico e traz o destino à vista depois do registro.
- Agendamento abre agenda; comparecimento exige call pendente cujo horário passou; venda exige call e pagamento. Arrastar não inventa esses eventos.
- Retomada por agenda usa `retomada_manual: true`, autoria SDR e motivo. O motor valida antes de criar a call. Reagendamento preserva `call_pai`.
- Motivo de perda e valor recebido começam vazios. Erros aparecem junto do formulário. Reiniciar oferece Desfazer no aviso, enquanto estiver visível.
- A busca compartilhada aparece também no Painel. O gráfico diário usa a mesma coorte filtrada e o fuso de Fortaleza, com tabela acessível dos valores.

## Código
`src/regras/movimentacao.ts` planeja a ação; `src/regras/motor.ts` aplica e registra eventos. `src/tema.css` centraliza as cores e `src/redesign.css` a nova composição. Gráficos, menu, diálogos e destaque de movimento respeitam a preferência por movimento reduzido.

## Verificação
183 testes unitários passaram. 145 verificações de navegador passaram: 33 de telas, 23 de fluxos, 19 de kanban e 70 de usabilidade. Sem erro de console ou tentativa de HTTP/WebSocket nos testes. Evidências nos arquivos `testes-*.json` e nas capturas em `docs/prints`.

O inventário dos 1.628 arquivos da cópia do CRM permaneceu igual. Nenhum acesso ao banco, leitura de credencial ou alteração no CRM ocorreu nesta revisão.

## Dados
O usuário autorizou nomes reais como opção. Esta versão mantém nomes, conversas e métricas fictícios, identificados como demonstração. Nenhuma narrativa simulada foi atribuída a uma pessoa real. O aplicativo continua offline.
