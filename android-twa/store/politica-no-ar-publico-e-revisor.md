# Política no ar, público-alvo e acesso do revisor — levantamento no código

> Levantamento de 2026-12-17 sobre a `main` (commit b38502c), para o Dr.
> Jadson decidir. **Nada foi publicado, alterado no site nem enviado ao
> Play.** Cada afirmação aponta o arquivo que a sustenta; **[CONFIRMAR]**
> marca o que o código sozinho não prova (variável de ambiente de produção,
> contrato de fornecedor, uso real). Não é parecer jurídico.

## 1. A política antiga ainda publicada — frase a frase

Arquivo servido: `client/public/privacy-policy.html` (título "NeuroPed
Escalas", atualizada em 27/03/2026). Também há `client/public/terms-of-use.html`
com o mesmo e-mail antigo. A política vigente do produto é outra: a página
`/privacidade`, gerada de `shared/legal.ts` (versão
`2026-10-06-rascunho-1`, ainda com trechos pendentes de revisão jurídica).

| # | Frase no ar | O que o código mostra hoje | Evidência |
|---|---|---|---|
| 1 | Senha "armazenada localmente, não transmitida a servidores externos" | **Errada.** Login é no servidor; a senha é enviada por HTTPS e guardada só como hash PBKDF2-SHA256 (100 mil iterações); sessão com token e renovação | `functions/api/auth/login.ts`, `functions/api/auth/_crypto.ts`, `functions/api/auth/_sessions.ts` |
| 2 | "Ao finalizar uma escala ou avaliação, o App envia automaticamente um relatório (...) para jadsonfraga@hotmail.com" | **Errada.** Nenhum envio automático ao Hotmail existe no código atual. O relatório abre um **rascunho no app de e-mail do próprio usuário**, que decide se envia. A rota `/api/send-report` do servidor Express legado manda só para o e-mail do próprio profissional logado e não existe nas funções do Cloudflare (produção) **[CONFIRMAR que o servidor Express não está no ar]** | `client/src/components/ClinicalReport.tsx` (`openEmailDraft`), `server/routes.ts` (`/api/send-report`); o e-mail só aparece nos dois `.html` |
| 3 | Contato: e-mail pessoal (Hotmail) | **Desatualizada.** A ficha da loja usa o canal do encarregado | `android-twa/store/ficha-loja-pt-br.md` |
| 4 | "Não compartilhamos (...) dados pessoais a terceiros" | **Errada.** O serviço usa fornecedores: Cloudflare (hospedagem, banco, Workers AI), Resend (e-mails), Asaas (cobrança) e Google Gemini (vídeo, só se ativado) | `shared/legal.ts` seção 4, `functions/api/integrations/obs60/_video.ts`, `functions/api/live/escuta/index.ts` |
| 5 | "NÃO coleta (...) fotos, microfone" | **Errada como regra geral.** Há gravação de áudio opcional pela equipe (Escuta Clínica, transcrita no Cloudflare Workers AI, liga só com `ESCUTA_ENABLED`), vídeo opcional (OBS60 → Google Gemini, liga só com flags de privacidade) e câmera usada localmente (laboratório de olhar: só números saem do aparelho) **[CONFIRMAR quais flags estão ligadas em produção]** | `client/src/lib/escutaRecorder.ts`, `functions/api/live/escuta/index.ts`, `functions/api/integrations/obs60/_video.ts`, `client/src/features/eye-lab/source.ts` |
| 6 | "Banco SQLite (...) criptografia em trânsito" | **Incompleta.** Banco Cloudflare D1; contatos da lista de espera e dados clínicos são cifrados em repouso pela aplicação, isolados por clínica | `shared/legal.ts` seção 5, `functions/api/tenant/_crypto.ts` |
| 7 | "Retidos enquanto o profissional usar; exclusão a qualquer momento" | **Errada.** Prontuário tem guarda legal de 20 anos do último registro; exclusão de conta por página pública + pedido autenticado, resposta em até 15 dias, sem apagar prontuário dentro do prazo | `shared/legal.ts` seções 6–7, `functions/api/auth/account-deletion-request.ts` (PR #1744, commit 57d0da8 na `main`) **[CONFIRMAR no ar]** |
| 8 | "Não é destinado ao uso direto por menores" | **Errada hoje.** Há atividades públicas feitas para a criança usar (ver seção 2) | `client/src/lib/publicRoutes.ts` |
| 9 | Fala de um app só para profissionais ("NeuroPed Escalas") | **Desatualizada.** O app atual também atende famílias, recepção e lista de espera | `shared/legal.ts` seção 2 |

**Recomendação:** não informar `/privacy-policy` ao Play. Usar `/privacidade`
depois da revisão jurídica e retirar ou redirecionar a página antiga — as duas
decisões são do Dr. Jadson (publicar muda o site).

## 2. Público por módulo — o que entra no app Android

O TWA abre o site inteiro, então a versão Android tem **tudo** o que o site
tem. Mapa pelos acessos do código (`client/src/lib/publicRoutes.ts`,
`client/src/App.tsx`):

| Grupo | Módulos (rota) | Quem usa | Acesso |
|---|---|---|---|
| Profissional | Prontuário, escalas, filtro, farmacologia, agenda da recepção, documentos, Escuta, OBS60 | Médico, equipe, recepção (adultos) | Login da equipe |
| Profissional aplicando com a criança | Circuito Amanda 60 (`/amanda`), circuitos `/superpowers-circuito-*`, atividades guiadas, Social Mind | **A criança faz as tarefas na tela**, com o profissional aplicando e registrando | Login da equipe |
| Cuidador | `/familia`, `/portal-familia`, `/agendar` (contato/lista de espera, sem reservar horário), `/pre-retorno`, orientação parental, marcos, glossário, exclusão de conta | Pais e responsáveis (adultos) | Público ou link da clínica |
| Uso direto pela criança | `/brincando-e-aprendendo`, `/missao-saude`, `/portal-familia/alfabetizacao`, `/caa` (CAA · Vou Falar) | **Criança**, em casa, com ou sem o responsável ao lado | Público, sem login; o código declara que não guardam dado clínico **[CONFIRMAR que nenhuma delas envia dado ao servidor]** |

**Consequência (regra do Play, Público-alvo e conteúdo):** só se marcam as
faixas para as quais o app foi projetado; se qualquer faixa infantil for
marcada, o app inteiro segue a Política para Famílias, e público misto exige
tela neutra de idade. Marcar só 18+ com os módulos da última linha no app
seria declaração que não descreve o uso real.

**Caminhos possíveis (decisão do Dr. Jadson):**

1. **Recomendado para o primeiro teste interno — app Android só para
   adultos:** esconder no app Android os módulos de uso direto pela criança
   (detectar a abertura pelo TWA e não mostrar essas rotas; elas continuam
   no site) e declarar **18+**. O Circuito Amanda fica, porque é instrumento
   aplicado pelo profissional, com login. Contra: as famílias não acham as
   brincadeiras no app; exige uma PR pequena antes do envio.
2. **Público misto (adultos + faixas infantis):** manter tudo, marcar as
   faixas infantis reais, implementar tela neutra de idade e cumprir a
   Política para Famílias (sem anúncios — já é o caso —, dados de criança
   declarados). Mais trabalho e revisão mais rigorosa.
3. Declarar 18+ sem mudar o app: **não recomendado** (declaração imprecisa,
   risco de rejeição ou remoção).

**Decisão do Dr. Jadson em 2026-12-17: caminho 1.** O app abre o site com
`?app=android` (`startUrl` do modelo); `client/src/lib/androidApp.ts` marca
só aquela aba e esconde as quatro rotas da última linha (menu, Espaço das
Famílias, Portal e Plano da Família; quem digita a rota volta a `/familia`).
No navegador nada muda. Teste: `tests/unit/android-app-hidden-routes.test.ts`.

## 3. Conta de teste para o revisor do Google

Nada criado. Quando for o envio:

- Conta **nova e sintética**, nunca o login clínico do Dr. Jadson nem de
  ninguém da equipe; numa clínica de demonstração separada, só com pacientes
  fictícios (nome, data de nascimento e registros inventados, marcados como
  fictícios).
- Papel mínimo para revisar: ver agenda, prontuário fictício, escalas e área
  da família; sem acesso a faturamento nem a dados de outra clínica.
- Credencial informada **só** no campo "Acesso ao app" do Play Console, com
  instruções curtas: login → prontuário fictício → contato/lista de espera
  (sem reserva de horário).
- Criar na véspera do envio, desativar depois da aprovação **[Dr. aprova]**.

## 4. Declaração de app de saúde — ajuste

Somar ao texto de `ficha-loja-pt-br.md`: escuta clínica por áudio (opcional,
pela equipe, áudio não guardado) e análise de vídeo com IA (opcional,
desligada por padrão) **só se estiverem ligadas na versão enviada**
[CONFIRMAR]; atividades educativas para crianças, sem coleta clínica, se o
caminho 2 for escolhido.
