# PANT / PANTY — auditoria técnica de 10/12/2026

Base: `6dbe3d48b2c7f41d1a806d6f08247b0061f98664`. Só dados fictícios, sem assinatura do titular, conta clínica, rede externa durante o ensaio ou escrita em produção.

## Antes → depois

| Evidência | Antes (base) | Depois |
| --- | --- | --- |
| `node --import tsx --test tests/laudo/test-panty-audit.test.ts` | 6 testes existentes verdes; dois novos contra a base falharam: uma divergência podia citar `[f1,f1]` como duas fontes e o inventário não bloqueava ID de fonte duplicado ou vazio. | Os dois novos passam (8/8); o relato de divergência válido permanece aceito como auditoria documental, não emissão. |
| `node --import tsx tests/unit/pdf-p12-signing.test.ts` | PDF pequeno passava. O caso novo com mais de 180 KiB falhou com `Maximum call stack size exceeded` no encoder de dados binários do Forge. O PDF real do novo ensaio também reproduziu. | Hash em blocos limitados tanto ao assinar quanto ao verificar; conserva todos os bytes, atributos e algoritmo CAdES. PDF pequeno e grande passam, com rejeição de conteúdo/CMS modificado ou bytes anexados. |
| `npm run test:e2e:pant-contract-synthetic` | Não existia uma execução integrada. O novo runner, sem a correção do hash em blocos, parava no PDF local real ao assinar. | Ensaio ponta a ponta local: portão Python real → fonte família/escola/observação com decisão de conciliação da fixture → Markdown preservado → engine PANT Studio em modo rascunho → aceite de teste ligado aos bytes → QA automatizado de texto e raster a 200 dpi por página → CMS real com certificado efêmero exclusivamente de teste → verificação independente por Poppler e OpenSSL → manifesto e releitura dos mesmos bytes em SQLite descartável. |

Na base, também passaram o intake Python (101 testes), `test-pant-print-template.test.ts` (43 verificações), `test-pant-integra.test.ts` (33 verificações) e `renderizador-pdf.test.mjs`. O runner novo bloqueia falta de aceite, alteração do texto/PDF, QA parcial e assinatura/verificação adulterada. Não renderiza PANTY: a auditoria de texto é separada. O certificado autoassinado é gerado em memória/disco descartável, marcado como teste, não prova identidade clínica, confiança, revogação ou assinatura qualificada. O PDF continua marcado como **rascunho não liberado** mesmo após assinatura de teste. O manifesto registra versão de escopo do ensaio, SHA-256 de texto/PDF e evidências por folha. A base SQLite e as chaves temporárias são descartadas.

## Como repetir

Node 24 (com `node:sqlite`), dependências de `npm ci`, Python 3, Poppler (`pdfinfo`, `pdftotext`, `pdftoppm`) e OpenSSL 3. O comando não aceita arquivo, certificado ou destino externos. Requer ambiente de testes isolado e não é um substituto para os gates de publicação.

```sh
(cd tools/pant_intake && python -B -m unittest discover -s tests -v)
npm run test:panty-audit
node --import tsx tests/laudo/test-pant-print-template.test.ts
node --import tsx tests/laudo/test-pant-integra.test.ts
node --import tsx tests/unit/pdf-p12-signing.test.ts
node tests/unit/renderizador-pdf.test.mjs
npm run test:e2e:pant-contract-synthetic
```

## BLOCKED_EXTERNAL_PANT_V12

A consulta documental às autoridades BUS_CURRENT e PANT CURRENT V12 distingue o contrato oficial (entrada `00_PANT.py`, motor `MOTOR_PANT_v2.py`, conforme CURRENT) do intake deste repositório e do PANT Studio. Não houve execução do runtime V12, validação de seus ativos, parecer humano autorizado no fluxo oficial, assinatura qualificada de homologação nem escrita/releitura num provedor homologado. Aceite sintético não substitui aceite humano. A flag clínica permanece falsa, e o adaptador legado deve continuar bloqueado.

Para concluir a homologação em uma alteração separada: obter autorização e acesso somente à cadeia BUS→CURRENT e ao runtime V12 de homologação; verificar assinatura do manifesto e bytes dos ativos; usar caso fictício e provar aceite humano pelo canal oficial ligado aos bytes exatos; executar QA da fonte e PDF, inspeção visual por página e verificação independente com certificado de homologação autorizado; provar releitura integral e hash no destino descartável autorizado. A ausência de qualquer prova continua bloqueando emissão clínica. Não usar o formulário de 100 itens, a renderização local, uma imagem de assinatura ou esse PFX efêmero como substituto.

Reversão: reverter somente o commit deste ensaio/correções, sem reativar ponte/adapter legado ou modificar permissões, CI de produção, certificados ou APIs.
