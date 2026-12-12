# Lançamento, assinatura e atualização do app Android — passo a passo

Roteiro para o Dr. Jadson (ou quem ele designar) repetir sem depender de
quem preparou o pacote. Complementa `android-twa/README.md` (build) e
`checklist-loja-google-play.md` (loja). Estado em 2026-12-12: **nada foi
criado, assinado, pago ou enviado**.

## Peças e quem guarda cada uma

| Peça | O que é | Onde fica | Quem guarda |
|---|---|---|---|
| Chave de assinatura do app | Chave final que o Android confere | Dentro do Google (Play App Signing) | Google; não sai de lá |
| Chave de upload | Chave local que assina cada AAB enviado | Arquivo `.keystore` **fora do repositório** | Dr. Jadson: cofre de senhas + 2 cópias de backup em locais diferentes |
| Senha da chave de upload | Protege o `.keystore` | Cofre de senhas | Dr. Jadson |
| Fingerprints SHA-256 | Impressões públicas das duas chaves | Play Console › Teste e lançamento › Configuração › Integridade do app | Públicas; vão para `assetlinks.json` |

Perder a chave de upload **não** perde o app: o Play permite pedir a troca
da chave de upload pelo Console. Mesmo assim, backup é obrigatório.

## 1. Primeira vez (depois de conta criada e domínio decidido)

```bash
# 1.1 Gerar a chave de UPLOAD, fora do repositório (JDK 17+)
keytool -genkeypair -v -keystore ~/chaves/neuroped-upload.keystore \
  -alias neuroped-upload -keyalg RSA -keysize 4096 -validity 9125
# guardar arquivo e senha no cofre; fazer as 2 cópias de backup

# 1.2 Ver o fingerprint da chave de upload
keytool -list -v -keystore ~/chaves/neuroped-upload.keystore -alias neuroped-upload | grep SHA256
```

1.3 No Play Console, criar o app (nome **NeuroPed**, idioma pt-BR, app,
gratuito) e aceitar o **Play App Signing** (padrão para app novo).

1.4 Copiar os dois fingerprints (app signing e upload) da tela Integridade do
app e rodar o `prepare.mjs` como no README. Ele recusa valor inventado.

1.5 Deploy normal do site; provar:

```bash
curl -sI https://<dominio-definitivo>/.well-known/assetlinks.json
# esperado: HTTP/2 200, content-type: application/json, sem redirect
```

1.6 Gerar o AAB (README, passos 3–5), apontando `signingKey.path` para o
`.keystore` fora do repo. Conferir no AAB: `packageId`
`com.drjadsonfraga.neuroped`, `targetSdkVersion` exigido pelo Play no dia do
envio (o README registra API 36 para app novo; conferir o aviso do Console).

1.7 Enviar o AAB na faixa **Teste interno**, instalar num Android real e
conferir a lista do item 6 do checklist (tela cheia sem barra do navegador,
login, contato/lista de espera sem reserva, voltar previsível, offline sem
dado clínico).

## 2. Cada atualização

- **Conteúdo, telas, correções**: só deploy do site. Não gera AAB novo.
- **AAB novo só quando mudar**: nome, ícone, domínio, package, permissões,
  cor de tema/splash ou target API anual. Nesse caso: subir `appVersionCode`
  (+1) e `appVersionName` no `twa-manifest.json`, `bubblewrap update`,
  `bubblewrap build`, enviar primeiro em Teste interno, depois Produção com
  lançamento gradual (ex.: 20 %).

## 3. Reverter

- Site: redeploy do SHA anterior (fluxo normal do Cloudflare Pages).
- App: no Play Console, **interromper** o lançamento gradual; se já em 100 %,
  enviar o AAB anterior com `appVersionCode` maior.
- O PWA continua acessível pelo navegador mesmo se o app sair da loja.

## 4. Todo ano

Até 31 de agosto, conferir o target API exigido, gerar AAB novo se preciso,
e revisar `assetlinks.json`, política de privacidade e Segurança dos dados
(`seguranca-dados-play.md`).
