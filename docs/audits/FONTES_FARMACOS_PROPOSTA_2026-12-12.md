# Proposta de fonte por fármaco — para aprovação do médico

Refere-se ao ponto aberto 4 de `AUDITORIA_FARMACOS_CALCULADORA_2026-12-12.md` ("Fonte bibliográfica por fármaco não está registrada").

Situação: **proposta, não aprovada**. Nenhum valor da calculadora foi alterado. Nenhuma linha abaixo vale como fonte registrada até o Dr. Jadson Fraga (CRM-PE 25227, RQE 17756) aprovar ou trocar.

## O que esta lista é e o que não é

- **Fato:** cada link abaixo abre o rótulo oficial publicado no DailyMed (National Library of Medicine, EUA), que reproduz a bula aprovada ou registrada na FDA. Os links foram localizados em 12/12/2026 por busca restrita a dailymed.nlm.nih.gov.
- **Fato:** não consegui abrir o Bulário Eletrônico da ANVISA nem a Lista de Medicamentos de Referência (gov.br) a partir do ambiente de trabalho. Por isso a bula brasileira de cada fármaco ficou como "a confirmar".
- **Inferência:** o rótulo da FDA serve como "equivalente oficial" verificável, mas não substitui a bula ANVISA. Indicação, faixa etária aprovada, apresentação e concentração podem ser diferentes no Brasil.
- **Recomendação:** para cada linha, preferir a bula ANVISA do medicamento de referência; usar o rótulo FDA como segunda fonte ou quando a bula brasileira não cobrir a faixa pediátrica.
- Nenhuma dose, escala, escore ou referência foi criada aqui. As observações dizem só o que o próprio rótulo é (produto, fabricante quando visível no título) e onde ele não cobre a indicação da base.

Coerência com o que já existe: `client/src/data/doses/referencias-dose.json` (gerado em 16/10/2026, ainda sem validação médica) já usa os mesmos rótulos desta lista para levetiracetam, atomoxetina e carbamazepina, e o `npm run verify:doses-sources` confere esses trechos na openFDA.

