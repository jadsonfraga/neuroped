# Bloqueio externo: AAB do app Android na Google Play (12/12/2026)

| Campo | Estado |
| --- | --- |
| Sistema | Google Play Console, registrador de domínio, Android SDK/Bubblewrap |
| Acesso necessário | Conta de desenvolvedor Play do titular (US$ 25, uma vez; organização recomendada, com D-U-N-S); domínio definitivo apontado ao Cloudflare Pages; impressões digitais SHA-256 reais das chaves de assinatura e de upload |
| Ação que falta | Titular: decidir e registrar o domínio, criar a conta Play, gerar e guardar a chave de upload (ver `android-twa/store/atos-do-dr-jadson.md`). Depois: rodar `android-twa/scripts/prepare.mjs` com as impressões reais, publicar `assetlinks.json`, gerar o AAB (`android-twa/README.md`) e enviar à faixa de teste interno |
| Erro observado | Neste ambiente de agente não há Android SDK, e o download de `dl.google.com` é recusado pelo proxy; o domínio definitivo e as impressões digitais não existem ainda. `prepare.mjs` recusa valor inventado, de propósito |
| Risco de não executar | O app não pode ir para a loja; o PWA instalável pelo navegador continua funcionando normalmente |
| Como verificar conclusão | `curl -sI https://<dominio>/.well-known/assetlinks.json` responde 200 com `application/json`; o AAB instalado pela faixa de teste interno abre em tela cheia, sem barra do navegador |

Atualizado em 15/12/2026: o pacote da loja da main (#1780) e os PNGs (#1772) cobrem a parte técnica; o bloqueio continua sendo só os atos do titular.

Sem dados clínicos ou segredos.
