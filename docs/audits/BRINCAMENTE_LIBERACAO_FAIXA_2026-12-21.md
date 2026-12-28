# BrincaMente — liberação fora da faixa nascia morta (21/12/2026)

## Defeito reproduzido em produção

Na prova sintética da Missão 9,0 (21/12/2026), a equipe liberou "Cadê o
igual?" (`iguais-da-sala`, faixa b08–b11, até 71 meses) para a paciente
sintética de 83 meses. O painel confirmou "liberada em 21/12/2026, 13:05",
mas o portal da família mostrou "Nenhuma brincadeira liberada" — sem a
atividade e sem o formulário de relato — após reload, nova sessão e
atualização do site.

## Causa provada (escrita × leitura)

- Escrita: `POST /api/live/brincamente` gravava em
  `live_brincamente_releases` qualquer atividade do catálogo, sem olhar a
  idade da criança; o painel nem exibia as faixas.
- Leitura: `GET /api/public-brincamente` (exercitado em produção com a
  credencial sintética) respondeu `ageMonths: 83` e
  `releasedIds: ["iguais-da-sala"]` — o vínculo clínica/paciente estava
  certo; a página então aplica `releasedBrincaActivities(83, …)`, que
  exclui a atividade (faixa até b11 = 71 meses), e o POST do relato da
  família revalida a mesma faixa no servidor. A liberação era uma carta
  morta por construção: escrita e leitura usavam predicados diferentes.

## Correção (predicado único, na escrita)

- `functions/api/live/brincamente.ts`: o POST de liberação calcula a idade
  da criança do perfil do prontuário (mesma fonte do lado da família) e
  recusa — 400, mensagem nomeando as atividades — qualquer item fora da
  faixa, de forma atômica (nada é gravado). Sem data de nascimento, a
  liberação também é recusada (a família não veria nada). O GET de
  liberações passa a expor `ageMonths`.
- `BrincaMentePanel`: mostra a idade da criança, a faixa sugerida de cada
  brincadeira, desabilita "Liberar" fora da faixa e sinaliza liberação
  ativa que ficou fora da faixa ("a família não vê esta brincadeira"),
  para a equipe revogar sabendo.
- O lado da família não mudou: a revalidação de faixa no servidor
  permanece como defesa (cobre liberações legadas e a criança que passa
  da faixa depois da liberação). Nenhuma regra clínica mudou: sem escore,
  sem classificação; a faixa continua sendo a sugestão de disponibilidade
  já documentada — agora aplicada no mesmo ponto em que a decisão humana
  é registrada.

## Provas

- Novo `tests/unit/brincamente-release-band.test.ts`: reproduz o cenário
  de produção (83 meses × "Cadê o igual?") — na base, a liberação saía
  201; com a correção, 400 sem gravar linha. Cobre ainda pedido misto
  (atômico), criança sem nascimento, e o caminho íntegro dentro da faixa
  (libera → família vê → relato 201).
- `tests/unit/brincamente-api.test.ts`: a liberação fora da faixa via API
  que o teste esperava como sucesso passou a ser esperada como recusa; a
  linha fora da faixa usada para provar a revalidação da família é
  inserida direto no banco, simulando liberação legada (a de produção).
- `npm run test:brincamente`, `npm run check` e `npm run build:client`
  verdes.

## Reversão

Reverter esta PR restaura o comportamento anterior (liberação aceita fora
da faixa). Nenhuma migração nova; liberações já gravadas não são tocadas —
a de produção (sintética, fora da faixa) deve ser revogada pela equipe no
painel, que agora a sinaliza.
