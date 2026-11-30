# Leitura do CRM MDR

Autor: Pedro

## Escopo e evidência

Pasta consultada, exclusivamente por leitura: uma cópia local do código do CRM (`cssystem-master`). É uma cópia de código sem diretório `.git`: `git status --short` e `git rev-parse --show-toplevel` retornaram `fatal: not a git repository`. Não se pode apresentar um status limpo fictício. O manifesto `crm-antes.json` guarda somente tamanho, modo e mtime dos 1.628 arquivos; `npm run verificar:crm` compara esse estado no fim. Nenhum `.env`, chave, senha, seed, fixture, export ou dump foi aberto. Nenhum código do CRM foi executado e nenhum banco foi consultado neste trabalho. Tipos e existência abaixo são evidências de código, não uma inspeção do banco em produção.

## Stack e bibliotecas

`package.json`: Next.js 15.5.27, React 18, TypeScript 5.6, Tailwind 3.4, shadcn/ui (configuração `components.json`, base zinc, variáveis CSS), Radix UI, Lucide 0.462, Recharts 2.15, React Hook Form, Zod 3, Zustand, date-fns, Framer Motion, dnd-kit e hello-pangea/dnd. Há clientes Supabase, pg e rotas Next para serviços. O MVP reutiliza React 18, Tailwind 3, Radix Dialog, Lucide e Recharts; Vite substitui Next para gerar um artefato offline. Nenhum cliente de banco é importado.

## Identidade visual copiada como valores, não como arquivos

Fontes em `src/app/globals.css`: corpo Space Grotesk 400, títulos compactos Michroma, números/medidas JetBrains Mono. O CRM importa fontes do Google; o MVP usa os mesmos arquivos de famílias via pacotes locais, incorporados ao HTML.

| Token Command Center | Valor no CRM |
|---|---|
| Fundo profundo | `#050d09` |
| Fundo de tela | `#071510` |
| Painel | `#0A1D14` |
| Borda / borda forte | `rgba(201,169,97,0.14)` / `rgba(201,169,97,0.24)` |
| Verde principal / secundário / terceiro | `#5CFF9D` / `#00A86B` / `#0E8A54` |
| Dourado | `#C9A961` |
| Texto | `#F5EFD8` |
| Texto secundário / terciário | `rgba(245,239,216,0.55)` / `rgba(245,239,216,0.35)` |
| Sombra painel | `0 8px 32px rgba(0,0,0,0.4)` |
| Brilho legado | `0 0 24px rgba(92,255,157,0.35)` |
| Raio global shadcn | `1rem`, médio menos 2px, pequeno menos 4px |
| Painel | raio 16px; padding 20px; borda 1px |

Há um segundo conjunto legado no mesmo CSS: fundo `#0A0B14`, superfície `#12131C`, elevado `#1A1B26`, texto `#E8EAF0`, secundário `#8A8FA3`, primário `#10B981`. Isso explica a mistura de grafite e verde entre telas. O MVP escolhe o Command Center explicitamente, com uma expansão clara, não uma nova marca.

`src/contexts/theme-context.tsx` já inicia `light`, salva `cs-theme` e usa `data-theme`. Porém `:root` e `.dark` em globals.css têm tokens escuros, e o body usa `--bg-page` escuro. O MVP corrige isso com duas paletas no mesmo `src/tema.css`: claro branco/cinza, verde escuro para texto/botão; escuro com os fundos verdes existentes, texto secundário opaco mais legível. Textos de 8.5–10px observados em `/kanban` não são reproduzidos: mínimo funcional 12px, corpo 14px, mantendo proporções e identidade.

## Componentes e telas

- `src/components/ModularSidebar.tsx`: navegação por módulos, Lucide, Gestão de Leads → Central de Leads / Funil de Vendas / Funis Comerciais / CRM · Análise. Item ativo com destaque verde e borda dourada.
- `src/app/globals.css` `.cs-panel`, `.cs-panel-head`: painéis arredondados, títulos pequenos e separadores; selos compactos; foco esmeralda.
- `src/components/ui/*`: botões, Badge, Dialog, Input, Select, Tabs, Tooltip (padrão shadcn/Radix).
- `src/app/leads/page.tsx`: filtros por origem/status/data, tabela, detalhes, edição e métricas.
- `src/app/funil/page.tsx`: funil de leads. `/kanban` é quadro de TAREFAS, não o funil comercial.
- `src/components/crm-pipeline.tsx`: outro pipeline para contatos das clínicas, com etapas diferentes e DnD. Não confundir com o comercial da MDR.
- Marca: o código usa marca configurável via `useClubBrand`/seletor de organização. O MVP recria o lockup textual Médicos de Resultado / MDR, sem copiar ativos, fotos ou dados de marca configurados em produção.

