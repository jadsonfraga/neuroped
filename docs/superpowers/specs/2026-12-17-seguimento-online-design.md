# Seguimento Online dos pais — design (MVP)

Data: 2026-12-17 · Ordem do usuário: "Crie uma ferramenta pro app NeuroPed que
permita aos pais fazer o seguimento online diretamente pelo app e não pelo
WhatsApp como é hoje."

## Problema

Hoje o seguimento entre consultas chega à clínica por WhatsApp: texto livre,
sem estrutura, sem vínculo organizado ao prontuário e fácil de perder. Os pais
já usam o app (Portal da Família); falta um canal estruturado, dentro do app,
para relatar como a criança está entre uma consulta e outra.

## Usuários

- **Pais/responsáveis**: celular, pouco tempo, linguagem simples. Recebem da
  recepção um acesso individual por criança (link + código), como já acontece
  nos combinados pós-consulta (`live_followup_agreements`).
- **Médico/recepção (logados)**: configuram o seguimento por criança e leem as
  respostas no prontuário, como material de anamnese/seguimento.

## Escopo do MVP

1. **Programa de seguimento por criança** (lado profissional): ativar/pausar/
   revogar, frequência semanal ou quinzenal, diário de crises ligado/desligado,
   acesso da família por token + código (mesmo esquema de prova dos combinados:
   `id.secret` + código de 16 hex, blind index, respostas criptografadas).
2. **Check-in dos pais** (página pública mobile-first `/seguimento-online`):
   um envio por período, com os domínios:
   - Sono — como dormiu (bem / mais ou menos / mal) + observação curta opcional;
   - Comportamento e humor — como esteve (bem / mais ou menos / difícil) + observação curta opcional;
   - Medicação — tomou como orientado (sim / esqueceu alguma dose / não tomou),
     quantidade de doses esquecidas quando houver, efeito percebido diferente (sim/não) + qual, em texto curto;
   - Linguagem e escola — como foi na escola/comunicação (bem / mais ou menos / difícil) + observação curta opcional;
   - Crises (só quando o diário estiver ligado no programa) — houve crise (sim/não),
     quantas, duração aproximada em texto curto;
   - Observações livres — texto até 1000 caracteres.
   Consentimento explícito para enviar. Confirmação de envio ao final.
   **Aviso fixo e visível**: este canal não é para urgências; em urgência,
   procurar atendimento imediato / ligar para a clínica.
   Lembrete é só exibição no app: a página mostra a próxima data prevista.
3. **Painel profissional** (no prontuário, ao lado dos Combinados):
   configuração do programa, link/código para a recepção entregar à família,
   linha do tempo dos check-ins por criança com as respostas por domínio e
   **destaques objetivos** extraídos do relato (doses esquecidas > 0; efeito
   diferente relatado; crise registrada) — sem escore, sem classificação,
   sem diagnóstico automático. Marcar check-in como visto.

## Fora de escopo (nesta rodada)

- Notificação por WhatsApp/e-mail/push (lembrete é só exibição no app).
- Cadastro público aberto, login de pais com senha, autoagendamento.
- Resposta do médico dentro do canal (o médico lê; retorno é na consulta ou
  pelos canais atuais da clínica).
- Escalas validadas, escores, cortes, interpretação automática do relato.
- Merge/deploy: entrega é branch + PR + prévia sintética.

## Abordagens consideradas

- **A — Estender os combinados (`live_followup_agreements`)**: reaproveita
  tabela e fluxo, mas o combinado é pergunta única com prazo único; seguimento
  periódico com 6 domínios e frequência não cabe sem deformar o modelo e
  arriscar regressão numa frente já no ar. Rejeitada.
- **B — Módulo novo seguindo o mesmo padrão (escolhida)**: tabelas novas
  (`live_followup_programs`, `live_followup_checkins`), mesmo esquema de
  acesso/criptografia/auditoria/flag dos combinados, funções novas em
  `functions/api/public-followup-checkin.ts` e
  `functions/api/live/followup-checkin-programs.ts`, lógica pura testável em
  `shared/followup-checkin.ts`. Aditivo, sem tocar no que existe.
- **C — Só frontend com dados locais**: não persiste entre dispositivos nem
  chega ao prontuário; não resolve o problema. Rejeitada.

## Dados e privacidade (LGPD)

- Respostas clínicas só criptografadas (`encryptClinicalJson`, contexto por
  programa/check-in); o banco guarda metadados mínimos (datas, status,
  frequência). Nada de texto clínico em claro no D1 — mesmo padrão dos
  combinados, coberto por teste que varre a tabela crua.
- Acesso dos pais: token opaco + código, prova por blind index; revogação e
  renovação pelo painel profissional; anti-enumeração com respostas
  consistentes (410 genérico), como em `public-followup.ts`.
- Tenant no predicado SQL final de toda leitura/mutação (regra do AGENTS.md).
- Flag própria `FOLLOWUP_CHECKIN_ENABLED` (fail-closed, 503 sem a flag ou sem
  a configuração clínica), separada da flag dos combinados.
- Prévia e testes apenas com dados sintéticos fictícios.

## Riscos

- **Virar canal de urgência** → aviso fixo na página dos pais + texto de
  confirmação repetindo que urgência não é por ali.
- **Conteúdo clínico das perguntas** → perguntas neutras e descritivas,
  limitadas aos domínios pedidos pelo usuário; qualquer aprofundamento
  clínico é pendência registrada para decisão dele (ver plano).
- **Acesso por código compartilhado indevidamente** → código + segredo,
  revogável, um programa por criança; recepção pode renovar o acesso.
- **Frequência virar cobrança** → sem notificação externa nesta rodada; a
  página apenas informa a próxima data prevista.

## Sucesso

Pais de uma criança fictícia completam o check-in em poucos minutos no
celular; o médico vê no prontuário a linha do tempo com destaques objetivos;
nenhum teste existente regride; CI da PR verde; sem merge/deploy nesta rodada.
