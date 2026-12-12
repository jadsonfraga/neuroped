# Auditoria da base de doses da calculadora — para assinatura

Base: versão 2026-12-12.1 (2026-12-12), 40 fármacos, extraída de `client/src/lib/calculadoraDose.ts`.
Situação: **em revisão**. Nenhum valor foi alterado na rodada de 12/12/2026; os números abaixo são os que a calculadora já usava.

## Como revisar

Para cada linha, confirme ou corrija mg/kg/dia, teto, frequência, concentração do líquido e observação, e registre a fonte. Marque ☑ em "Aprovado".
Qualquer valor corrigido entra em um PR próprio, com a nova versão da base e a sua revisão registradas em `DOSE_BASE_META`.

Colunas calculadas (não são dados novos):
- **Teto atingido a partir de**: peso em que mg/kg/dia × peso alcança o teto (teto ÷ mg/kg/dia).
- **Restrição de idade**: lida da própria observação; a calculadora bloqueia abaixo dela e permite liberar como decisão do médico.

## Pontos abertos que dependem da sua decisão

1. Tipo de dose (inicial, manutenção ou titulação) não está definido para nenhum fármaco. A tela mostra "não especificado, em revisão".
2. Valproato de sódio: a observação "Contraindicado em < 2 anos (uso criterioso)" se contradiz; a concentração 57,6 mg/mL precisa dizer se é valproato de sódio ou ácido valproico; não há alerta de teratogenicidade nem de interações.
3. Imipramina e amitriptilina: a observação cita máximo em mg/kg/dia diferente do teto em mg/dia.
4. Fonte bibliográfica por fármaco não está registrada.
5. Revisor e data da revisão: ficam vazios até a sua assinatura.

## Base

