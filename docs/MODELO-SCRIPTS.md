# Modelo de scripts do MDR
Autor: Pedro

Este é o modelo para escrever os scripts das SDRs e subir de uma vez no CRM. Escreva num arquivo `.md` ou `.txt` (ou `.json`, mais abaixo). Na tela **Scripts**, clique em **Subir scripts**, escolha o arquivo ou cole o texto. O CRM lê tudo no seu computador e mostra a prévia: "12 scripts lidos, 2 com pendência". **Tudo entra como "em validação". Nada entra aprovado.** Só o gestor aprova, e só sem bloqueio.

Um exemplo pronto para testar está em `docs/exemplos/scripts-exemplo.md`.

## Formato
Vários scripts por arquivo. Cada um tem um **cabeçalho de campos** entre duas linhas `---`, e logo abaixo o **corpo**, que vai até o próximo `---`.

```
---
titulo: Follow-up D3: caso da mesma especialidade
categoria: follow_up
canal: mensagem
etapas: contatado, respondido
dia: D3
tags: cadência, caso
---
{{nome}}, lembrei de um caso de {{especialidade}} que começou parecido com o seu. Quer que eu te conte como foi a primeira mudança?
```

Linhas que começam com `>` e títulos com `#` servem de anotação e não entram no corpo.

### Campos
| Campo | Obrigatório | Valores |
| --- | --- | --- |
| `titulo` | sim | Texto livre. Ex.: "Convite ao decisor" |
| `categoria` | sim | `abertura`, `follow_up`, `qualificacao`, `decisor`, `objecao`, `confirmacao`, `no_show`, `reengajamento`, `pos_call`, `indicacao`. O nome com acento também vale ("Follow-up", "Pós-call") |
| `canal` | não (padrão: mensagem) | `mensagem`, `audio`, `ligacao` |
| `etapas` | não | Onde o script serve, separadas por vírgula: `novo`, `contatado`, `respondido`, `qualificacao`, `agendado`, `call_feita`, `vendido`, `no-show`, `agora_nao`, `banco`, `perdido`, `desqualificado` |
| `objecao` | quando `categoria: objecao` | `tempo`, `cidade pequena`, `já tentou agência`, `vergonha`, `especialidade`, `preço`, `cônjuge ou sócio`, `vou pensar` |
| `dia` | não | Para follow-up da cadência: `D1`, `D3`, `D7`, `D14` |
| `tags` | não | Etiquetas livres, separadas por vírgula |

### JSON
Uma lista, ou um objeto com `scripts`:

```json
{ "scripts": [ { "titulo": "No-show: remarcar", "categoria": "no_show", "canal": "mensagem", "etapas": ["no-show"], "corpo": "{{nome}}, senti sua falta na call. Qual dia fica melhor pra remarcarmos com {{decisor}}?" } ] }
```

**Exportar** na tela Scripts gera este mesmo formato, em `.json` ou `.md`. Dá para baixar, editar e subir de novo.

## Variáveis disponíveis
Na conversa, o CRM preenche com o lead e a ficha que a IA leu. Se faltar o dado, a variável fica destacada e a SDR preenche antes de registrar.

| Variável | O que entra |
| --- | --- |
| `{{nome}}` | Primeiro nome do lead |
| `{{meu_nome}}` | Primeiro nome da SDR |
| `{{especialidade}}` | Especialidade do lead |
| `{{cidade}}` | Cidade do lead |
| `{{dor}}` | Dor colhida na conversa |
| `{{desejo}}` | Desejo colhido na conversa |
| `{{decisor}}` | Quem decide junto: "sua esposa", "seu sócio" |
| `{{dia_call}}` | Dia da próxima call agendada |
| `{{hora_call}}` | Hora da próxima call agendada |
| `{{link_bant}}` | Link do formulário BANT |
| `{{quem_indicou}}` | Quem indicou o lead |

Qualquer outra variável, como `{{empresa}}`, é bloqueio.

## Regras do MDR
Todo script começa descobrindo dor e desejo, com pergunta aberta. Sem promessa, sem urgência falsa, sem lista de entregáveis na abertura. Valores ficam para a call.

### O que bloqueia (impede aprovar)
- Promessa de renda, faturamento, resultado garantido ou prazo de resultado. Ex.: "você vai faturar 50 mil por mês", "resultado garantido", "em 90 dias você já estará…".
- Urgência falsa. Ex.: "últimas vagas", "só hoje", "não perca", "restam 3".
- Variável desconhecida.
- Telefone, e-mail ou CPF escrito no corpo. Dado do lead entra por variável.
- Corpo vazio.

