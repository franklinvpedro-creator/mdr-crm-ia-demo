# Automações de aquisição: progresso
Autor: Pedro

Worktree: `.claude/worktrees/automacoes`, branch `automacoes`, a partir de `bf7a953`. Sem push e sem merge.
Prompt: `docs/PROMPT-CLAUDE-CODE-AUTOMACOES.md`. Plano aprovado em 13/11/2026.

## Base (antes de mexer)
- `npm test`: 13 arquivos, 295 testes, todos passando.
- `npm run build`: ok.

## Checklist
- [x] Passo 0: `.gitignore` com `.claude/worktrees/`, commit só do `.gitignore` e do prompt, worktree criado, base verde.
- [x] Fase 1: origem automática e eventos pro Meta (`src/regras/origem.ts`, `src/dados/origem-extra.json`, `PainelAquisicao.tsx`, origem obrigatória na importação)
- [x] Fase 2: lead respondido em 5 minutos (`src/regras/resposta5min.ts`, `src/dados/novos-agora.json`, sugestão na Conversa, badge na Prospecção, lista no Painel, topo da fila)
- [x] Fase 3: comentário vira DM, sem IA (`src/regras/instagram.ts`, `src/dados/instagram.json`, tela `Instagram.tsx` com "Simular formulário")
- [x] Fase 4: quentes do Insta (`src/regras/quentes-insta.ts`, lista na Prospecção, motivo nos sinais de compra)
- [x] Fase 5: call, lembrete e agenda (`src/regras/agenda.ts`, `AgendaCalls.tsx` na Prospecção, "Reagendar" na Conversa, `src/dados/agenda-extra.json`)
- [x] Fase 6: base parada (`src/regras/reativacao.ts`, `templates-whatsapp.json`, `brevo.json`, `BaseParada.tsx` na Prospecção)
- [x] Fase 7: post que bombou vira anúncio (`src/regras/conteudo.ts`, `src/dados/conteudo.json`, tela `Conteudo.tsx`)
- [x] Fase 8: biblioteca de objeções (`src/regras/objecoes-calls.ts`, 3 transcrições em `src/dados/transcricoes/`, aba em Scripts, 8 perguntas no checklist antes da call)
- [x] Fase 9 (liberada pelo Pedro): indicação com código (`indicacao.ts`, `embaixadores.json`, tela `Indicacoes.tsx`) e Raio-X automático (`raiox.ts`, `raiox.json`, bloco `RaioXPerfil.tsx` na tela Instagram)

