# Da pergunta pré-consulta ao rascunho de combinado

O médico edita ou escreve uma pergunta observável e, se quiser reaproveitá-la, escolhe família/escola e um prazo futuro. “Revisar no prontuário” abre a ficha do mesmo paciente e preenche os três campos. Não leva a identificação do informante, os trechos de origem ou o restante do resumo. Não registra combinado, autoriza destinatário, gera acesso ou envia mensagem nesse passo.

O rascunho fica sozinho em memória por no máximo 60 segundos e é consumido uma só vez depois de carregado o prontuário autorizado; conta, geração da sessão, clínica e paciente devem coincidir. Recarregar apaga o rascunho. URL só carrega o ID do prontuário (como a navegação existente) e um indicador sem conteúdo; texto não passa pela URL, histórico, storage, serviço externo ou API. A etapa de gravar e gerar acesso continua desabilitada sem a autorização explícita e independente do destinatário no formulário de Combinados.

Testes: `node --import tsx --test tests/unit/previsit-followup-handoff.test.ts` verifica escopo, consumo único, troca de sessão e prazo/formato inválidos. Depois de compilar o cliente, `NP_PREVISIT_FOLLOWUP=1 npm run test:e2e:resumo-pre-consulta` verifica a navegação na interface com dados fictícios, a autorização desmarcada, ausência de escrita e descarte ao recarregar. O teste de entrega real da atualização de Combinados é separado.

Reversão: reverta só o commit da ponte para manter o resumo independente com cópia deliberada e preservar os Combinados. A ponte não exige migração própria.
