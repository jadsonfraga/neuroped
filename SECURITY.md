# Security Policy & Checklist

## Reportar vulnerabilidade

Use o canal privado:
- WhatsApp: (87) 9 9109-7371
- Endereco: Rua Raimundo Lacerda, 001 — Sao Jose, Petrolina/PE — 56302-470

**NAO** abra issue publica para vulnerabilidades.

SLA:
- Confirmacao de recebimento: 72h
- Avaliacao inicial: 7 dias
- Patch critico: 14 dias
- Patch alto: 30 dias
- Patch medio/baixo: 90 dias
- Confidencialidade pre-disclosure: 90 dias apos patch

## Histórico de Correções Críticas

| Data | Severidade | Arquivo(s) | Problema | Correção |
|------|-----------|------------|----------|----------|
| 2026-06-13 | CRITICO | `localUnlock.ts`, `PasswordGate.tsx`, `PinGate.tsx`, `auth/routes.ts` | PIN/hash local e ponte PIN -> JWT permitiam ataque offline e sessao compartilhada | Desativado. Areas clinicas exigem login nominal no backend seguro. |
| 2026-05-08 | 🔴 CRÍTICO | `PasswordGate.tsx`, `pacientes.tsx`, `paciente-detalhe.tsx` | PIN historico hardcoded em plain text no codigo frontend | Removido do texto claro; modelo de PIN global desativado em 2026-06-13 |
| 2026-05-08 | 🟠 ALTO | `PasswordGate.tsx` | `simpleHash()` trivialmente reversível usado para autenticação | Substituído por `crypto.subtle.digest("SHA-256")` nativo do browser |

---

## Checklist de seguranca

### Codigo

- [x] Senhas com bcrypt cost 12, nunca em texto puro
- [x] JWT HS256 com `NEUROPED_JWT_SECRET` minimo 32 chars
- [x] Refresh token com hash SHA-256 em DB
- [x] Rotacao de refresh com deteccao de reuso e revogacao de sessoes ativas do usuario afetado
- [x] Lockout: 5 falhas = 15 min de bloqueio
- [x] Validacao Zod em toda entrada
- [x] Audit log em todo evento sensivel
- [x] Erros de auth genericos (nao vazam se email existe)
- [x] PBKDF2 100k iteracoes para derivacao de chave AES
- [x] AES-256-GCM com IV aleatorio por mensagem
- [x] HMAC-SHA256 para hash determinístico (CPF pesquisavel)
- [x] CSP restritiva (default-src 'self', frame-ancestors 'none')
- [x] HSTS preload
- [x] X-Frame-Options DENY
- [x] X-Content-Type-Options nosniff
- [x] Referrer-Policy strict-origin-when-cross-origin
- [x] Permissions-Policy bloqueando camera/mic/geo/payment

### Rate limiting

