# Lançamento e assinatura — processo repetível (TWA / Google Play)

> Escrito para o Dr. Jadson repetir sem depender de quem preparou. Nada aqui
> foi executado: nenhuma conta criada, nenhuma taxa paga, nenhuma chave
> gerada, nada publicado. Custos e atos dele estão marcados **[Dr.]**.

## 0. Decisões antes de tudo **[Dr.]**

1. **Domínio definitivo** do app (host estável, idealmente próprio). Trocar
   depois exige novo vínculo Digital Asset Links e pode exigir novo app.
2. **Package id** definitivo — `br.com.neuroped.app`, decidido em
   2026-12-17 e unificado em 2026-12-18, antes do primeiro upload (o id
   anterior, `br.com.superneuroped.app`, foi substituído — só histórico,
   não é configuração nem alias; permanente após o upload; não reaproveitar
   o antigo de escalas). Nome na loja: **NeuroPed - Dr. Jadson**.
3. **Conta Play Console de organização** (recomendada: nome da clínica na
   loja, sem o teste fechado de 12 testadores/14 dias exigido de conta
   pessoal nova).

## 1. Conta Play Console **[Dr.]**

1. Criar a conta em play.google.com/console com a conta Google da clínica
   (não pessoal descartável), ativar verificação em duas etapas.
2. Pagar a taxa única de **US$ 25** (sem renovação).
3. Organização: informar o número **D-U-N-S** da empresa (pedir com
   antecedência se não houver; pode levar dias) e concluir a verificação de
   identidade.
4. Guardar o acesso como ativo da clínica (cofre de senhas), com uma segunda
   pessoa de confiança como administradora, se ele decidir.

## 2. Chave de upload (fora do repositório)

A assinatura final é gerenciada pelo **Play App Signing** (o Google guarda a
chave de assinatura do app). Localmente só existe a **chave de upload**, que
assina o AAB enviado. Gerar uma única vez, numa máquina confiável com JDK 17:

```bash
keytool -genkeypair -v \
  -keystore neuroped-upload.keystore \
  -alias neuroped-upload \
  -keyalg RSA -keysize 2048 -validity 10000
```

- Senhas fortes, guardadas no cofre; o arquivo `.keystore` **nunca** entra no
  repositório, em e-mail ou em nuvem sem cifra.
- Backup: duas cópias cifradas em lugares diferentes **[Dr. define onde]**.
- **Não usar** a keystore do pacote técnico avulso de 2026-12-17: ela veio
  junto com o arquivo de senhas e circulou fora do cofre. Gerar uma chave de
  upload nova com o comando acima, na máquina do Dr. Jadson, antes do
  primeiro envio; guardar o `.keystore` e a senha em lugares separados.
- Com o Play App Signing, quem assina o app instalado é a chave do Google; a
  chave de upload só autentica os envios. Perdê-la não impede atualizar para
  sempre: o Play Console aceita pedido de redefinição da chave de upload.
- Perdeu a chave de upload? O Play Console permite pedir a redefinição da
  chave de upload (o app e os usuários não são afetados, porque a assinatura
  final é do Google). Perder a conta Google, não: por isso o passo 1.4.

## 3. Gerar o pacote parametrizado

Pré-requisitos: Node 18+, JDK 17, Android SDK, domínio definitivo no ar com
o PWA, conta criada.

```bash
# 1) Fingerprints reais: Play Console > Release > Setup > App signing
#    (app signing key + upload key). Sem valor real o script recusa gerar.
NEUROPED_ANDROID_HOST=<dominio-definitivo> \
NEUROPED_APP_SIGNING_SHA256="<AA:BB:...>" \
NEUROPED_UPLOAD_SHA256="<CC:DD:...>" \
node android-twa/scripts/prepare.mjs

# 2) Publicar o web (deploy normal) e provar o Digital Asset Link
curl -sI https://<dominio-definitivo>/.well-known/assetlinks.json
# esperado: HTTP 200, content-type application/json, sem redirect

# 3) Gerar/atualizar o projeto Android
npx @bubblewrap/cli init --manifest https://<dominio-definitivo>/manifest.json
# conferir packageId, host, nome e ícones contra android-twa/twa-manifest.json

# 4) Conferir o nível de API alvo no projeto gerado (obrigatório)
grep -rn "targetSdk" android/app/build.gradle* twa-manifest.json
# exigência vigente verificada em 2026-12-12 na fonte oficial do Play:
# app novo enviado a partir de 31/08/2026 mira Android 16 / API 36 ou maior.
# Se gerar abaixo de 36: atualizar o Bubblewrap (npx @bubblewrap/cli update)
# e repetir; não enviar AAB abaixo do exigido.

# 5) Build do AAB assinado com a chave de upload (fora do repo)
npx @bubblewrap/cli build        # gera app-release-bundle.aab
# A compilação já é provada no CI (.github/workflows/android-twa-aab.yml)
# com chave descartável; esse AAB de teste NUNCA vai ao Play — o primeiro
# envio define a chave de upload, e ela tem de ser a dele.
npx @bubblewrap/cli validate
node tests/unit/android-twa-static.test.mjs
```

