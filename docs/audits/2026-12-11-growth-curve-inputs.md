# Curvas de Crescimento: domínio da tabela e entrada inválida

Base auditada: `eb89883e4f5c58476df3404be9c182656802bfc5`.
Dados inteiramente fictícios, cálculo no cliente e navegador em loopback.

Antes, 25 anos + 99 meses, 999 kg, 999 cm e PC 999 cm resultavam em uma
idade de 33 anos e 3 meses, barras 99%ile e IMC 10,0. A idade fracionária
era truncada, valores zero/negativos não eram sinalizados, e 0 anos e 0
meses explícitos não mostravam a linha neonatal.

Agora o formulário exige partes inteiras (0–11 meses adicionais), aceita
somente idades cobertas pela compilação (0–216 meses) e não extrapola
nenhuma linha. Valores não finitos, zero ou negativos não são usados;
ausência permanece distinta de um valor inválido. Uma entrada inválida
não gera IMC a partir de peso/altura inválidos. A referência de PC termina
aos 60 meses e a de IMC por idade inicia aos 24, sem mudar essas regras.

**Limite desta correção:** não há limites de plausibilidade antropométrica
documentados para as tabelas simplificadas desta página. P3/P97 são
pontos de referência, não limites físicos. Um valor positivo extremo com
idade válida não foi bloqueado por um teto inventado. A equipe precisa
confirmar a referência canônica de plausibilidade antes de tratar esse
caso como corrigido. Não se afirma validação clínica das tabelas.

Provas: `node tests/e2e/curvas-growth-inputs.mjs` no Chromium, 3/3; as duas
regressões novas falham no baseline e as fronteiras PC/IMC preexistentes
passam. O teste de teclado de Curvas da auditoria de 10/12 passou (1/1).
Build local, `npm run check` e `npm run lint`: exit 0. O workflow
dedicado evita tocar nos gates atuais. Reversão: revert do commit; sem
esquema, API, migração, dados ou escrita clínica.
