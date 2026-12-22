-- 0057 — Inventário Observacional de TEA NeuroPed v1.0: aplicações e registros.
--
-- VERSIONADA, NÃO APLICADA EM PRODUÇÃO. Aplicar só antes de ligar a flag
-- INVENTARIO_TEA_ENABLED, após a homologação sintética e a palavra do
-- médico/responsável (mesmo padrão da 0056 do BrincaMente).
--
-- Modelo de confiança (mesmo padrão do Login da Família, 0053, do Seguimento
-- Online, 0055, e do BrincaMente, 0056):
--  1. a aplicação é vinculada a (versão do catálogo, atendimento, pessoa
--     avaliada) e o informante é o responsável; clinic_id + patient_id no
--     lado da família vêm SEMPRE da sessão familiar resolvida no servidor —
--     a família nunca escolhe a criança nem a aplicação;
--  2. a família só vê/responde itens transversais (T) e perguntas (P) da
--     faixa autorizada da aplicação; atividades (J), relato escolar e
--     observação clínica são da equipe;
--  3. as três trilhas (familia, escola, clinica) são registros separados;
--     atividades admitem múltiplas amostras (uma linha por amostra);
--  4. textos clínicos (relato literal, comportamento, adaptações, impacto,
--     incerteza, síntese, detalhe da regressão, informante) são gravados
--     CIFRADOS (encryptClinicalJson); colunas em claro são só metadados e o
--     enum literal da condição de observação;
--  5. NENHUM escore, soma, classificação ou diagnóstico é armazenado — o
--     instrumento é observacional e a síntese nasce com o estado
--     'exige_revisao_medica';
--  6. deduplicação: client_request_id é único por aplicação — reenvio após
--     timeout/falha de rede devolve o registro já gravado, sem duplicar;
--  7. edição concorrente: versao_registro é o cadeado otimista da aplicação
--     (síntese/conclusão exigem a versão lida; divergência = 409);
--  8. LGPD: exclusão do paciente apaga aplicações e registros em cascata.
--
-- Rollback: DROP TABLE IF EXISTS live_inventario_tea_registros;
--           DROP TABLE IF EXISTS live_inventario_tea_aplicacoes;
-- Migração aditiva: não altera nenhuma tabela existente.

CREATE TABLE IF NOT EXISTS live_inventario_tea_aplicacoes (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
  patient_id TEXT NOT NULL,
  atendimento_id TEXT,
  versao TEXT NOT NULL DEFAULT '1.0',
  faixa_id TEXT NOT NULL,
  faixa_origem TEXT NOT NULL CHECK (faixa_origem IN ('idade','explicita','corrigida')),
  idade_meses INTEGER CHECK (idade_meses IS NULL OR idade_meses >= 0),
  detalhes_encrypted TEXT,
  encryption_version TEXT,
  sintese_encrypted TEXT,
  sintese_encryption_version TEXT,
  sintese_status TEXT NOT NULL DEFAULT 'exige_revisao_medica'
    CHECK (sintese_status IN ('exige_revisao_medica','revisada')),
  regressao INTEGER NOT NULL DEFAULT 0 CHECK (regressao IN (0,1)),
  regressao_encrypted TEXT,
  regressao_encryption_version TEXT,
  status TEXT NOT NULL DEFAULT 'em_andamento' CHECK (status IN ('em_andamento','concluida')),
  versao_registro INTEGER NOT NULL DEFAULT 1,
  created_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (clinic_id, patient_id) REFERENCES live_patients(clinic_id, id) ON DELETE CASCADE,
  CHECK ((detalhes_encrypted IS NULL) = (encryption_version IS NULL)),
  CHECK ((sintese_encrypted IS NULL) = (sintese_encryption_version IS NULL)),
  CHECK ((regressao_encrypted IS NULL) = (regressao_encryption_version IS NULL))
);
CREATE INDEX IF NOT EXISTS idx_live_inventario_tea_aplicacoes_patient
  ON live_inventario_tea_aplicacoes(clinic_id, patient_id, created_at);

CREATE TABLE IF NOT EXISTS live_inventario_tea_registros (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
  patient_id TEXT NOT NULL,
  aplicacao_id TEXT NOT NULL REFERENCES live_inventario_tea_aplicacoes(id) ON DELETE CASCADE,
  trilha TEXT NOT NULL CHECK (trilha IN ('familia','escola','clinica')),
  item_id TEXT NOT NULL,
  item_tipo TEXT NOT NULL CHECK (item_tipo IN ('T','P','J')),
  condicao_observacao TEXT CHECK (condicao_observacao IS NULL OR condicao_observacao IN (
    'Sem registro','Espontâneo','Após convite','Após modelo ou apoio',
    'Não observado com oportunidade','Sem oportunidade ou inconclusivo','Recusa ou pausa')),
  conteudo_encrypted TEXT,
  encryption_version TEXT,
  perda_habilidade INTEGER NOT NULL DEFAULT 0 CHECK (perda_habilidade IN (0,1)),
  client_request_id TEXT,
  credential_id TEXT REFERENCES family_access_credentials(id) ON DELETE SET NULL,
  created_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (clinic_id, patient_id) REFERENCES live_patients(clinic_id, id) ON DELETE CASCADE,
  CHECK ((conteudo_encrypted IS NULL) = (encryption_version IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_live_inventario_tea_registros_request
  ON live_inventario_tea_registros(aplicacao_id, client_request_id)
  WHERE client_request_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_live_inventario_tea_registros_aplicacao
  ON live_inventario_tea_registros(aplicacao_id, trilha, created_at);
CREATE INDEX IF NOT EXISTS idx_live_inventario_tea_registros_patient
  ON live_inventario_tea_registros(clinic_id, patient_id, created_at);
