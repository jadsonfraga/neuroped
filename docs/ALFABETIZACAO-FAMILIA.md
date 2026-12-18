# Do som à leitura no Portal da família

Rota: `/#/portal-familia/alfabetizacao`. O restante do Portal, os convites familiares, as permissões, a Amanda e os registros clínicos não mudam. A nova rota é explicitamente pública por conter apenas prática pedagógica. Não coleta identificação, idade ou respostas, não chama API clínica e não grava progresso. O mapa marca participação na visita atual, não rendimento.

## Fontes e adaptação

- **Do-som-a-leitura-NeuroPed.pdf**, 15/12/2026, 36 páginas: as 20 fichas das páginas 7–26 têm uma entrada cada, com mediação das páginas 27–30. A tela inicial adapta os cuidados das páginas 3–6 e a sugestão de anotação em papel das páginas 35–36. As letras móveis substituem uma parte do material de mesa.
- **NeuroPed-30-missoes.pdf**, 15/12/2026, 44 páginas: as 30 missões das páginas 3–32 têm uma entrada cada, incluindo as retomadas 6, 12, 18, 24 e 30. Orientações para o adulto vêm dos roteiros das páginas 35–40. O mapa e o fluxo um dia por vez viraram navegação livre, sem trava de calendário.

`colecoes.json` contém a adaptação revisável e indica página de origem. Não incorpora os PDFs, links privados, ilustrações de terceiros, diários nem formulários. Cartões e peças são complementos, não substitutos da mediação e das ações em papel. Nas rodadas de escuta/ditado, o estímulo fica com o adulto; a tela não antecipa a grafia. Em rodadas de leitura, o texto permanece como material para ler. Os modelos das fichas 5 e 6 só aparecem após ação explícita. A interface não avalia a resposta, não publica resultados e não usa áudio externo. Retomadas são convite de prática, sem interpretação automática.

## Verificações e reversão

- `node --test tests/unit/alfabetizacao-familia-static.test.mjs`: completude, ordem, páginas e guardas da rota.
- `npm run validate:public` e `npm run audit:access`: classificação pública exata e proteção das rotas clínicas.
- `node tests/e2e/alfabetizacao-familia.mjs`: fluxo sem login pelo Portal, tamanhos 320/820/1440, mapas, rodada por teclado, pausa, peças, confirmação de ausência de escrita e recarga.
- Reversão: reverter o PR. Sem migração, dados a restaurar ou alteração de autenticação.
