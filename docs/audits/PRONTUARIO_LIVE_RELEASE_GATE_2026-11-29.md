# Consolidação: recuperação do Prontuário LIVE no gate de verificação

Relacionado a [#1432](https://github.com/jadsonfraga/neuroped/pull/1432), mas propositalmente independente do guard concorrente daquele PR.
Base auditada: `027da9878640921518ed77d1bef28a72794e92c3`.

## Antes e depois

- **Antes:** a suíte técnica executava contratos e smokes clínicos, mas o ensaio existente da perda da resposta depois da gravação no Prontuário dependia de montar manualmente o bundle e uma instância local. Não havia invocação desse ensaio pelo job Verify NeuroPed.
- **Depois:** o job Verify NeuroPed executa `npm run test:e2e:prontuario-live` sem tolerar falha, antes de concluir build e verificação. Cada cenário usa um Chromium autenticado, o Worker Pages compilado e um D1 sintético descartável. A resposta é interrompida **depois** do Worker devolver 201; uma falha não exercitada reprova o ensaio existente. Há casos distintos para criação e correção, com releitura da ficha e conferência de versões persistidas.
- O teste não usa configuração de produção, conta real nem dados reais. O navegador aponta para loopback e o Worker do Prontuário tem todo tráfego externo interceptado: qualquer tentativa reprova o teste. Nada é enviado nem publicado por este gate.

## Reproduzir

Node 24 e dependências instaladas pelo lock do projeto. O script instala o Wrangler 4.168.0 em uma pasta descartável independente do lock do app. Em local sem acesso de download, `NEUROPED_E2E_TOOLCHAIN_ROOT` pode apontar para uma instalação prévia da mesma versão. Chromium precisa estar instalado; indisponibilidade não vira aprovação.

```bash
npm ci
npx playwright install --with-deps chromium
npm run test:e2e:prontuario-live
```

## Evidência local

- Node 24.22.3, Chromium local, Wrangler 4.168.0: `npm run test:e2e:prontuario-live` terminou com código 0.
- O build autenticado e o Worker Pages compilaram. Criação e correção com resposta interrompida, releitura e trilha persistida passaram em instâncias D1 distintas.
- O navegador recusou destinos fora do loopback; o ensaio concluiu sem o Worker tentar comunicação externa.

## Limites e reversão

A prova não aplica a correção concorrente nem substitui a contagem somente leitura de versões ativas duplicadas em produção exigida pelo #1432. Não cobre ainda a confirmação de arquivamento de laudos do #1433 nem altera gates ou fluxos de assinatura, Agenda, PANTY e entrega. A obrigatoriedade para merge continua dependendo das regras de proteção atuais do repositório, que não são modificadas. O workflow de deploy também não é alterado.

Reverter apenas o commit deste PR reverte a etapa adicional e a proteção do ensaio; não há migração, ajuste de configuração clínica ou código de produção a reverter.
