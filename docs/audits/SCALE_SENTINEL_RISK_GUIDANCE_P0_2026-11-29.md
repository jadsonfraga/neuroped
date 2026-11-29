# Orientação por categoria de risco nos itens sentinela

Base: PR P1 `dot/scale-quality-p1-descriptive`, que depende do PR P0 #1453. Este é um lote adicional de segurança e não homologa os instrumentos.

## Falha reproduzida

Os itens de regressão, crise prolongada, alteração neurológica aguda, agressão grave, abuso e sintomas psicóticos de `idafeni` e `einpi-drj-v1` tinham somente emoji. Resposta positiva não interrompia o fluxo. O componente de aplicação usava a mesma mensagem de suicídio para qualquer sentinela, impedindo marcar outros riscos com segurança.

## Mudança

- Os 7 ou 8 itens sentinela efetivamente usados pelos dois instrumentos têm categoria e respostas positivas estruturadas, sem alterar enunciado, alternativa, ordem ou identificador.
- Orientações por categoria aparecem imediatamente na interrupção e no registro de respostas; a interface declara que a aplicação não tem monitoramento em tempo real.
- Sentinelas de ideação/autolesão existentes recebem categoria explícita, inclusive os itens do cuidador. O contrato de tipo exige categoria para futuros itens.
- As duas categorias reservadas no gerador (risco respiratório e nutricional) também têm orientação, embora não integrem hoje os dois instrumentos operacionais.

## Verificação

O teste `test-authorial-drive-sentinels` foi ampliado e falhou na base antes da implementação. Após a correção: `npm run test:interactive`, `npm run test:clinical`, `npm run check`, `npm run lint` e `npm run test:e2e:authorial-scale-safety` passaram. O teste de navegador usa respostas sintéticas e confirma que regressão e autolesão geram bloqueios com orientações diferentes.

## Pendências

- Os vários outros itens rotulados visualmente como sentinela fora desses dois instrumentos ainda exigem revisão individual de categoria, resposta positiva e percurso clínico.
- Textos de risco, incluindo orientações deste lote, exigem revisão médica e da rede de proteção local antes da homologação clínica.
- Aplicação remota, salvamento, prontuário, exportação e recuperação histórica ainda requerem teste de integração desta categoria. A aplicação interrompida incompleta está em tratamento no PR #1450.
- As alternativas autorais ainda combinam frequência, intensidade e prejuízo, o que limita sua interpretação.

## Reversão

Reverter este PR restaura o comportamento anterior da interface e os metadados anteriores. Não há migração ou escrita em registros históricos.
