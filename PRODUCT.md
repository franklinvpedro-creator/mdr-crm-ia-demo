# MDR · CRM com IA de conversa

Autor: Pedro · Atualizado em 13/11/2026

Demonstração local do Médicos de Resultado para liderança, SDRs e desenvolvedores. Mostra como conversas fictícias alimentam a operação comercial: priorizar respostas, abrir evidências, aceitar ou corrigir sugestões, registrar ações e acompanhar o funil e os indicadores. O nome do produto é **MDR**. **Operate** é um modo de trabalho, não uma nova identidade.

## Escopo do produto

As seis áreas são Conversas, Prospecção, Funil de leads, Scripts, Painel de growth e Apresentação. Scripts reúne Biblioteca, Cadências e Playbook. Conversas é a entrada da demonstração; Apresentação reproduz quatro roteiros nessa mesma interface.

Base fictícia: 60 leads, 12 conversas completas, 60 análises pré-escritas, 2 SDRs e 1 gestor inventados, 4 roteiros, 21 scripts e 3 cadências. Sugestões, checklists e reprodução de áudio são simulados. Toda ação comercial afeta apenas a memória da demonstração e se perde ao recarregar ou reiniciar.

## Identidade escolhida

A direção visual vigente foi escolhida explicitamente pelo usuário: seguir [Verdelo](https://demo.codeandchill.store/verdelo/#/budgets) e o vídeo fornecido, sobretudo **fotografia de fundo, animações, gráficos e usabilidade**. Ela substitui a direção visual anterior, preservando o domínio, a identidade MDR e os fluxos do CRM. Não houve escolha entre conceitos novos.

O sistema usa Urbanist, menta, fotografia residencial e vidro contínuo. Os quatro ativos de fotografia da referência estão incorporados localmente, com procedência em [src/assets/verdelo-proveniencia.json](src/assets/verdelo-proveniencia.json). Os tokens implementados estão em [DESIGN.md](DESIGN.md); o catálogo em [.impeccable/design.json](.impeccable/design.json); o contrato em [docs/DIRECAO-VERDELO.md](docs/DIRECAO-VERDELO.md).

Escuro é o padrão já adotado, agora confirmado pela referência; claro é a alternativa. A intensidade inicial de vidro é 50%. Tema e intensidade ficam no navegador, nas chaves `mdr-demo-tema-vidro` e `mdr-demo-vidro`. Não há persistência de dados comerciais. A troca de área é imediata; a entrada visual de 460 ms acompanha o conteúdo e respeita movimento reduzido.

## Limites

Dados 100% fictícios e aviso permanente. Sem login, permissões reais, banco de dados, API, conexão com IA ou WhatsApp. Nenhuma mensagem é enviada; importações e registros existem apenas na memória local. A aplicação empacotada não faz requisições de rede. Não há backend, deploy, publicação pública, CS/mentorados ou entrega mobile. É uma demonstração desktop, não uma versão de produção.
