# NeuroPed Android — pacote TWA (Google Play)

App Android do NeuroPed como **Trusted Web Activity**: casca Android mínima
que abre o PWA em tela cheia, sem barra do navegador, com o mesmo código e as
mesmas atualizações do web. Feito para pacientes cadastrados pela clínica e
para a equipe; quem não tem cadastro só alcança login, pedido de contato e
lista de espera — **sem reservar horário** (só a recepção agenda).

## Estado

- PWA auditado em 2026-12-12 sobre a main: manifest instalável
  (`client/public/manifest.json`, ícones 192/512 any+maskable, `standalone`),
  service worker que nunca cacheia API/dado clínico, HTTPS em produção.
- Este diretório é o pacote **parametrizado por domínio**. O domínio
  definitivo ainda é decisão do Dr. Jadson; nenhum domínio provisório
  (`*.pages.dev`) nem espelho (`*.vercel.app`) está travado como host do app.
- Package id **decidido pelo Dr. Jadson**: `br.com.neuroped.app` (decisão
  de 2026-12-17 revista em 2026-12-18, antes de qualquer upload; o id
  anterior, `br.com.superneuroped.app`, foi substituído — registro histórico,
  não é configuração nem alias aceito. Permanente após o primeiro upload;
  diferente também do antigo `com.drjadsonfraga.neuropedescalas`, do app de
  escalas para profissionais em `capacitor.config.ts`/`store-assets/`).
- Nome na loja decidido em 2026-12-17: **NeuroPed - Dr. Jadson** (21/30).
  Rótulo sob o ícone (`launcherName`): **NeuroPed**, porque o launcher
  corta nomes longos (cerca de 12 caracteres).
- Target: **Android 16 / API 36**, exigência do Play para app novo desde
  31/08/2026. Bubblewrap atual já gera nesse nível; confirmar no AAB gerado.

## Bloqueio exato do AAB nesta rodada

Este ambiente não tem **Java/JDK nem Android SDK** (`java: command not found`),
então o AAB não foi gerado aqui e nenhuma chave de assinatura foi criada.
Com JDK 17 + Android SDK (ou no CI), o build é o passo a passo abaixo, sem
decisão nova. A chave de upload definitiva só nasce com a conta Play criada e
cofre/backup definidos; a assinatura final é do Play App Signing.

## Passo a passo reproduzível

Pré-requisitos: Node 18+, JDK 17, Android SDK, conta Play Console criada e
domínio definitivo publicado com o PWA.

```bash
# 1. Gerar twa-manifest.json + assetlinks.json com valores reais
#    Fingerprints: Play Console > Release > Setup > App signing
NEUROPED_ANDROID_HOST=<dominio-definitivo> \
NEUROPED_APP_SIGNING_SHA256="<AA:BB:...>" \
NEUROPED_UPLOAD_SHA256="<CC:DD:...>" \
node android-twa/scripts/prepare.mjs

# 2. Publicar o web (deploy normal) e provar o Digital Asset Link
curl -sI https://<dominio-definitivo>/.well-known/assetlinks.json
# esperado: HTTP 200, content-type application/json, sem redirect

# 3. Gerar o projeto Android a partir do manifest do site
npx @bubblewrap/cli init --manifest https://<dominio-definitivo>/manifest.json
# conferir packageId, host, nome e icones contra android-twa/twa-manifest.json

# 4. Build do AAB assinado com a chave de UPLOAD (fora do repo)
npx @bubblewrap/cli build
# gera app-release-bundle.aab; enviar na faixa interna do Play Console

# 5. Validar antes de enviar
npx @bubblewrap/cli validate
node tests/unit/android-twa-static.test.mjs
```

## Regras que não mudam

- Nenhuma chave privada, fingerprint inventado ou placeholder em produção:
  `prepare.mjs` recusa gerar sem valores reais, e o teste estático falha se
  placeholder for publicado.
- `assetlinks.json` precisa responder no host exato do app, como JSON e sem
  redirect; hoje, sem o arquivo, o fallback da SPA responde HTML e a
  verificação falha — por isso ele só é gerado com fingerprint real.
- Atualização de conteúdo é deploy web; novo AAB só quando mudarem nome,
  ícone, domínio, package, permissões ou target API anual.
- Ficha, checklist e privacidade: `android-twa/store/`. Segurança de dados
  item a item: `store/seguranca-de-dados.md`. Processo repetível de
  assinatura/lançamento (conta, chave de upload, faixas, reversão):
  `store/lancamento-e-assinatura.md`. Ícone adaptativo (maskable com zona
  segura + monocromático) e gráfico de destaque 1024×500 são gerados por
  `scripts/generate-store-assets.py`; os PNGs gerados estão commitados e
  manifest/TWA apontam para eles.