Ícone adaptativo: gerar os ativos com
`python3 android-twa/scripts/generate-store-assets.py`, commitar os PNGs e
apontar `maskableIconUrl`/`monochromeIconUrl` (e o manifest) para
`icon-maskable-512.png`/`icon-monochrome-512.png` antes do `init`. O
Bubblewrap gera o adaptativo a partir deles; conferir no aparelho: ícone
sem corte do escudo nas máscaras redonda/quadrada.

## 4. Ficha e formulários (antes da primeira faixa)

- Textos: `ficha-loja-pt-br.md` (título, descrições, categoria, classificação,
  público-alvo, anúncios, declaração de saúde).
- Segurança de dados: `seguranca-de-dados.md`, item a item.
- Privacidade: URL pública final após revisão jurídica
  (`privacidade-lacunas-e-minuta.md`) — não enviar com rascunho.
- Exclusão de conta: caminho no app + link web (PR #1744, mergeado na
  `main` no commit 57d0da8) — conferir no ar no domínio do app antes de
  declarar no formulário.
- Público-alvo, política antiga ainda no ar e conta do revisor:
  `politica-no-ar-publico-e-revisor.md`.
- Acesso do revisor: conta **sintética** de teste, sem dado real, com
  instruções simples no campo "Acesso ao app" do Play Console.

## 5. Faixas de lançamento

1. **Teste interno** (equipe). Antes de instalar, o `assetlinks.json` no ar
   precisa ter o fingerprint SHA-256 do **certificado de assinatura do app
   do Play** (Play Console › Teste e lançamento › Configuração › Integridade
   do app), não só o da chave de upload: é com o certificado do Google que o
   aparelho confere o vínculo. Rodar `prepare.mjs` com os dois valores. A
   prova é instalar **pela Play** num Android e ver o NeuroPed abrir como app,
   sem barra nem aba do Chrome; se aparecer a barra, o vínculo falhou.
   Conferir também login, login, contato/lista de espera sem reservar horário,
   botão voltar, offline sem dado clínico em cache, ícone adaptativo.
2. **Teste fechado** por convite (famílias piloto cadastradas pela clínica).
3. **Produção**: listagem pública com login só para quem a clínica cadastrar
   (quem baixa sem cadastro só vê contato/lista de espera e login).
   Publicar é ato do **[Dr.]** no Play Console.

## 6. Atualizações e reversão

- Conteúdo web atualiza pelo deploy normal, **sem** novo AAB. Novo AAB só se
  mudarem nome, ícone, domínio, package, permissões ou o target API anual —
  sempre subindo o `versionCode` (`appVersionCode` no modelo) a cada envio.
- Todo ano, antes de 31 de agosto, subir o target API conforme a exigência
  vigente do Play e revalidar assetlinks, privacidade e segurança de dados.
- Reversão: pausar a faixa no Play Console e voltar à versão anterior do AAB;
  no web, voltar o deploy pelo SHA. O PWA continua acessível pelo navegador
  se o app for retirado da loja.

## Custos conhecidos

| Item | Custo | Quem |
|---|---|---|
| Conta Play Console | US$ 25, uma única vez | **[Dr.]** |
| Domínio próprio (se ainda não houver) | registro anual | **[Dr.]** |
| D-U-N-S (organização) | solicitar; prazo pode ser de dias | **[Dr.]** |
| Revisão jurídica privacidade/termos | assessoria, se contratar | **[Dr.]** |
| Profissional externo p/ TWA | não necessário | — |
