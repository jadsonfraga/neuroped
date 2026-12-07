# Amanda — E2E do frontend publicado

Este teste carrega os arquivos do frontend publicados em Cloudflare Pages e no espelho Vercel, confirma o SHA das sentinelas e percorre a revisão Amanda aos 48 meses em Chromium. Login, conta, clínica e dados clínicos vêm exclusivamente de `synthetic-clinical-api.mjs`; nenhuma requisição `/api/` é enviada à produção. O teste não certifica autenticação nem gravação clínica reais.

O Chromium da máquina Cloud usa um perfil sem a CA do proxy. O teste usa um relay local somente para GET/HEAD dos arquivos públicos: `fetch` do Node valida o TLS com a CA configurada e entrega os bytes ao Chromium pelo localhost. O teste não desativa a validação de certificados. Chamadas da aplicação a APIs são interceptadas e respondidas pela fixture sintética. Outras chamadas externas falham.

Com Node 24, Chromium e dependências instalados:

```sh
EXPECTED_COMMIT=<SHA-completo-da-main-publicada> npm run test:e2e:amanda-published
```

O workflow `Amanda published E2E` executa o mesmo comando após um deploy Vercel bem-sucedido, usando o SHA do workflow de deploy. O deploy Vercel já verifica a publicação canônica Cloudflare antes de concluir.

Cobertura real: conciliação de desfecho/apoio, reapresentação separada, edição preservada ao voltar ao roteiro, prévia desatualizada após perda de elegibilidade, escolha explícita para revisar a edição anterior, observação parcial após interrupção e descarte no logout seguido de novo login. A matriz etária, troca de clínica, expiração de tempo e leitor sem acesso continuam cobertos pelo E2E sintético local `tests/e2e/amanda.mjs`. Um ensaio autenticado no backend de produção exigiria credenciais e consentimento próprios; não é parte deste teste.

Rollback: reverter o commit que adiciona este teste, script, workflow e documentação. Nenhuma migração ou alteração funcional do produto é necessária.
