# Retorno de uma escala ao filtro clínico

O limite de tempo aparecia na URL, mas não era persistido no contexto da
aba. Ao abrir uma escala e voltar, a URL divergente era interpretada como
um novo perfil e substituía a busca privada. A sessão, a URL e a detecção
de espelho agora usam o mesmo limite normalizado: inteiro de 1 a 180
minutos. O fluxo de um perfil novo e o modo efêmero não herdam esse limite.

O teste de navegador abre a aplicação pelo link real dos resultados,
preenche o Q-CHAT-10 sintético, confere o PDF e volta com o histórico.
Confere consulta privada, limite de tempo e perfil sem reinjetar a sessão.
A busca livre fica fora da URL, e nenhum dado é persistido no servidor
por este teste de navegação. O teste falhava no retorno antes da correção.

Reversão: revert do commit. Nenhuma migração, mudança de escore, recomendação
ou regra clínica.
