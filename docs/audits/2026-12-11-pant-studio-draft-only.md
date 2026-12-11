# PANT Studio — revisão local não é emissão

Base inicial: `eb89883e4f5c58476df3404be9c182656802bfc5`. Escopo: página `/renderizador`, sem mudar produção, assinatura ICP, PANTY, ponte Windows, intake Python ou motor oficial V12.

## Achado e correção

A página associava `definitive_after_medical_review` a uma confirmação local, sem atestado do runtime canônico, QA integral, verificação independente de assinatura ou registro e recuperação homologados. Mesmo sem fac-símile, uma confirmação adicional no navegador podia apresentar o arquivo como definitivo. Hash de integridade não identifica o médico nem certifica revisão, páginas ou assinatura.

O Studio continua a estruturar o texto, abrir a prévia integral e exportar o rascunho identificado e seu manifesto SHA-256. O hash corresponde aos mesmos bytes exibidos e baixados; o manifesto identifica documento **não liberado**, sem aceite ou assinatura. Campos de exemplo permanecem sinalizados. A página não coleta, lê ou baixa assinaturas. O acesso à ponte existente e suas restrições não mudaram. Arquivo lido fora de ordem não altera um rascunho mais novo.

## Teste e limites

O Playwright com identidade fictícia falha na base pela presença do cadastro de assinatura no Studio. No candidato, exige aviso do bloqueio, ausência de controle definitivo, download de rascunho e manifesto, hash e bytes da prévia idênticos, aviso de campos de modelo, zero chamadas de assinatura ou escrita clínica e bloqueio para outra função de conta. Rodar `npm run build:client`, `npm run test:e2e:renderizador`, `node --test tests/unit/renderizador-navigation-static.test.mjs` e `node tests/unit/renderizador-pdf.test.mjs`. A prova integrada sintética do PANT em `test:e2e:pant-contract-synthetic` é distinta e não equivale a homologação clínica.

Siga `docs/audits/BLOCKED_EXTERNAL_PANT_V12_2026-12-10.md`: o bloqueio oficial depende de runtime/autoridade/ativos confirmados, aceite real vinculado ao conteúdo, QA integral, verificação e releitura no destino homologado. Não chamar exportação local de publicação, nem usar esse rascunho como substituto. Sem integração Drive/Live neste PR.

Reversão de código: reverter apenas o commit desta alteração, sem migração. Antes de reabrir qualquer emissão no Studio, exigir prova completa dos controles canônicos descritos; reversão técnica não autoriza emissão.
