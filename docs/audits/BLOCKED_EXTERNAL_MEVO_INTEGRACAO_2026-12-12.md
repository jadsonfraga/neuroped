# BLOCKED_EXTERNAL_MEVO_INTEGRACAO_2026-12-12

**Sistema:** Mevo Receita Digital (integração com PEP próprio)
**Estado:** camada interna pronta atrás de flag desligada; emissão real bloqueada
por parceria/credencial ainda não concedidas.

## Evidência oficial pública (consultada em 2026-12-12)

- Consultórios particulares: plataforma Mevo 100% gratuita, assinatura digital
  embarcada — https://mevo.com.br/solucoes/mevo-receita-digital
- Hospitais/clínicas/operadoras: "Integração nativa nos principais HIS / PEP
  do mercado" e assinatura embarcada integrada às certificadoras nacionais
  (mesma página). Nenhuma documentação pública de API/SDK/iframe, sandbox ou
  preço de integração foi localizada em mevo.com.br nessa data.
- Canais oficiais publicados: instituições `cs@mevo.com.br`, prescritores
  `ajuda@mevo.com.br`, parceiros `parceiros@mevosaude.com.br`.
- RDC 1.000/2025/SNCR: numeração única via integração da plataforma com a
  Anvisa; certificado ICP-Brasil indispensável; Notificações A/B1/B2 e
  Especial passam a digitais com integração; RCE e retenção já amplamente
  eletrônicos — https://mevo.com.br/blog/mevo-explica-tudo-o-que-voce-precisa-saber-sobre-a-nova-norma-da-anvisa-para-receituarios-eletronicos

## Permissão/ação exata que falta

1. ~~Dr. Jadson aprova e envia a solicitação~~ **Feito:** solicitação de
   integração enviada à Mevo em 12/12/2026 às 11:04 (America/Recife),
   aguardando resposta. Checklist de homologação/farmácia:
   `docs/operacao/MEVO_HOMOLOGACAO_FARMACIA.md`.
2. Mevo responde com modelo comercial (custo de integração/mensalidade para
   clínica), documentação técnica, ambiente de homologação e credenciais.
3. Homologação com dados sintéticos: emitir, farmácia validar/dispensar em
   ambiente de teste, cancelar, status e idempotência.
4. Só então ligar a flag `mevo_prescription` da clínica e testar receita
   real autorizada pelo médico, validada em farmácia de verdade.

## Risco de não executar

Sem integração, a receita continua saindo pela plataforma Mevo do consultório
(gratuita, fora do NeuroPed) ou pelo BoaConsulta. Aposentar o BoaConsulta
segue NO-GO enquanto a receita integrada não estiver validada em farmácia.

## Como verificar a conclusão

Credencial de homologação recebida + testes de homologação verdes + receita
de teste autorizada dispensada em farmácia + registro quem/quando/status no
prontuário + flag ligada só para a clínica.