## Etapas e listas existentes

Fonte canônica: `src/lib/lead-stages.ts` (o comentário fala em 8, mas a lista contém 11): Contatado, Respondido, Qualificação, Desqualificado, Agendado, Reagendados, Follow-up, Perdido, Vendido, No-show, Churn. `churnzinho` fica fora. Mapeamentos legados: novo/contactado → contatado; qualificado → qualificacao; call_agendada → agendado; proposta_enviada/confirmado → follow_up; vazado → perdido.

Equivalência aplicada no MVP: Respondeu → Respondido; Qualificado → Qualificação; Call marcada → Agendado; Venda → Vendido. Novo fica separado, pois ainda não houve contato (mesma distinção já feita por `src/lib/crm-analise.ts`). Call feita é nova etapa explícita; Follow-up não prova que a call ocorreu. Reagendamento é evento/ligação entre calls, sem apagar o no-show anterior. Churn é pós-venda e está fora do escopo. Agora não, Banco e Não contatar são saídas explícitas do MVP.

`src/components/call-status-control.tsx` grava em `calendar_events.call_status`: agendada, realizada, no_show, vendida, nao_vendida, aguardando_resposta. Não é o mesmo vocabulário de `leads.status` (`no-show`). O controle tem `sale_value`, `result_notes`, `updated_at`. O MVP separa comparecimento de venda e acrescenta reagendada/cancelada como estados necessários ao exemplo.

Origens não têm lista fechada única no código: edição aceita valores e a tela deriva filtros dos leads; `src/lib/canal-lead.ts` padroniza Link da Bio, ManyChat, Tráfego Pago, WhatsApp, E-mail e outros sources. O MVP usa a lista fechada do briefing, com mapeamento a revisar na integração. Motivo `motivo_nao_fechou` aparece no contrato de `LeadCRM`, sem enum único comprovado; a lista fechada de oito motivos é do MVP.

## Modelo de dados observado

| Entidade | Campos e tipos observados | Fonte / observação |
|---|---|---|
| leads | id, nome_completo, status, created_at, updated_at: string; email, telefone, origem: string/null; data_primeiro_contato: string; status_updated_at, next_followup_date: string/null; valor_vendido, valor_arrecadado: number/null; sdr_id, closer_id, mentorado_indicador_id: string/null | `src/components/edit-lead-form.tsx`, Lead. UUID/timestamptz não comprovados por esse TS |
| leads, métricas | origem_detalhada, utm_source/medium/campaign, campanha_origem, motivo_nao_fechou, objecoes_principais; datas de atribuição SDR/closer; valores number/string/null | `src/lib/crm-analise.ts`. Colunas opcionais: tela tem fallback quando ausentes |
| lead_historico | id, lead_id, campo, valor_novo, valor_anterior, created_at | `/crm/analise/page.tsx` consulta campo=status. Histórico já existe |
| lead_funil_movimentos | id, lead_id, etapa_destino_id, created_at | Mesmo arquivo. Histórico de funis já existe |
| lead_interactions | id UUID, lead_id UUID, interaction_type varchar(50), interaction_date timestamptz, notes/outcome/next_action text, created_by UUID, created_at timestamptz | Migração `20240209_lead_qualification_system.sql`: FK aponta a lead_qualifications, NÃO a leads. Não reutilizar cegamente |
| lead_anotacoes | lead_id, autor_id, autor_nome, autor_papel, origem, texto, created_at | `src/components/lead-timeline.tsx`, com ligacao/whatsapp/email/reuniao/instagram/nota_livre/sistema |
| calendar_events | id, lead_id, sdr_id, closer_id, start_datetime, call_status, created_at, cancelled_at | `EventoAgenda` em crm-analise.ts; strings/null |
| call_transcripts | registros de transcrição/análise de call | `src/app/admin/calls-vendas/historico/page.tsx`; não comprova captura de telefonia WhatsApp |
| lead_noshow_eventos | id UUID, lead_id UUID, organization_id UUID, status_anterior text, created_at timestamptz | Migração `20260715_lead_noshow_eventos.sql`; evento preservado após reagendar |
| closers | id, nome, tipo_closer, ativo, tambem_closer | Consumido por crm-analise.ts e edit-lead-form.tsx; SDR e closer já têm atribuição |
| Venda | leads.valor_vendido, valor_arrecadado, valor_arrecadado_call, data_venda; calendar_events.sale_value | Formulário diz arrecadado geral derivado de dividas. MVP não presume pagamento só por status vendido |
| lead_bant | lead_id, ia_perfil JSONB, ia_atualizado_em timestamptz, ia_msgs integer, ia_ultima_msg timestamptz | Migração `20261029_lead_bant_ia.sql`. Perfil e evidências já existem |

