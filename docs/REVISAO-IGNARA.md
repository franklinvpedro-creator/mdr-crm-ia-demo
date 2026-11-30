disposition: ship

> Registro histórico. A aba Apresentação foi removida no MDR OS; as capturas e instruções abaixo descrevem a versão anterior.

# Revisão final · referência Ignara

Revisão independente em 12/11/2026, somente a partir de arquivos fornecidos. Artefato: `DEMO-ABRIR-AQUI.html`. Escopo: desktop de 1280 e 1440 px, temas claro e escuro. Interface operacional code-led, com referência fornecida pelo usuário; sem comp gerada ou cartão separado de QUALITY BAR.

## 1. Disposição

**ship**, no escopo visual e funcional evidenciado abaixo. Não encontrei falha material que exija correção de interface, reconstrução ou nova captura. As 16 capturas obrigatórias existem, mostram as telas e temas indicados, começam no topo do documento e preservam o conteúdo inferior. Nenhuma delas está vazia ou em carregamento incompleto.

O parecer permite seguir para a documentação final. A atualização de `DESIGN.md` e `.impeccable/design.json` é a etapa seguinte informada pelo responsável pela implementação; o documento anterior não representa os tokens e proporções deste redesenho.

## 2. Fidelidade ao pedido

| Aspecto | Parecer e evidência |
| --- | --- |
| Movimentar o Kanban | Atendido. Cada card oferece `Mover` e alça de arraste; a confirmação mostra origem, destino e motivo. As capturas `1440-dark-drag-confirmacao.png` e `1440-dark-drag-concluido.png` mostram o fluxo e a chegada destacada na nova coluna. O relatório de Kanban registra arraste, teclado, cancelamento, Banco e rolagem lateral aprovados. |
| Referência Ignara | Adaptação coerente. Navegação lateral recolhível, painéis contidos, bordas finas, hierarquia compacta, destaque sólido na navegação e indicadores retomam a linguagem dos quadros de referência. A ficha e a apresentação preservam as necessidades específicas deste CRM. |
| TYPE | Coerente com a direção: Space Grotesk para operação, assinatura MDR própria e dados distinguíveis. Hierarquia estável nas quatro telas e nas duas larguras. Não há troca pela linguagem tipográfica de uma página promocional. |
| MATERIAL | Coerente: superfícies de aplicativo, separadas por tom e linha; elevação nas sobreposições. Não há textura, volume ou material físico simulado sem função. |
| GROUND e verde MDR | Atendidos. `src/tema.css` define grafite no escuro (`#202627`, `#2b3333`) e verde `#5cff9d`; o claro usa verde `#087c4a` sobre superfícies claras. O laranja da referência deixa de ser o acento principal. Dourado e alertas mantêm função semântica. |
| CRM mais usual | Atendido no recorte demonstrado. Módulos reconhecíveis, filtros rotulados, ações próximas aos cards, histórico junto da conversa e confirmação contextual tornam a operação encontrável. A fila recolhível libera espaço para o quadro. |
| Verdade da demonstração | Preservada. O aviso de dados fictícios é permanente nas capturas; conversa e telefone também são identificados como fictícios. O material revisto não apresenta esses resultados como desempenho real. |

## 3. Achados materiais

**Nenhum achado material aberto na interface examinada.** Não há lista de correções visuais a executar.

Registro de documentação para o handoff, sem exigir recaptura: o `DESIGN.md` lido ainda descreve o fundo verde profundo anterior, sidebar de 202/184 px, colunas de 194 px e ausência de erro inline. A implementação final usa os tokens de `src/tema.css`, a composição de `src/redesign.css` e o erro inline em `src/App.tsx:956`. O documenter deve registrar estes valores finais como já previsto no fluxo.

Os recortes laterais do Kanban e das mini-etapas são rolagem interna intencional, com controles de deslocamento no quadro; não são overflow da página. Nos extras de modal, o véu termina em 1000 px porque cobre o viewport capturado. A extensão do documento abaixo desse ponto na captura full-page não indica falha do overlay fixo.

## 4. Cobertura e limitações

Foram abertas e examinadas individualmente todas as 16 imagens de `docs/prints/{1440,1280}-{light,dark}-{kanban,lead,painel,apresentacao}.png`, mais os quatro extras `1440-dark-{sidebar-collapsed,modal-requalificacao,drag-confirmacao,drag-concluido}.png`. A referência foi examinada em `sequencia-01.jpg`, `sequencia-02.jpg`, `painel.png` e `kanban.png` de `docs/referencia-ignara`.

Foram lidos `PRODUCT.md`, `DIRECAO-VISUAL.md`, o craft floor e amostras direcionadas de `Kanban.tsx`, `App.tsx`, `tema.css`, `styles.css` e `redesign.css`. Os arquivos de resultado registram 33 verificações de UI, 23 de fluxos, 70 de usabilidade, 19 de Kanban e 183 testes unitários aprovados, sem erros nem chamadas de rede nas suítes de navegador. Esses resultados foram inspecionados, não reexecutados por este revisor. O responsável informa hooks ativos sem avisos.

As capturas comprovam composição, legibilidade visual e estados presentes. A análise de código confirma foco visível, seleção, caret e scrollbars tematizados, transições, destaque de destino e tratamento de reduced-motion; não substitui observar duração e fluidez em execução. Não foi usado navegador nesta revisão. Não há certificação global de WCAG, teste de todos os navegadores ou aprovação de dispositivos móveis. Nenhum CRM original, arquivo de ambiente ou dado real foi consultado.

## 5. Qualidade final

O acabamento é consistente com uma ferramenta de operação: controles reconhecíveis, verde com função clara, leitura ordenada e densidade sustentada nos dois tamanhos. A aproximação à referência é visível sem comprometer conversa, evidência e histórico. O efeito visual mais forte está no contraste do grafite com o verde e na confirmação da ação do usuário.

Preservar a hierarquia compartilhada entre temas, o aviso de demonstração, a alternativa `Mover` por teclado e a confirmação com histórico ao finalizar a documentação.
