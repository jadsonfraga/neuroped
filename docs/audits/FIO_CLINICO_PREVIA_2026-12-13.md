# Fio Clínico: prévia sintética isolada

- No servidor de desenvolvimento apenas, defina `VITE_FIO_CLINICO_PREVIEW=1`, autentique com fixture e abra `/#/pre-consulta?fioDemo=1`. Não use pacientes reais. Não habilite em produção.
- `node --import tsx --test tests/unit/fio-clinico-preview.test.ts tests/unit/preconsulta-age-validation.test.ts tests/unit/preconsulta-prontuario.test.ts`
- `node tests/e2e/fio-clinico-preview.mjs`: Vite em loopback e API sintética; 320, 768 e 1024 px. Não grava nem envia dados clínicos.
- Escolha Primeiros anos, Escola e rotina ou Minha rotina, minha voz. Use somente as alternativas pré-preenchidas. Confirme uma primeira visita, compare com o retorno, simule pessoa responsável e adolescente separadamente, escolha uma estação mediada existente se disponível e confira a visão PRÉ da mesma sessão.
- A troca de papel é uma simulação, não prova isolamento entre usuários autenticados. A demonstração usa estado em memória, seleção manual e fontes fictícias; não é intake por convite, visão PRÉ real, integração ao prontuário, validação clínica ou piloto humano. A integração futura depende de contrato de guarda, vínculo por visita e por informante, seleção de estação aprovada, serviço de convite e testes de ponta a ponta com as permissões reais. Reverter os commits desta branch elimina a prévia sem migração.
