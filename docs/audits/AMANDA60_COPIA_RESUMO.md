# Circuito Amanda 60 e o limite do prontuário

Base 9543607802de, escopo da matriz CIRCUITO_AMANDA_60_MATRIZ.md.
A aplicação continua temporária. Não há gravação automática, vínculo
novo, mudança do roteiro, truncamento ou alteração do limite clínico.

Em 48 meses, pausa e retomada, o conjunto de resumo e revisão teve
2.312 caracteres. Tentativa sintética de colá-lo em um campo de anamnese
do prontuário foi rejeitada com 400 CLINICAL_CORE_VALIDATION_ERROR.
O contrato valueText permite 1.000. A revisão integral continua disponível.
Agora é possível copiar apenas o resumo existente e conferir o tamanho
antes da transferência manual. Se exceder o limite, o texto não é cortado.

Base da suíte circuito-amanda-60 verde. O teste de navegador adicionado
falhou em 0 !== 1 para a ação separada. Após o ajuste,
node tests/e2e/circuito-amanda-60.mjs passou (0) em 1024 e 320, com
verificação do clipboard contra o texto exibido e preservação da cópia
completa. O backend desta suíte de interface é sintético. A recarga
da própria aplicação continua descartando a sessão conforme o contrato.

Rollback pela reversão do commit, sem alteração em dados ou flags.
