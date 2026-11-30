# Gate de recuperação clínica: Prontuário e rascunho de laudo privado

Complemento local de [#1433](https://github.com/jadsonfraga/neuroped/pull/1433), preparado depois de [#1444](https://github.com/jadsonfraga/neuroped/pull/1444). O job `Verify NeuroPed` executa `npm run test:e2e:clinical-persistence` como etapa obrigatória de 12 minutos, sem tolerar falhas. O comando anterior `npm run test:e2e:prontuario-live` continua disponível para executar somente os dois casos de Prontuário.

## O que precisa passar

1. Criação de entrada do Prontuário LIVE após a perda da confirmação.
2. Correção de entrada do Prontuário LIVE após a perda da confirmação.
3. Pelo botão real **PDF sem assinar**, gravar um laudo privado, truncar a resposta após o 201 do Worker e conferir o arquivo por releitura. Deve ocorrer um único POST, um único armazenamento privado e recuperação de bytes/SHA-256 idênticos.
4. Repetir o fluxo com falha 503 na releitura. O app deve exibir **arquivamento a conferir**, preservar o download e permitir confirmar o documento por nova sessão autorizada, sem novo POST nem falso sucesso.

Prepara um único cliente autenticado, compila um único Worker Pages e cria D1 descartável independente em cada cenário, com tráfego externo sempre proibido para essas duas suítes. O runner fixa o Wrangler em 4.168.0 e reprova cenário com falha, timeout, falta de navegador, ou injeção que não tenha ocorrido. Escreve início, sucesso e tempo de cada caso no relatório; não captura automaticamente documentos em produção.

## Reprodução e ampliação

```bash
npm ci
npx playwright install --with-deps chromium
npm run test:e2e:clinical-persistence
npm run test:e2e:clinical-persistence:all
```

O último comando inclui mais quatro cenários de laudo no mesmo build: controle normal, dois cliques deliberados, troca de clínica durante a releitura e exclusão da versão posterior. A etapa obrigatória contém os dois casos de laudo que distinguem confirmação de incerteza, além dos dois de Prontuário. O modo ampliado é separado: o teto de 100 segundos por subprocesso permite 800 segundos para oito casos, sem contar instalação/compilação, fora da janela obrigatória de 12 minutos.

No ensaio local autenticado com Chromium, Pages e D1, o comando obrigatório passou 4/4 em 68 segundos (retorno 0). Os dois casos do laudo registraram um truncamento pós-201 cada; somente o caso de releitura indisponível registrou um 503 injetado.

Dados e usuários são inteiramente fictícios. Nenhuma assinatura, publicação, emissão, migração ou integração de produção foi testada ou acionada.

Rollback: reverter somente o commit deste gate restaura o comando obrigatório anterior de Prontuário e mantém as duas funcionalidades independentes.
