# Pacientes LIVE: data futura e arquivamento

Correção de segurança de cadastro e descoberta, com dados de teste exclusivamente sintéticos.

Após a abertura desta PR, a PR #1638 entrou no `main` com a recusa de nascimento futuro e a exclusão de arquivados da descoberta. O diferencial restante desta PR é omitir da lista/busca um cadastro legado ativo com data futura, além do E2E de interface e do ícone de arquivamento. A integração preserva a validação compartilhada da #1638.

- O cadastro e a edição LIVE rejeitam data de nascimento real posterior ao dia atual. O formulário também impede envio e limita o seletor de data.
- A listagem e a busca privada retornam somente pacientes com status `active`. O cursor continua avançando sobre os registros lidos, mesmo quando um registro é omitido.
- Registros legados com nascimento futuro ficam fora da lista e da busca após a publicação. Permanecem no backend para correção administrativa; a interface não executa exclusão definitiva.
- Na sessão LIVE, o botão e o diálogo dizem “Arquivar” e explicam que os dados permanecem no backend. A ação local antiga continua descrita como remoção.

Prova automatizada: `node --import tsx --test tests/unit/live-patient-discovery.test.ts` usa D1 local sintético para cadastro, edição, arquivo, busca e registro legado futuro. `npm run test:e2e:patient-safety-ui` verifica o bloqueio no cliente sem POST e o texto do diálogo em navegador sintético. Reversão: reverter o commit deste PR; nenhuma migração ou deleção de dados é feita.