## Decisões
1. **Worktree a partir do último commit.** `EnterWorktree` por nome tentaria partir de `origin/main`, que não existe; o worktree foi criado com `git worktree add ... HEAD` (bf7a953). Não leva as mudanças pendentes do Codex.
2. **Conversão da origem antiga.** Direct (social seller) → Instagram orgânico (sub "Direct social seller"); WhatsApp API → WhatsApp; Mesa Redonda → Mesa. **Raio-X → "Revisar origem"**, porque pode ter vindo de anúncio ou do orgânico. O texto antigo fica em `sub_origem`.
3. **`ORIGENS` em `config.ts` virou a lista fechada** (mais "Revisar origem" no fim, só para filtro e Painel). `ORIGENS_V2` é a lista sem ela.
4. **Prioridade da regra.** Anúncio vence tudo (UTM paga, `ad_id`, comentário em anúncio), depois comentário em post, reel ou live, depois `ref`, por fim a origem da lista. Assim tráfego nunca vira orgânico, nem quando o lead também tem `ref=bio`.
5. **UTM paga** = `medium` pago (paid, cpc, ppc, cpm, paid_social, ads) ou `source` de anúncio (meta_ads, google_ads e afins). UTM orgânica sozinha não define origem.
6. **Importação de lista.** A SDR escolhe a origem da lista (obrigatório; sem ela, não importa). Se a linha do CSV traz uma origem da lista fechada, ela vale para aquela linha; o nome da lista vai em `sub_origem`.
7. **Campos de aquisição dos leads fictícios** (UTM, `ad_id`, `ref`, @, `opt_in`) ficam em `src/dados/origem-extra.json`, mesclado em `src/dados/index.ts`. `leads.json` não mudou.
8. **Eventos pro Meta.** Qualificado = primeira entrada em Qualificação (Lead); Call marcada = primeiro evento de agenda (Schedule); Venda = primeiro pagamento, com a soma dos pagamentos (Purchase). Id = lead + tipo.
9. **Painel.** O bloco novo (`PainelAquisicao`) fica abaixo do Painel, num componente à parte, para não conflitar com o visual que o Codex está refazendo em `Painel.tsx`.
10. **Dois leads novos** (L-0061, 3 min; L-0062, 7 min) entram por `src/dados/novos-agora.json`. A base passou de 60 para 62 leads; três testes antigos que contavam 60 foram atualizados para 62 (`motor.test.ts`, `diagnostico.test.ts`), sem mudar o que verificam.
11. **"Lead novo" = sem primeiro contato da SDR**, não a etapa Novo: formulário dentro do critério já leva o lead a Qualificação antes da primeira mensagem.
12. **Rascunho.** Usa `semana` (dor) e o campo novo opcional `desejo` do formulário; o faturamento fica de fora de propósito. Entra como primeira resposta sugerida (`respostas()` em `inbox.ts`); a SDR edita e registra.
13. **Badge do alerta** fica no item Prospecção (onde a fila do dia mora), com rótulo acessível próprio. A lista com SDR e tempo fica no Painel.
14. **DM sem repetição.** Além de 1 DM por comentário, a mesma pessoa não recebe uma segunda DM na mesma publicação (ex.: comentou RAIOX duas vezes). Motivo mostrado: "já recebeu DM".
15. **Prazo de 7 dias** conta a partir do comentário, não da publicação. Em live, vale só enquanto `encerrada_em` está vazio ou no futuro.
16. **Palavra-chave** é palavra inteira, sem diferenciar maiúsculas e acentos; "raio-x" e "raio x" contam como RAIOX.
17. **Comentário ligado ao lead pelo @**: se o @ já é lead, o status mostra "Virou lead" com a origem. "Simular formulário" cria o lead (com Desfazer) usando a origem da publicação: anúncio → Tráfego com `ad_id`, post e reel → Instagram orgânico, live → MDR Talk.
18. **Link do formulário fictício** (`formulario.mdr.exemplo`), nunca aberto pela demonstração.
19. **Pontos do Instagram:** comentário em post, reel ou anúncio 2; resposta a story 2; comentário em live 3; DM 3. Um sinal por tipo (o mais recente), só nos últimos 7 dias. Os pontos ordenam a lista; não mudam a regra de "quente" das Conversas.
20. **Junção com `sinaisQuente`:** o sinal mais forte do Instagram entra como um sinal a mais ("Instagram: comentou na live ontem"). Com mais um sinal, o lead pode passar a contar como quente nas Conversas.
21. **Lead da demonstração do reagendamento:** Sílvia Florserra (L-0046), fora dos roteiros da Apresentação. Os eventos (call marcada para sexta 15h e "não vou poder") entram por `src/dados/agenda-extra.json`. As duas calls futuras que já existiam são de leads dos roteiros e não foram tocadas.
22. **Reagendar** propõe o próximo dia útil (sem domingo) no mesmo horário; a SDR clica e o motor cria a call nova com `call_pai`, marcando a anterior como reagendada. O aviso é detectado por regra de texto ("não vou poder", "surgiu um plantão", "dá pra remarcar"); na versão real, a IA da leitura faz isso.
23. **Lembrete que já passou** aparece como "horário passou", não some: mostra que ele existiu.
24. **Agenda** fica dentro da Prospecção (bloco abaixo da fila), com Hoje e Semana.
25. **Segmentos, um por lead, nesta ordem:** no-show; perdido com motivo; sem resposta (Banco, ou contatado sem nenhuma resposta há mais de 72 h); follow-up parado (respondeu, está em Respondido, Qualificação ou Call feita e parou há mais de 48 h). Lead sem primeiro contato fica no alerta de 5 minutos; lead com call marcada fica na agenda.
26. **Template de follow-up parado está "em análise"** de propósito, para mostrar o bloqueio "template não aprovado".
27. **Disparo simulado** guarda só na memória da tela quem já recebeu hoje (1 por dia). Não vira evento no lead, porque nada foi enviado de verdade; na versão real, o evento vem do webhook do WhatsApp.
28. **Reabertura personalizada** é o texto que a SDR usa na conversa (botão "Abrir conversa" leva o texto ao campo). O disparo em massa usa só o template aprovado, que não pode ter texto livre.
29. **Clique no e-mail:** uma tarefa por lead e campanha, mesmo com vários cliques; nunca recriada se já existe. Lead que pediu para parar não vira tarefa.
30. **Pontuação do reel:** (salvos + compartilhamentos + comentários) ÷ alcance × (1 − % que pula nos 3 s). Semana = últimos 7 dias até o relógio.
31. **Alerta não tira do ranking:** promessa (mesma regra `avisoLinguagem` dos scripts) ou "comenta X" (palavra-chave em maiúsculas depois de "comenta"/"comente") ficam marcados "tirar do texto do anúncio". Só terceiro sem autorização sai do ranking.
32. **Frase da Black November** entra como você escreveu. Ela tem superlativos ("melhor negociação", "maior movimento antiplantão do Brasil") que a validação de promessa não pega; a especificação aponta o cuidado com a política de anúncios.
33. **Aprovação** muda o status só na tela ("Aprovado: sobe pausado"), com "Voltar para aprovação". Nada é publicado.
34. **Detecção só na fala do lead** (linhas "Lead:", "Médico:", "Dr.:"); sem marcação de quem fala, lê o texto todo. Uma vez por objeção por call, com o primeiro trecho. Na versão real, a IA classifica e a regra vira conferência.
35. **Transcrições fictícias** em `.txt` (lidas com `?raw`), escritas do zero, cobrindo as 12 objeções em 3 calls (Fechada, Perdida, Remarcada). Calls importadas ficam só na memória da sessão.
36. **Checklist antes da call:** `checklistCall` ganhou o campo `prevencao` (as 8 perguntas com as objeções que evitam), sem mudar os 4 itens. No copiloto, aparece recolhido em "8 perguntas que previnem objeção na call". As 8 perguntas cobrem 11 objeções; a 12ª ("tem alguém que não deu certo?") é prevenida mandando depoimentos autorizados.
37. **Tela Instagram:** a situação da DM e "Já é lead" aparecem em selos separados, para o motivo da recusa nunca sumir (achado pelo teste de fumaça).
38. **Indicações ganhou item próprio no menu**, porque é uma rotina do gestor diferente do Instagram. O Raio-X ficou no fim da tela Instagram, porque é sobre perfil do Instagram.
39. **`ref=raiox` vira Instagram orgânico** (sub "Raio-X"). Acréscimo à regra de origem da fase 1; anúncio continua vencendo. A origem antiga "Raio-X" do seed segue em "Revisar origem", porque ali não se sabe se veio de anúncio.
40. **Ranking de embaixadores** ordena por vendas, calls e leads, e fica na visão do gestor, sem placar público.
41. **Raio-X** é sempre em pontos fortes e oportunidades, sem nota; inclui o cuidado com "antes e depois" (norma de publicidade médica). Embaixadores e perfis são fictícios.

## Interface e prints
- `scripts/testar-automacoes.mjs` passa por cada tela nova (Conversa com rascunho e reagendar, Instagram, Conteúdo, Prospecção com quentes, agenda e base parada, Painel, Biblioteca de objeções), confere que não há erro de console nem requisição de rede e grava `docs/prints/automacoes-*.png`.
- **Não rodou nesta sessão:** o sandbox bloqueia o Chromium do Playwright (`bootstrap_check_in … Permission denied`). Para rodar: `node scripts/testar-automacoes.mjs` fora do sandbox, dentro do worktree. Enquanto isso, `src/test/telas-automacoes.test.ts` renderiza as telas novas no servidor (sem navegador) e confere o conteúdo essencial.

## Testes por fase
| Fase | Testes no total |
| --- | --- |
| Base | 295 |
| Fase 1 | 310 |
| Fase 2 | 318 |
| Fase 3 | 328 |
| Fase 4 | 336 |
| Fase 5 | 344 |
| Fase 6 | 356 |
| Fase 7 | 365 |
| Fase 8 | 390 (inclui 7 testes de fumaça das telas novas) |
| Fase 9 | 398 |