Formato do link: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=<setid>`.

## Lista

| # | Fármaco | Rótulo FDA (DailyMed) | setid | Observação | Bula ANVISA |
| --- | --- | --- | --- | --- | --- |
| 1 | Risperidona | RISPERDAL | [7e117c7e-02fc-4343-92a1-230061dfc5e0](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=7e117c7e-02fc-4343-92a1-230061dfc5e0) | — | a confirmar |
| 2 | Aripiprazol | ABILIFY | [c040bd1d-45b7-49f2-93ea-aed7220b30ac](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c040bd1d-45b7-49f2-93ea-aed7220b30ac) | — | a confirmar |
| 3 | Metilfenidato | RITALIN | [c0bf0835-6a2f-4067-a158-8b86c4b0668a](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c0bf0835-6a2f-4067-a158-8b86c4b0668a) | — | a confirmar |
| 4 | Lisdexanfetamina | VYVANSE | [704e4378-ca83-445c-8b45-3cfa51c1ecad](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=704e4378-ca83-445c-8b45-3cfa51c1ecad) | — | a confirmar |
| 5 | Clonidina | KAPVAY (liberação prolongada) | [aa7700e2-ae5d-44c4-a609-76de19c705a7](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=aa7700e2-ae5d-44c4-a609-76de19c705a7) | O rótulo da clonidina de liberação imediata (CATAPRES, [d7f569dc-6bed-42dc-9bec-940a9e6b090d](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d7f569dc-6bed-42dc-9bec-940a9e6b090d)) é de hipertensão. O KAPVAY é de liberação prolongada; a base usa 8/8h ou 12/12h. Escolher qual vale. | a confirmar |
| 6 | Guanfacina | INTUNIV | [1bb3fac5-11e8-4d1c-a5e4-2520abcdeb47](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=1bb3fac5-11e8-4d1c-a5e4-2520abcdeb47) | — | a confirmar |
| 7 | Atomoxetina | STRATTERA | [309de576-c318-404a-bc15-660c2b1876fb](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=309de576-c318-404a-bc15-660c2b1876fb) | — | a confirmar |
| 8 | Sertralina | ZOLOFT (comprimido e solução) | [fda754f6-d0f3-4dce-a17a-927d64f912f7](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=fda754f6-d0f3-4dce-a17a-927d64f912f7) | — | a confirmar |
| 9 | Fluoxetina | PROZAC | [c88f33ed-6dfb-4c5e-bc01-d8e36dd97299](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c88f33ed-6dfb-4c5e-bc01-d8e36dd97299) | — | a confirmar |
| 10 | Carbamazepina | TEGRETOL | [8d409411-aa9f-4f3a-a52c-fbcb0c3ec053](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=8d409411-aa9f-4f3a-a52c-fbcb0c3ec053) | — | a confirmar |
| 11 | Valproato de sódio | DEPAKENE (ácido valproico) | [6b4331f5-4475-417a-6a9d-09c2f8334235](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6b4331f5-4475-417a-6a9d-09c2f8334235) | Este rótulo é de ácido valproico. O repositório já cita, em `referencias-dose.json`, o DEPAKOTE SPRINKLES (divalproato de sódio), [4619aff4-0f80-444f-858d-42e4137aa809](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4619aff4-0f80-444f-858d-42e4137aa809). Liga-se ao ponto aberto 2 (sal da concentração 57,6 mg/mL, alertas). | a confirmar |
| 12 | Lamotrigina | LAMICTAL | [d7e3572d-56fe-4727-2bb4-013ccca22678](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d7e3572d-56fe-4727-2bb4-013ccca22678) | — | a confirmar |
| 13 | Levetiracetam | KEPPRA (comprimido e solução) | [3ca9df05-a506-4ec8-a4fe-320f1219ab21](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=3ca9df05-a506-4ec8-a4fe-320f1219ab21) | — | a confirmar |
| 14 | Topiramato | TOPAMAX | [21628112-0c47-11df-95b3-498d55d89593](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=21628112-0c47-11df-95b3-498d55d89593) | — | a confirmar |
| 15 | Clobazam | ONFI | [de03bd69-2dca-459c-93b4-541fd3e9571c](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=de03bd69-2dca-459c-93b4-541fd3e9571c) | — | a confirmar |
| 16 | Melatonina | sem rótulo de medicamento aprovado | — | As entradas de melatonina no DailyMed não são rótulos de medicamento aprovado e não servem de referência de dose. | a confirmar |
| 17 | Oxcarbazepina | TRILEPTAL | [4c5c86c8-ab7f-4fcf-bc1b-5a0b1fd0691b](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4c5c86c8-ab7f-4fcf-bc1b-5a0b1fd0691b) | — | a confirmar |
| 18 | Fenobarbital | fenobarbital comprimido (genérico) | [8f02e85a-6dca-467d-b2bf-ab2f9fa9ef3b](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=8f02e85a-6dca-467d-b2bf-ab2f9fa9ef3b) | O fenobarbital oral é vendido nos EUA sem aprovação formal da FDA; o rótulo existe, mas não equivale a uma bula aprovada. Preferir a bula ANVISA. | a confirmar |
| 19 | Clonazepam | KLONOPIN | [cfa0d79a-843c-4b88-95a1-e9511d649ca1](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=cfa0d79a-843c-4b88-95a1-e9511d649ca1) | O rótulo é de comprimido; a base usa gotas (0,1 mg/gota). | a confirmar |
| 20 | Imipramina | TOFRANIL | [e6aba45c-9e3c-4d14-82ce-fda3ba771fe1](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=e6aba45c-9e3c-4d14-82ce-fda3ba771fe1) | Liga-se ao ponto aberto 3. | a confirmar |
| 21 | Amitriptilina | amitriptilina comprimido (genérico) | [16364b31-4b8b-481a-a553-e8974c0e557c](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=16364b31-4b8b-481a-a553-e8974c0e557c) | Não encontrei rótulo de marca ativo. Liga-se ao ponto aberto 3. | a confirmar |
| 22 | Olanzapina | ZYPREXA | [b418946a-1ab4-4d89-a012-d94fc361a3c4](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b418946a-1ab4-4d89-a012-d94fc361a3c4) | — | a confirmar |
| 23 | Quetiapina | SEROQUEL | [0584dda8-bc3c-48fe-1a90-79608f78e8a0](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0584dda8-bc3c-48fe-1a90-79608f78e8a0) | — | a confirmar |
| 24 | Haloperidol | haloperidol comprimido (genérico) | [c559b0b0-4087-d12a-e718-c18ccb6811e6](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c559b0b0-4087-d12a-e718-c18ccb6811e6) | — | a confirmar |
| 25 | Periciazina | sem rótulo FDA | — | A busca no DailyMed não encontrou periciazina. | a confirmar |
| 26 | Prometazina | prometazina comprimido (genérico) | [73a5ab08-ce67-44c4-8f1c-43131578fda8](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=73a5ab08-ce67-44c4-8f1c-43131578fda8) | Alternativa de marca: PHENERGAN, [eec705f7-123a-7926-e053-2a95a90af46d](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=eec705f7-123a-7926-e053-2a95a90af46d). | a confirmar |
| 27 | N-acetilcisteína | sem rótulo para a indicação da base | — | Os rótulos de acetilcisteína nos EUA cobrem uso inalatório e antídoto de paracetamol, não TEA ou TOC. | a confirmar |
| 28 | Memantina | NAMENDA | [b9f27baf-aa2a-443a-9ef5-e002d23407ba](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b9f27baf-aa2a-443a-9ef5-e002d23407ba) | O rótulo é de doença de Alzheimer em adultos; a indicação da base não está nele. | a confirmar |
| 29 | Gabapentina | NEURONTIN | [ee9ad9ed-6d9f-4ee1-9d7f-cfad438df388](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ee9ad9ed-6d9f-4ee1-9d7f-cfad438df388) | — | a confirmar |
| 30 | Pregabalina | LYRICA (cápsula e solução) | [60185c88-ecfd-46f9-adb9-b97c6b00a553](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=60185c88-ecfd-46f9-adb9-b97c6b00a553) | — | a confirmar |
| 31 | Propranolol | propranolol comprimido (genérico) | [d027f39e-7648-44c8-a8dc-b26b4cdd81be](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d027f39e-7648-44c8-a8dc-b26b4cdd81be) | — | a confirmar |
| 32 | Flunarizina | sem rótulo FDA | — | A busca no DailyMed não encontrou flunarizina. | a confirmar |
| 33 | Amantadina | amantadina comprimido e cápsula (genérico) | [25af52ee-9b29-4c07-a383-62d4537b63e0](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=25af52ee-9b29-4c07-a383-62d4537b63e0) | A indicação da base não está no rótulo. | a confirmar |
| 34 | Piracetam | sem rótulo FDA | — | A busca no DailyMed não encontrou piracetam. | a confirmar |
| 35 | Vigabatrina | SABRIL (comprimido) | [a5d389d2-d0e1-4395-a2a2-b552808e7f98](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a5d389d2-d0e1-4395-a2a2-b552808e7f98) | Pó para solução: [a88ac1b4-e2c9-45c0-b321-4785902172e3](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a88ac1b4-e2c9-45c0-b321-4785902172e3). | a confirmar |
| 36 | Nitrazepam | sem rótulo FDA | — | A busca no DailyMed não encontrou nitrazepam. | a confirmar |
| 37 | Rufinamida | BANZEL (comprimido e suspensão) | [0a3fa925-1abd-458a-bd57-4ae780a1ef2d](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0a3fa925-1abd-458a-bd57-4ae780a1ef2d) | — | a confirmar |
| 38 | Canabidiol | EPIDIOLEX (solução oral) | [8bf27097-4870-43fb-94f0-f3d0871d1eec](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=8bf27097-4870-43fb-94f0-f3d0871d1eec) | O rótulo é de um produto específico. Produtos de canabidiol no Brasil seguem regulação própria da ANVISA; a concentração da base (100 mg/mL) deve ser conferida no produto usado. | a confirmar |
| 39 | Diazepam retal | DIASTAT (gel retal) | [a84a73a7-8e3a-4985-8be0-04b3028f5e49](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a84a73a7-8e3a-4985-8be0-04b3028f5e49) | — | a confirmar |
| 40 | Midazolam nasal | NAYZILAM (spray nasal) | [2b29422e-54d5-4a49-8522-e9cf752368c3](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2b29422e-54d5-4a49-8522-e9cf752368c3) | — | a confirmar |

## Resumo

- 34 linhas têm link para um rótulo no DailyMed. Uma delas, o fenobarbital oral, é rótulo de produto sem aprovação formal da FDA.
- 6 linhas não têm rótulo FDA que sirva de referência para o uso da base: melatonina, periciazina, N-acetilcisteína, flunarizina, piracetam e nitrazepam. Para essas, a fonte depende da bula ANVISA ou de outra referência escolhida pelo médico.
- Em 3 linhas o rótulo existe, mas não cobre a indicação da base: memantina, amantadina e clonidina de liberação imediata (o KAPVAY cobre TDAH, mas é de liberação prolongada).

## Próximo passo

O médico aprova, troca ou completa cada linha. A fonte aprovada entra em `AUDITORIA_FARMACOS_CALCULADORA_2026-12-12.md`, seção "Fonte por fármaco", em PR próprio. Valores só mudam em PR separado, com nova versão em `DOSE_BASE_META`.
