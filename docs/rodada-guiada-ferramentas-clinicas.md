# Rodada guiada: comunicação, interação e tablet

As páginas próprias e os guardas de acesso continuam os mesmos. A rodada usa
um componente compartilhado de navegação por etapas. Os números indicam
apenas onde a equipe está no fluxo: não medem o desempenho da criança.

| Página | Antes | Agora |
| --- | --- | --- |
| Social Mind | Botões de navegação por tela | Trilha com etapa atual, objetivo e ações disponíveis: preparar, aplicar, revisar. |
| Pragmática | Recorte de tarefas por filtros | Mesma trilha, com seleção rápida e reversível de compreensão ou expressão. |
| Habilidades Sociais | Seleção, observação e revisão em uma página | Etapas destacadas apontam para a faixa, a proposta por idade e a revisão do registro, com foco por teclado. |
| Só tablet | Acesso direto aos dois cartões da faixa | Escolha numerada e confirmação de quantas atividades desta faixa tiveram registro. Não há obrigação de aplicar as duas. |
| Observação Motora | Roteiro de referência por idade | Etapas de preparação, observação e revisão de limites; o roteiro segue acessível. |
| Guia Neurológico | Domínios e limites por faixa etária | Mesma trilha com limites explícitos, incluindo tônus e cutâneo-plantar como não examinados no tablet. |

Sem temporizador, recompensa, resposta sugerida para a criança ou estimulação
automática. Não há alteração de critérios, faixa, registro clínico, permissões,
serviços ou banco. Avançar ou clicar numa etapa não cria um achado. Os fluxos
existentes de pausa, recusa, proteção de notas e revisão são preservados.

## Verificação e reversão

Executar `npm run check`, `npm run test:clinical-assistant-guide`,
`npm run test:social-mind` e os E2Es de Social Mind, com dados sintéticos.
Os testes das páginas próprias cobrem a trilha no teclado, o filtro rápido,
o status de registro, o guia de referência, o foco visível com texto ampliado
em retrato e paisagem, e o cancelamento protegido.
Para reversão, reverter apenas o squash desta rodada no fluxo oficial. Não
há migração, alteração de configuração ou alteração de acesso a reverter.