Os nomes sugeridos `lead_status`/`call_status` não devem ser tratados como enums universais: o lead usa `status`. `sales_calls` não foi tomado como fonte canônica porque a agenda lida neste recorte usa `calendar_events`. Esta leitura não garante sincronismo entre a cópia e produção.

## WhatsApp, áudio e ligação

`src/lib/lead-perfil-ia.ts` lê `wa_contacts(id, phone_number, organization_id)` e `whatsapp_instances(id, responsible_user_id, organization_id)`. Restringe às instâncias da equipe (sem responsible_user_id) para excluir conversas de pacientes das clínicas. Em `wa_messages`, lê id, contact_id, instance_id, direction, body, content_type, wa_timestamp. `inbound` é lead, restante é SDR. O filtro atual só aceita body textual não vazio; não há prova nesse caminho de transcrição automática de áudio.

Há armazenamento legado `whatsapp_messages`: id, from_number, to_number, message_body, timestamp (number no TS), is_from_me boolean, contact_name, contact_number, message_id. Não confundir com wa_messages. `src/app/whatsapp/page.tsx` grava PTT com MediaRecorder, mídia webm/ogg e player de áudio. Isso não prova armazenamento de transcrição ou eventos de chamada com duração. O MVP acrescenta evento normalizado com canal/direção/autor, áudio transcrito, confiança da transcrição e evento de ligação atendida/não atendida + duração. São contratos propostos, com adaptador a confirmar pelo dev no backend real.

Perfil IA existente: `lead-perfil-ia.ts` extrai especialidade, local, faturamento, dores, desejos, objeções, decisores, BANT e evidências; valida trechos e preserva BANT manual. O MVP amplia para sugestões com aprovação, qualidade de conversa, agendamento da análise e precedência campo a campo da SDR.

## Formulário BANT

`src/app/forms/[slug]/page.tsx` usa `form_templates` e `form_submissions`. Rascunho: form_id, organization_id, session_id, is_completed=false, data JSON com `_current_step` e template_slug, metadata, user_agent e updated_at. Fila serializa gravações; sessionStorage preserva ID, evitando duplicação. O contato completo dispara capture-lead; a conclusão salva lead_id, data e metadata com score, temperatura, closer_id e disqualified. O ramo de qualificação tem bug conceitual para este MVP: data_primeiro_contato pode ser preenchida na criação do formulário, antes de contato real. No MVP só mensagem/ligação SDR grava esse horário.

O formulário médico de cinco etapas do briefing não coleta decisor. Faturamento não equivale a orçamento disponível. No MVP orçamento só é validado se a conversa o disser; respostas do formulário ficam separadas das evidências de conversa.

## Decisões para a construção

1. Recriar componentes, sem copiar arquivos inteiros.
2. Usar somente 60 leads sintéticos, dois nomes SDR inventados e um gestor inventado.
3. Reaproveitar conceitos existentes; não propor sdr_id, histórico ou perfil IA como se não existissem.
4. Motor puro offline, sem Supabase, pg, SDK de WhatsApp ou API no bundle.
5. Relógio fixo e métricas derivadas de eventos, com denominadores explícitos.
6. Conflito do cenário 3: a IA pode levantar Desqualificado, mas a aceitação permanece bloqueada até a SDR registrar uma tentativa de requalificação, conforme a regra 3.2. Não aprovar descarte automático.

## Escopo atual da demonstração

A aba Apresentação do protótipo foi removida. Essa alteração não muda o levantamento do CRM descrito neste documento. Nenhuma nova leitura do CRM foi necessária.
