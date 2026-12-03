# Ferramentas do tablet no menu principal

Na seção **Atendimento**, há três entradas destacadas com rotas próprias:
**Só tablet**, **Observação Motora** e **Guia Neurológico**. São os mesmos
componentes e dados do Exame via Assistente. O acesso original, com
Roteiro presencial e Só tablet, é preservado para quem já o utiliza.

Os guias de referência são somente leitura. Para anotar o que ocorreu em
uma atividade, use Só tablet. As notas são temporárias e sair requer
confirmação se houver registro. Nenhum guia muda o alcance do exame:
antes de 2 anos a tela serve à equipe; tônus e cutâneo-plantar não são
examinados no tablet. As três novas rotas preservam os mesmos papéis e
a exigência de sessão remota do Exame via Assistente.

## Verificação e reversão

- Testes de acesso, rotas conhecidas e navegação.
- `node --import tsx tests/e2e/exam-tablet.mjs` em Chromium com usuária sintética:
  menu, aula original, páginas próprias, limites dos guias e retenção ao cancelar.
- O smoke autenticado publicado verifica destinos sem escrita clínica.
- Fazer revert apenas do squash deste PR e publicar pelo fluxo oficial.
  Não há alteração de dados nem migração.
