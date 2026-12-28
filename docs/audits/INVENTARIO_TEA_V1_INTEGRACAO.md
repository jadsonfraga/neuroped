# Inventário Observacional de TEA NeuroPed v1.0 — integração (flag desligada)

Ordem do titular (21/12/2026). Fonte autoral: kit `NeuroPed_Inventario_TEA_v1`
(JSON próprio + LEIA-ME), importado verbatim em
`shared/inventario-tea/catalogo-v1.json` e normalizado pelo adaptador
`shared/inventario-tea/index.ts`, preservando ID (NPTEA-T/P/J), fonte de cada
faixa e a versão 1.0.

## Natureza e limites (inegociáveis, do LEIA-ME)

Roteiro observacional autoral em avaliação. **Sem escore, sem soma de itens,
sem ponto de corte, sem classificação de risco, sem nível de suporte e sem
diagnóstico automático** — nenhuma função de totalização existe no módulo.
A síntese nasce com o estado `exige_revisao_medica` e só o médico a marca
revisada; salvar síntese nova devolve o estado a "exige revisão médica".

## Desenho

- **Flag dupla, desligada**: servidor `INVENTARIO_TEA_ENABLED` (ausente do
  `wrangler.toml`) e build `VITE_INVENTARIO_TEA_ENABLED` (ausente do workflow
  de deploy). Sem a flag, os endpoints respondem 503 antes de qualquer
  leitura e o painel nem é montado.
- **Migração 0057** (aditiva, versionada, **não aplicada em produção**):
  `live_inventario_tea_aplicacoes` + `live_inventario_tea_registros`.
  Aplicar só antes de ligar a flag, após a palavra do titular.
  Rollback: `DROP TABLE` das duas (registrado no cabeçalho da migração).
- **Aplicação** vinculada a (versão 1.0, atendimento, pessoa avaliada);
  informante = responsável. Seleção de faixa por meses completos, limites
  inclusivos 0–227; idade ausente ou fora da faixa = seleção explícita
  obrigatória; idade corrigida/adaptação manual exige justificativa.
- **Três trilhas separadas** (`familia`, `escola`, `clinica`); atividades (J)
  admitem múltiplas amostras, cada uma com a condição de observação do enum
  do kit — "Não observado com oportunidade" ≠ "Sem oportunidade ou
  inconclusivo". Textos clínicos cifrados (`encryptClinicalJson`).
- **Regressão**: registro com perda de habilidade acende `regressao=1` na
  aplicação no mesmo batch e devolve o alerta na resposta — destaque
  imediato, sem esperar o fim do inventário.
- **Família** (`/api/public-inventario-tea`, sessão familiar do Login da
  Família): vê/responde **somente** transversais (T) e perguntas (P) da faixa
  autorizada da aplicação em andamento; nunca J, nunca as outras trilhas,
  nunca a síntese. Reenvio com o mesmo `clientRequestId` é deduplicado
  (índice único por aplicação) — falha de rede não duplica relato.
- **Edição concorrente**: `versao_registro` é o cadeado otimista de
  síntese/revisão/conclusão; versão velha = 409.

## Homologação sintética (LEIA-ME, item 5)

Suíte `npm run test:inventario-tea` (catálogo + API com D1 descartável e
duas crianças fictícias da mesma clínica + estática de UI):

- bordas etárias 0, 5/6, 227, 228 e idade ausente — provadas na criação;
- troca de pessoa — aplicação de A fora da lista de B e 404 ao abrir como B;
- sessão vencida — família recebe 410;
- acesso cruzado — família×profissional (401 sem sessão), pessoa×pessoa
  (403 ao responder na aplicação alheia), clínica×clínica (403) e recepção
  sem `clinical.read` (403);
- impressão — área dedicada `inventario-tea-print` + botão (teste estático);
- campos vazios — criação sem informante e registro vazio recusados (400);
- perda relatada — alerta de regressão na resposta e no detalhe, nas duas
  superfícies (equipe e família);
- edição concorrente — síntese com versão consumida = 409;
- falha de rede — reenvio com o mesmo `clientRequestId` deduplicado nas
  duas superfícies, contagem de linhas = 1.

## Liberação

Esta entrega é código mergeado/deployado **com a flag desligada** e a
migração **não aplicada**. Ligar exige, nesta ordem: aplicar a 0057 em
produção, ligar `INVENTARIO_TEA_ENABLED` + `VITE_INVENTARIO_TEA_ENABLED` e a
palavra do titular após esta homologação.

## Ativação em produção (21/12/2026)

Autorização do titular em 21/12/2026: "Liberar o Inventário TEA em
produção", após o relatório de homologação sintética acima. Pacote de
ativação (um PR, padrão das ativações 0055/0056):

1. `wrangler.toml`: `INVENTARIO_TEA_ENABLED = "true"` em `[vars]`.
2. `deploy-cloudflare.yml`: `VITE_INVENTARIO_TEA_ENABLED: "true"` no env
   da etapa "Compilar frontend para Cloudflare Pages" e passo novo
   "Migrar D1 — Inventário TEA (0057)" logo após o da 0056 —
   pré-requisitos (clinics, users, live_patients,
   family_access_credentials), aplicação idempotente da 0057 e
   verificação fail-closed de 2 tabelas + 4 índices.
3. Testes de contrato atualizados para o estado ligado (asserções de
   presença da flag, sem afrouxar nenhuma verificação).

Prova pós-deploy registrada no corpo do PR de ativação: log do passo de
migração (contagens verificadas), `deploy-check.json` com o SHA do merge,
`/api/health` ok e os endpoints pós-gate (`/api/public-inventario-tea`
sem sessão deixa de responder 503 `INVENTARIO_TEA_DISABLED` e passa ao
erro de sessão da família; `/api/live/inventario-tea` sem autenticação
segue 401). A ativação não cria aplicação nem registro.
