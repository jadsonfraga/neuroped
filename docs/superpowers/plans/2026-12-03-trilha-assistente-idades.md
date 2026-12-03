# Trilha da assistente nas seis páginas
1. Estender a prova no navegador: seleção granular, limites do catálogo, primeira ação, ausência de registro automático e retenção dos bloqueios.
2. Integrar o mesmo cartão de orientação, com preparo, observação e ação de destaque. Usar apenas instruções existentes das atividades ou guias; não criar indicadores de desempenho.
3. Acrescentar busca de faixa por idade informada no Só tablet, Habilidades Sociais, Observação Motora e Guia Neurológico. Zero meses exige seleção manual entre as faixas neonatais; o sistema não tenta adivinhar o dia. Social Mind e Pragmática preservam a idade em meses, perfil, acesso e faixas próprias.
4. Validar as seis páginas no navegador com dados sintéticos, além de tipos, guardas e suítes afetadas. Reversão: reverter somente este lote; não há migração, mudança de acesso ou persistência nova.

## Comportamento entregue
- Só tablet: a primeira proposta da faixa pode ser aberta diretamente. A segunda permanece disponível e a assistente não precisa aplicar as duas. A tela permanece com a equipe para as atividades mediadas.
- Observação Motora e Guia Neurológico: o cartão inicial mostra o foco da faixa e leva ao roteiro. É referência, não ficha de exame; não pede manobras e não grava achados. Tônus e cutâneo-plantar continuam não examinados neste modo.
- Habilidades Sociais: mostra o convite e a observação da faixa antes de ir ao registro. Navegar não classifica nem cria observação.
- Social Mind e Pragmática: a sugestão existente fica logo abaixo da idade e leva à preparação da tarefa, não à tela da criança. Perfil, filtros, pausa, revisão e autorizações existentes continuam válidos. A faixa continua de 12 a 215 meses.
- As demais páginas preservam as 17 faixas já existentes até 239 meses. A busca por meses não inventa uma tarefa diferente para cada mês. Seleções ficam apenas na tela; não são transferidas para outra criança, aba, URL ou prontuário.

## Prova
A regressão do navegador falhou antes de implementar a busca de faixa. A matriz unitária verifica 1 a 239 meses, sem inferir o dia de vida a partir de zero meses. O Chromium usa dados sintéticos; esta prova da interface não comprova a sessão profissional em produção.
