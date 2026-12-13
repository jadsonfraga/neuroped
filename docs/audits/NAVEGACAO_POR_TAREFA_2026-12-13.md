# Navegação por tarefa — inventário e matriz (2026-12-13)

Base: main `6aac74c1f150d69022ac44f7c4f51fcdbf3cb725` = SHA público servido
(`neuroped.pages.dev/deploy-check.json`, run 2008). Sem mudança de URL, ID,
API ou permissão — só rótulo, descrição e aliases de busca.

| Nome atual | Nome novo | Tarefa que resolve | URL | Onde aparece |
|---|---|---|---|---|
| Agenda & Gestão | Agenda da clínica | Recepção abre o dia da clínica | /agenda | destaques, menu, busca |
| Pacientes / Prontuário | Prontuários | Médico abre o prontuário longitudinal | /pacientes | destaques, menu, busca |
| Amanda | Amanda 60 · Circuito de observação | Assistente inicia o roteiro orientado | /amanda | destaques, menu, busca |
| Avaliar direto | Escolher atividade por idade | Atividade avulsa por idade/objetivo | /avaliar-direto | destaques, menu, busca |
| Por faixa etária | Leitura e ditado | Ditado e leitura por faixa (a tela é essa) | /por-faixa-etaria | destaques, menu, busca |
| Secretaria IA | Contato e lista de espera | Família pede contato **sem reservar horário** | /marcacao | destaques (conexões), busca |
| Laudos | Editor de laudos | Editar laudos (rascunho ≠ revisão ≠ emissão) | /laudo-neuroped | destaques, menu, busca |
| Laudo em um clique | Montar rascunho de laudo | Rascunho para revisão; não é o PDF final | /laudo-um-clique | menu, busca |
| Renderizador | PANT Studio · Gerar PDF | Gerar PDF a partir de Markdown revisado | /renderizador | destaques, menu, busca |
| NeuroAcompanhamento | Acompanhamento | Evolução ao longo do tempo | /neuroacompanhamento | menu, busca |
| Triar sem cadastrar | (sai do menu; rota e busca preservadas) | Mesma FiltroPage em modo efêmero — um ponto principal: /filtro | /filtro-escalas | busca, links legados |
| Social Mind | Social Mind — “Situações sociais” na descrição | Diferenciar de Habilidades Sociais (roteiro de interação), Pragmática (uso no contexto) e Expressões idiomáticas (linguagem figurada) | /social-mind | menu, busca |
| CAA · Vou Falar | CAA · Vou Falar — “recurso de comunicação, não é teste” | Família encontra comunicação alternativa | /caa | menu, busca |

Nomes antigos viram `aliases` do item e entram no texto pesquisado do
CommandPalette e da busca da Home: “Secretaria IA”, “Por faixa etária”,
“Avaliar direto”, “Agenda & Gestão”, “Laudos”, “Renderizador”,
“Laudo em um clique”, “NeuroAcompanhamento”, “Pacientes / Prontuário”.

## Jornadas exercitadas (rota final conferida no catálogo; sem medir tempo)

1. Recepção: menu/destaque “Agenda da clínica” → `/agenda` (1 toque).
2. Assistente: “Amanda 60 · Circuito de observação” → `/amanda`; tarefa
   avulsa: “Escolher atividade por idade” → `/avaliar-direto`.
3. Médico: “Acompanhamento” → `/neuroacompanhamento`; “Montar rascunho de
   laudo” → `/laudo-um-clique`.
4. Família: “CAA · Vou Falar” → `/caa`; “Contato e lista de espera” →
   `/marcacao` (nenhuma reserva de horário é oferecida).
5. Nome antigo na busca: “Secretaria IA” → mesmo item `/marcacao`;
   “Por faixa etária” → `/por-faixa-etaria`.

## Preservado

- Dock móvel intacto (teste `navegacao-refino-abas-static` segue verde com
  os mesmos 4 destinos/nomes curtos).
- Rotas protegidas continuam protegidas (catálogo não altera gates;
  `canRenderClinicalItem`/`isPublicRoute` intocados).
- Arena/localStorage: não reproduzido nesta frente (sem navegador ao vivo);
  nenhuma correção misturada — se reaparecer, PR separado sem afrouxar sandbox.

## Testes

- Novo: `tests/unit/navegacao-por-tarefa-static.test.mjs` (RED antes, GREEN
  depois; ligado em `test:hardening-regressions`).
- Atualizados (caracterização do rótulo): `featured-navigation.test.ts`
  (13/13), `secretaria-marcacao-navigation.test.mjs`,
  `operations-integration-static.test.mjs`.
- `npm run audit:navigation` exit 0 · `npm run check` exit 0 · eslint dos
  arquivos tocados exit 0 · `npm run build:client` exit 0.

## Reversão

Reverter o commit desta PR: rótulos e descrições voltam; aliases são campo
opcional ignorado por versões anteriores. Nenhuma migração, nenhum dado.
