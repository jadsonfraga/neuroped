# Leitura descritiva de instrumentos autorais gerados

Base deste lote: PR #1453. Escopo: 20 definições geradas por `buildScale` e a Escala Maria Clara.

## Problema reproduzido

O gerador atribuía cinco classificações de impacto a partir de 0%, 20%, 40%, 60% e 80% da pontuação máxima, sem validação psicométrica. Um teste sobre as definições operacionais falhou na base porque `descriptiveDomainSummary` estava ausente.

## Mudança

As 21 definições passam a apresentar soma e média por domínio como registro descritivo, com uma única faixa neutra. Os campos `scoringCutoff` de suas fichas de origem foram alinhados, eliminando as classificações arbitrárias. A versão persistida do contrato passa a `authorial-descriptive-v2`, permitindo distinguir aplicações futuras das anteriores. Identificadores, itens, respostas e ordem são preservados. O teste compara respostas mínimas e máximas e exige a mesma classificação descritiva nos dois casos.

## Limites para homologação

- Outros instrumentos autorais fora destas 21 definições ainda exigem auditoria de classificações arbitrárias.
- A soma descritiva ainda inclui itens sentinela nos dois instrumentos que os possuem. Eles exigem revisão independente. A PR #1453 trata apenas as sentinelas de ideação e autolesão.
- Versões históricas sem metadado explícito precisam de tratamento no motor longitudinal antes de uma comparação clínica.
- Revisão médica de cada item e fonte original permanece pendente. A mudança de exibição não valida os instrumentos.

## Reversão

Reverter este PR restaura a apresentação anterior para novas aplicações. As aplicações salvas com `authorial-descriptive-v2` exigem leitura segundo a versão gravada e não devem ser reclassificadas por versões antigas do código.