| # | Fármaco | Indicação | mg/kg/dia | Teto mg/dia | Teto atingido a partir de | Frequência | Líquido | Restrição de idade | Observação na base | Pontos para revisão | Aprovado |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Risperidona | TEA, psicose, irritabilidade | 0,02 | 6 | 300 kg | 12/12h | 1 mg/mL | — | Iniciar com dose baixa. Monitorar prolactina e ganho de peso. | — | ☐ |
| 2 | Aripiprazol | TEA, TDAH, psicose | 0,1 | 15 | 150 kg | 1x/dia | — | — | Menor risco metabólico que outros antipsicóticos. | — | ☐ |
| 3 | Metilfenidato | TDAH | 1 | 60 | 60 kg | 8/8h ou 12/12h | — | < 6 anos | Dar com alimentação. Monitorar PA e FC. Não usar em <6 anos. | — | ☐ |
| 4 | Lisdexanfetamina | TDAH | fixa: 30-70mg fixo (não por peso) | 70 | — | 1x/dia | — | — | Iniciar com 30mg. Ajuste a cada 1-2 semanas conforme resposta. | — | ☐ |
| 5 | Clonidina | TDAH, tiques, sono | 0,004 | 0,4 | 100 kg | 8/8h ou 12/12h | — | — | Cuidado com hipotensão. Não interromper abruptamente. | — | ☐ |
| 6 | Guanfacina | TDAH, tiques | 0,05 | 4 | 80 kg | 1x/dia | — | — | Preferir à noite. Monitorar PA. Retirada gradual. | — | ☐ |
| 7 | Atomoxetina | TDAH | 1,2 | 100 | 83,3 kg | 1x/dia ou 12/12h | — | — | Efeito completo em 4-6 semanas. Monitorar humor nas primeiras semanas. | — | ☐ |
| 8 | Sertralina | Ansiedade, TOC, depressão | 1 | 200 | 200 kg | 1x/dia | — | — | Iniciar com metade da dose. Aumentar gradualmente. Efeito em 4-6 semanas. | — | ☐ |
| 9 | Fluoxetina | Depressão, TOC, ansiedade | 0,5 | 60 | 120 kg | 1x/dia | 4 mg/mL | — | Meia-vida longa — menos risco com esquecimento de dose. Cuidado com ativação. | — | ☐ |
| 10 | Carbamazepina | Epilepsia, transtorno de humor | 15 | 1.200 | 80 kg | 12/12h ou 8/8h | 20 mg/mL | — | Monitorar nível sérico (4-12mcg/mL). Induz enzimas hepáticas. | — | ☐ |
| 11 | Valproato de Sódio | Epilepsia, transtorno bipolar | 20 | 3.000 | 150 kg | 12/12h ou 8/8h | 57,6 mg/mL | < 2 anos | Monitorar nível sérico (50-100mcg/mL). Hepatotoxicidade. Contraindicado em < 2 anos (uso criterioso). | Observação diz “Contraindicado em < 2 anos (uso criterioso)”: as duas partes se contradizem. Aguarda revisão médica. Concentração do líquido (57,6 mg/mL): confirmar se está expressa em valproato de sódio ou em ácido valproico. Sem alerta de teratogenicidade nem de interações na base. Aguarda revisão médica. | ☐ |
| 12 | Lamotrigina | Epilepsia, transtorno bipolar | 5 | 400 | 80 kg | 12/12h | — | — | Titulação lenta obrigatória para evitar Stevens-Johnson. Dose varia muito com outros anticonvulsivantes. | — | ☐ |
| 13 | Levetiracetam | Epilepsia | 30 | 3.000 | 100 kg | 12/12h | 100 mg/mL | — | Monitorar comportamento (irritabilidade). Boa tolerabilidade geral. | — | ☐ |
| 14 | Topiramato | Epilepsia, migrânea profilática | 3 | 400 | 133,3 kg | 12/12h | — | — | Titulação lenta. Risco de nefrolitíase, hiposuor, perda ponderal. | — | ☐ |
| 15 | Clobazam | Epilepsia (add-on) | 0,5 | 40 | 80 kg | 12/12h | — | — | Tolerância pode ocorrer. Benzodiazepínico — uso criterioso. | — | ☐ |
| 16 | Melatonina | Distúrbios do sono, TEA | fixa: 0,5-5mg fixo (não por peso) | 5 | — | 30 min antes de dormir | — | — | Iniciar com 0,5-1mg. Aumentar conforme necessidade. Muito segura. | — | ☐ |
| 17 | Oxcarbazepina | Epilepsia focal | 20 | 2.400 | 120 kg | 12/12h | 60 mg/mL | — | Monitorar sódio sérico. Menos interações que carbamazepina. | — | ☐ |
| 18 | Fenobarbital | Epilepsia (neonatal e em lactentes) | 3 | 300 | 100 kg | 1x/dia | 4 mg/mL | — | Nível sérico alvo 15-40 mcg/mL. Sedação e alteração cognitiva a longo prazo. | — | ☐ |
| 19 | Clonazepam | Epilepsia, ansiedade, sínd. de Lennox-Gastaut | 0,05 | 6 | 120 kg | 8/8h ou 12/12h | 0,1 mg/gota | — | Cada gota ≈ 0,1mg. Tolerância pode se desenvolver. Retirada gradual. | — | ☐ |
| 20 | Imipramina | Enurese, depressão, TDAH | 1 | 200 | 200 kg | 1x/dia (noite) ou 12/12h | — | — | Dose máxima 5mg/kg/dia (curto prazo). ECG antes de iniciar. Cuidado em cardiopatas. | Observação cita máximo de 5 mg/kg/dia e o teto da base é 200 mg/dia: confirmar qual limite vale. | ☐ |
| 21 | Amitriptilina | Dor neuropática, migrânea, depressão | 0,5 | 50 | 100 kg | 1x/dia (noite) | — | — | Dose máxima 3mg/kg/dia. Efeitos anticolinérgicos. ECG antes de iniciar. | Observação cita máximo de 3 mg/kg/dia e o teto da base é 50 mg/dia: confirmar qual limite vale. | ☐ |
| 22 | Olanzapina | Psicose, mania, TEA (grave) | 0,1 | 20 | 200 kg | 1x/dia | — | — | Alto risco de ganho de peso e síndrome metabólica. Monitorar glicemia e lipídios. | — | ☐ |
| 23 | Quetiapina | Psicose, mania, insônia (baixa dose) | 2 | 800 | 400 kg | 12/12h ou 8/8h | — | — | Dose baixa (25-50mg) para sono. Dose alta para psicose. Sedação importante. | — | ☐ |
| 24 | Haloperidol | Psicose, tiques, agitação | 0,02 | 6 | 300 kg | 12/12h | — | — | Risco de distonia aguda e efeitos extrapiramidais. Usar com cautela em crianças. | — | ☐ |
| 25 | Periciazina | TEA, psicose, agitação | 0,2 | 15 | 75 kg | 12/12h ou 8/8h | 1 mg/mL | — | Sedação significativa. Monitorar efeitos extrapiramidais. | — | ☐ |
| 26 | Prometazina | Alergia, náusea, sedação | 0,5 | 75 | 150 kg | 8/8h | — | < 2 anos | Contraindicado em < 2 anos (risco de apneia). Anti-histamínico sedante. | — | ☐ |
| 27 | N-Acetilcisteína (NAC) | TEA (irritabilidade), TOC | 30 | 2.700 | 90 kg | 12/12h ou 8/8h | — | — | Antioxidante. Evidências emergentes em TEA. Bem tolerado. | — | ☐ |
| 28 | Memantina | TEA, Alzheimer precoce, TDAH grave | 0,5 | 20 | 40 kg | 12/12h | — | — | Antagonista NMDA. Titulação gradual. Bem tolerado em crianças. | — | ☐ |
| 29 | Gabapentina | Epilepsia focal, dor neuropática | 10 | 3.600 | 360 kg | 8/8h | — | — | Ajuste rápido possível. Sedação e tontura nas primeiras doses. | — | ☐ |
| 30 | Pregabalina | Epilepsia focal, dor neuropática, ansiedade | 3 | 600 | 200 kg | 12/12h ou 8/8h | — | — | Similar à gabapentina, mais potente. Potencial de dependência. | — | ☐ |
| 31 | Propranolol | Ansiedade de desempenho, migrânea, taquicardia | 1 | 240 | 240 kg | 8/8h ou 12/12h | — | — | Dose máxima 4mg/kg/dia. Contraindicado em asma, bloqueio AV. Monitorar FC e PA. | — | ☐ |
| 32 | Flunarizina | Profilaxia de migrânea | fixa: 5mg (< 40kg) / 10mg (≥ 40kg) | 10 | — | 1x/dia (noite) | — | — | Uso por 3-6 meses. Cuidado com ganho de peso e depressão. | — | ☐ |
| 33 | Amantadina | TDAH, fatiga cognitiva, TEA | 5 | 300 | 60 kg | 12/12h | — | — | Agonista dopaminérgico indireto. Evidências limitadas em pediatria. | — | ☐ |
| 34 | Piracetam | Dislexia, déficits cognitivos | 40 | 4.800 | 120 kg | 8/8h ou 12/12h | — | — | Nootropico. Evidências modestas. Muito bem tolerado. | — | ☐ |
| 35 | Vigabatrina | Espasmos infantis, Sínd. West | 50 | 3.000 | 60 kg | 12/12h | — | — | Déficits de campo visual (permanentes) — acompanhamento oftalmológico obrigatório. | — | ☐ |
| 36 | Nitrazepam | Espasmos infantis, epilepsia refratária | 0,3 | 10 | 33,3 kg | 12/12h ou 8/8h | — | — | Benzodiazepínico. Salivação excessiva frequente. Monitorar deglutição. | — | ☐ |
| 37 | Rufinamida | Sínd. Lennox-Gastaut (add-on) | 15 | 3.200 | 213,3 kg | 12/12h | — | — | Titular até 45mg/kg/dia se necessário. Tomar com alimentação. | — | ☐ |
| 38 | Canabidiol (CBD) | Sínd. Dravet, Lennox-Gastaut, epilepsia refratária | 5 | 1.200 | 240 kg | 12/12h | 100 mg/mL | — | Dose pode ir até 20mg/kg/dia. Monitorar enzimas hepáticas. Interações com valproato e clobazam. | — | ☐ |
| 39 | Diazepam Retal | Crise epiléptica aguda | 0,5 | 20 | 40 kg | dose única (emergência) | — | — | Dose única para status epilepticus. Monitorar respiração. Pode repetir após 10 min se necessário. | — | ☐ |
| 40 | Midazolam Nasal | Crise epiléptica aguda | 0,2 | 10 | 50 kg | dose única (emergência) | — | — | Aplicar metade em cada narina. Monitorar respiração. Alternativa prática ao diazepam retal. | — | ☐ |

## Fonte por fármaco

Registre aqui a referência usada para cada linha (bula, diretriz, livro-texto, com edição e ano).

Proposta de fontes para sua aprovação: [FONTES_FARMACOS_PROPOSTA_2026-12-12.md](./FONTES_FARMACOS_PROPOSTA_2026-12-12.md). Nenhuma fonte desta proposta foi registrada como aprovada.

## Registro de revisão

- 12/12/2026, 08h29 (horário de Recife): Dr. Jadson Fraga respondeu por mensagem no app, sobre esta auditoria: "Revisado. Ppde assinar". A situação da base continua **em revisão** porque os pontos abertos 1 a 4 acima ainda pedem decisão dele, e nenhum valor foi alterado. A assinatura abaixo é dele e segue em branco para ele preencher.

## Assinatura

Revisado por: ______________________ (Dr. Jadson Fraga, CRM-PE 25227, RQE 17756)

Data: ____/____/______

A assinatura é do médico. Este documento foi preparado automaticamente a partir do código e não substitui a revisão.