### O que é oportunidade (pode aprovar, mas vale ajustar)
- Abertura sem pergunta aberta de dor ou desejo.
- Mais de uma pergunta na mesma mensagem.
- Mensagem de WhatsApp com mais de 500 caracteres.
- Lista de entregáveis na abertura (módulos, aulas, bônus…).
- Preço citado. Valores ficam para a call.
- Agendamento que não chama quem decide junto.
- Follow-up sem valor (só "e aí?").
- Último follow-up sem saída respeitosa.
- Caixa-alta, ou excesso de emoji e exclamação.

### Pontos fortes que a validação marca
- Começa por dor e desejo.
- Usa a ficha: `{{dor}}`, `{{desejo}}`, `{{especialidade}}`.
- Convida quem decide.
- Próximo passo claro, com dia e hora.

Cada item aparece com o trecho que o justifica e uma dica.

## Caminho de aprovação
Rascunho → em validação → aprovado → arquivado.

- A SDR ou o gestor escreve. **Enviar para validação** manda para o gestor.
- O gestor aprova (sem bloqueio) ou devolve com comentário. O comentário fica guardado na versão.
- Editar um script aprovado cria uma **nova versão**, que volta para validação. A versão anterior continua em uso até a nova ser aprovada.
- O histórico mostra a diferença linha a linha entre versões.

## Um exemplo de cada categoria
Todos são fictícios e passam na validação.

```
---
titulo: Abertura no WhatsApp
categoria: abertura
canal: mensagem
etapas: novo, contatado
---
Oi, {{nome}}! Sou a {{meu_nome}}, do MDR. O que você quer mudar na sua rotina médica hoje?

---
titulo: Follow-up D1 com valor
categoria: follow_up
canal: mensagem
etapas: contatado, respondido
dia: D1
---
{{nome}}, deixei uma ideia pra você: mapear os custos fixos antes de reduzir a escala ajuda a planejar a transição com calma. Faz sentido olhar isso junto?

---
titulo: Requalificação: urgência, valor e recursos
categoria: qualificacao
canal: mensagem
etapas: respondido, qualificacao
---
{{nome}}, antes de seguir quero entender melhor o seu momento: o que acontece se a sua rotina continuar igual nos próximos meses?

---
titulo: Convite ao decisor
categoria: decisor
canal: mensagem
etapas: qualificacao, agendado
---
{{nome}}, decisões assim costumam ser tomadas a dois. Consegue trazer {{decisor}} pra call de {{dia_call}} às {{hora_call}}?

---
titulo: Objeção: vou pensar
categoria: objecao
objecao: vou pensar
canal: mensagem
etapas: respondido, qualificacao, agendado
---
Claro, {{nome}}, é uma decisão importante. Pra eu te ajudar a pensar: o que ainda falta ficar claro pra você?

---
titulo: Confirmação na véspera
categoria: confirmacao
canal: mensagem
etapas: agendado
---
Oi, {{nome}}! Passando pra confirmar nossa call de amanhã, {{dia_call}}, às {{hora_call}}, com você e {{decisor}}. Continua de pé?

---
titulo: No-show: remarcar sem cobrança
categoria: no_show
canal: mensagem
etapas: no-show
---
{{nome}}, senti sua falta na call de hoje. Imprevisto acontece. Qual dia fica melhor pra remarcarmos com {{decisor}}?

---
titulo: Reengajamento do banco
categoria: reengajamento
canal: mensagem
etapas: banco, agora_nao
---
Oi, {{nome}}! Aqui é a {{meu_nome}}, do MDR. Faz um tempo que conversamos sobre sua rotina. O que mudou de lá pra cá?

---
titulo: Pós-call: o que ficou claro
categoria: pos_call
canal: mensagem
etapas: call_feita
---
{{nome}}, obrigada pela conversa de hoje. O que ficou mais claro pra você depois da call?

---
titulo: Pedido de indicação no pós-venda
categoria: indicacao
canal: mensagem
etapas: vendido
---
{{nome}}, que bom ter você com a gente! Conhece algum colega que também quer mudar a rotina? Se quiser, eu chamo com cuidado, citando você.

---
titulo: Nutrição até a call
categoria: nutricao
canal: mensagem
etapas: agendado
---
{{nome}}, até a nossa call de {{dia_call}}, separei um caso parecido com o seu pra você ver com calma. Quer que eu te mande?
```

### Roteiro de ligação
Para `canal: ligacao`, escreva em tópicos. Ele não é registrado como mensagem; serve de guia na hora de ligar.

```
---
titulo: Roteiro da ligação inicial
categoria: abertura
canal: ligacao
etapas: novo, contatado
---
1. Apresente-se: “Oi, {{nome}}, aqui é a {{meu_nome}}, do MDR. Tem dois minutos?”
2. Dor: “O que mais pesa na sua rotina hoje?” Deixe a pessoa falar.
3. Desejo: “E se isso mudasse, como seria sua semana?”
4. Quem decide: “Alguém decide isso junto com você?”
5. Próximo passo: proponha a call com dia e hora, com quem decide junto.
```