- [x] /api/* global: 100 req/min
- [x] /api/auth/login: 5 / 15min (skipSuccessfulRequests)
- [x] /api/send-report: 10 / hora
- [x] /api/* writes: 30 / min

### CORS

- [x] Restrito a origens explicitas via `CORS_ORIGINS`
- [x] credentials: true requer origem na whitelist
- [x] Methods explicitos (sem wildcard)

### Cookies

- [x] cookie-parser configurado
- [ ] httpOnly flag (TODO: migrar tokens para cookies httpOnly em producao)
- [ ] Secure flag em producao (HTTPS only)
- [ ] SameSite Strict ou Lax conforme caso de uso

### Banco de dados

- [x] Foreign keys habilitadas (`PRAGMA foreign_keys = ON`)
- [x] WAL mode para concorrencia
- [x] Indexes em colunas de busca (email, role, eventType)
- [x] Cascade delete onde apropriado
- [x] `set null` em FKs para audit logs (preserva historico)
- [ ] Migracao para Postgres em producao (TODO)
- [ ] Backup automatico (TODO via provedor)
- [ ] Encryption at rest no nivel do disco (provedor)

### Dependencies

- [ ] `npm audit` sem high/critical (rodar antes de cada deploy)
- [ ] Renovacao trimestral de dependencias
- [ ] Lockfile committed

### Secrets

- [x] `.env` no gitignore
- [x] `.env.example` documenta todas as vars necessarias
- [x] Validacao em runtime: faltar var crash imediato
- [ ] Vault/Key Management Service em producao (TODO)
- [x] Rotacao de chave: documentada (mas implica re-encrypt)

### Logs

- [x] Audit log com IP, UA, user, timestamp
- [x] Redacao de campos sensiveis (password, token, cpf) em metadata
- [x] Sem dados sensiveis em stdout em producao

### Monitoring (recomendado em producao)

- [ ] Sentry ou Honeybadger para errors
- [ ] Uptime check (UptimeRobot, BetterStack)
- [ ] Alerta de tentativas de login falhas em massa

### Web

- [x] HTTPS obrigatorio (configurar no provedor)
- [x] HSTS preload list
- [x] Service Worker com cache controlado
- [x] Headers de seguranca via helmet

### Frontend

- [x] sessionStorage para tokens (volatil ao fechar aba)
- [x] Refresh automatico em 401
- [x] Evento `auth:expired` para redirecionar
- [x] RouteGuard em rotas sensiveis
- [x] Role-based UI (esconder admin features se nao admin)

## Threat model resumido

| Ameaca | Mitigacao |
|--------|-----------|
| Credential stuffing | Lockout + rate limit + bcrypt cost 12 |
| Brute force JWT | HS256 com secret 32+ chars + rotacao |
| Token theft (XSS) | sessionStorage volatil; CSP restritiva |
| CSRF | SameSite + verificacao Origin |
| SQL injection | ORM Drizzle (parametrized) |
| Data tampering | AES-GCM auth tag + HMAC integrity |
| Insider threat | Audit log imutavel + role separation |
| Replay attack | Refresh token rotation + JTI em access |
| Denial of service | Rate limit + Cloudflare em front |
| Data leak | Field-level encryption + redacao de logs |

## Lista de portas/servicos

- 5000 (HTTP local) — proxy reverso (nginx/caddy) deve servir 443 em producao
- 587/465 (SMTP outbound) — para envio de email
- 5432 (Postgres) — apenas se usar Postgres direto em producao (preferir socket interno)

Bloquear todas as outras portas no firewall.

---

Documento atualizado em 2026-05-07. Revisar a cada release significativa.

## Verificação em duas etapas (TOTP) — login da equipe

- **Opcional por conta (padrão):** cada profissional ativa em *Preferências →
  Verificação em duas etapas*: senha atual → QR no aplicativo autenticador →
  primeiro código → 10 códigos de recuperação exibidos uma única vez.
- **Login com fator ativo:** a senha certa devolve só um desafio de uso único
  (`/api/auth/login` → `{ mfaRequired, mfaToken }`); a sessão só nasce em
  `/api/auth/mfa/verify` com o código do aplicativo ou um código de recuperação.
- **Limites:** desafio de 5 minutos e 5 tentativas; cada erro conta no bloqueio
  da conta (5 falhas → 15 min) e no limite distribuído por IP; a senha certa
  sozinha não zera o contador; o mesmo código TOTP não vale duas vezes.
- **Segredos:** o segredo TOTP fica cifrado com o keyring operacional
  (`OPERATIONAL_DATA_KEY`, envelope v2 com AAD ligada à conta); códigos de
  recuperação e desafios ficam só como SHA-256. Sem a chave, a ativação falha
  fechada (503) e nada é gravado. Nada disso vai para log.
- **Exigência para toda a equipe:** `AUTH_MFA_REQUIRED = "true"` em
  `wrangler.toml` `[vars]`. **Desligada por padrão; ligar é decisão do
  titular** (decidido em 23/12/2026: ligar em 04/01/2027). Ligada, quem não ativou só alcança `/api/auth/me`, a troca de
  senha e a ativação (`403 MFA_ENROLLMENT_REQUIRED` no resto), e a tela pede a
  ativação. Desligar o fator da própria conta passa a ser recusado.
- **Isentos:** login de visitante (somente escalas) e a conta técnica E2E.
- **Perda do celular e dos códigos:** o administrador remove o fator da conta
  no banco (`DELETE FROM auth_mfa_factors WHERE user_id = ?`, junto com
  `auth_mfa_recovery_codes`) após confirmar a identidade da pessoa.
- **Rollback:** remover `AUTH_MFA_REQUIRED` (se ligado) e publicar. A tabela da
  migração 0058 é aditiva; reverter o código volta ao login só com senha.
- Cobertura: `tests/unit/auth-mfa.test.ts`.
