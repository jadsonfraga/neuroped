# Publicação do Social Mind 2.0

O fluxo canônico publica `main` no Cloudflare Pages com Pages Functions e D1. A Vercel publica o espelho somente quando o backend serve o mesmo commit. A confirmação exige sucesso nos workflows, o SHA dos dois provedores e o health canônico.

| Etapa | Registro |
| --- | --- |
| Branch | `feat/social-mind-2` |
| Base examinada | `e811a4cb`, atualizada para `2ac63d7e` |
| Pull request e merge | A confirmar no GitHub |
| Deploy Cloudflare Pages | A confirmar |
| Deploy Vercel | A confirmar |
| Verificações pós-deploy | A executar |

## Reversão

Abra um PR de revert do commit de merge e execute os gates e os workflows de publicação usuais. Confirme os dois sentinelas e o health no SHA da reversão. O módulo usa o esquema já aplicado de avaliações, respostas e documentos do Clinical Core. O rollback do código conserva os registros já vinculados ao prontuário.
