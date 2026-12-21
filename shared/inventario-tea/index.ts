import rawCatalog from "./catalogo-v1.json";

/**
 * Inventário Observacional de TEA NeuroPed — adaptador do catálogo autoral
 * v1.0 (JSON próprio do titular, importado verbatim em `catalogo-v1.json`).
 *
 * Natureza do instrumento (LEIA-ME do kit, inegociável): roteiro observacional
 * autoral em avaliação. NÃO há escore, soma de itens, ponto de corte,
 * classificação de risco, nível de suporte nem diagnóstico automático — este
 * módulo não expõe nenhuma função de totalização ou interpretação.
 *
 * O adaptador preserva o ID (NPTEA-T… transversal, NPTEA-…-P… pergunta da
 * faixa, NPTEA-…-J… atividade) e a fonte de cada faixa/item, e vincula tudo à
 * versão do catálogo.
 */

export const INVENTARIO_TEA_VERSAO = "1.0";
export const INVENTARIO_TEA_NOTICE =
  "Inventário observacional autoral em avaliação. Não substitui rastreio validado nem avaliação diagnóstica. A síntese exige revisão médica.";
export const INVENTARIO_TEA_REGRESSAO_TEXTO =
  "Perda de habilidade adquirida exige avaliação sem esperar o fim do inventário.";

export type InventarioTeaFaixa = {
  id: string;
  rotulo: string;
  mesesMin: number;
  mesesMax: number;
  foco: string;
  base: string;
  fontes: string[];
  alertaFaixa: string;
  sinais: string;
  cautela: string;
};

export type InventarioTeaPergunta = {
  id: string;
  tipo: "T" | "P";
  tema: string | null;
  texto: string;
  faixaId: string | null;
};

export type InventarioTeaAtividade = {
  id: string;
  faixaId: string;
  titulo: string;
  convite: string;
  observar: string;
  adaptar: string;
};

export type InventarioTeaCampoSintese = {
  chave: string;
  rotulo: string;
  orientacao: string;
};

export type InventarioTeaReferencia = {
  id: string;
  autores: string;
  ano: number;
  titulo: string;
  link: string;
};

type RawFaixa = {
  id: string;
  meses_min: number;
  meses_max: number;
  faixa: string;
  foco: string;
  base: string;
  fontes: string[];
  alerta_faixa: string;
  sinais: string;
  cautela: string;
  perguntas: Array<{ id: string; texto: string }>;
  atividades: Array<{ id: string; titulo: string; convite: string; observar: string; adaptar: string }>;
};

type RawCatalog = {
  id: string;
  versao: string;
  titulo: string;
  status: string;
  regressao: string;
  transversais: Array<{ id: string; tema: string; texto: string }>;
  faixas: RawFaixa[];
  voz_do_jovem: string[];
  condicoes_observacao: string[];
  campos_sintese: Array<[string, string, string]>;
  referencias: Array<{ id: string; autores: string; ano: number; titulo: string; link: string }>;
};

const catalog = rawCatalog as unknown as RawCatalog;

export function inventarioTeaEnabled(env: { INVENTARIO_TEA_ENABLED?: string }): boolean {
  return env.INVENTARIO_TEA_ENABLED === "true";
}

export function inventarioTeaStatus(): string {
  return catalog.status;
}

export function inventarioTeaRegressaoTexto(): string {
  return catalog.regressao;
}

export function todasFaixas(): InventarioTeaFaixa[] {
  return catalog.faixas.map((f) => ({
    id: f.id,
    rotulo: f.faixa,
    mesesMin: f.meses_min,
    mesesMax: f.meses_max,
    foco: f.foco,
    base: f.base,
    fontes: [...f.fontes],
    alertaFaixa: f.alerta_faixa,
    sinais: f.sinais,
    cautela: f.cautela,
  }));
}

export function faixaPorId(id: string): InventarioTeaFaixa | undefined {
  return todasFaixas().find((f) => f.id === id);
}

export function perguntasTransversais(): InventarioTeaPergunta[] {
  return catalog.transversais.map((t) => ({
    id: t.id,
    tipo: "T" as const,
    tema: t.tema,
    texto: t.texto,
    faixaId: null,
  }));
}

export function perguntasDaFaixa(faixaId: string): InventarioTeaPergunta[] {
  const faixa = catalog.faixas.find((f) => f.id === faixaId);
  if (!faixa) return [];
  return faixa.perguntas.map((p) => ({
    id: p.id,
    tipo: "P" as const,
    tema: null,
    texto: p.texto,
    faixaId,
  }));
}

export function atividadesDaFaixa(faixaId: string): InventarioTeaAtividade[] {
  const faixa = catalog.faixas.find((f) => f.id === faixaId);
  if (!faixa) return [];
  return faixa.atividades.map((a) => ({
    id: a.id,
    faixaId,
    titulo: a.titulo,
    convite: a.convite,
    observar: a.observar,
    adaptar: a.adaptar,
  }));
}

export function todasPerguntas(): InventarioTeaPergunta[] {
  return [
    ...perguntasTransversais(),
    ...catalog.faixas.flatMap((f) => perguntasDaFaixa(f.id)),
  ];
}

export function todasAtividades(): InventarioTeaAtividade[] {
  return catalog.faixas.flatMap((f) => atividadesDaFaixa(f.id));
}

export function perguntaPorId(id: string): InventarioTeaPergunta | undefined {
  return todasPerguntas().find((p) => p.id === id);
}

export function atividadePorId(id: string): InventarioTeaAtividade | undefined {
  return todasAtividades().find((a) => a.id === id);
}

/** Condições de observação do kit — enum literal, nunca texto livre. */
export const CONDICOES_OBSERVACAO = catalog.condicoes_observacao as readonly string[];

export function camposSintese(): InventarioTeaCampoSintese[] {
  return catalog.campos_sintese.map(([chave, rotulo, orientacao]) => ({ chave, rotulo, orientacao }));
}

export function referencias(): InventarioTeaReferencia[] {
  return catalog.referencias.map((r) => ({ ...r }));
}

export function vozDoJovem(): string[] {
  return [...catalog.voz_do_jovem];
}

/**
 * Faixa pela idade em meses completos. Limites inclusivos (0–227).
 * Retorna `null` quando a idade está ausente, é inválida ou está fora de
 * 0–227: nesses casos a seleção é EXPLÍCITA (humana), nunca automática.
 */
export function resolverFaixaPorMeses(meses: number | null | undefined): InventarioTeaFaixa | null {
  if (meses === null || meses === undefined || !Number.isInteger(meses) || meses < 0 || meses > 227) {
    return null;
  }
  return todasFaixas().find((f) => meses >= f.mesesMin && meses <= f.mesesMax) ?? null;
}

/**
 * Itens que a família pode ver e responder: SOMENTE as transversais (T) e as
 * perguntas (P) da faixa autorizada da aplicação. Atividades (J), relato
 * escolar e observação clínica nunca entram nesta lista.
 */
export function itensDaFamilia(faixaId: string): InventarioTeaPergunta[] {
  return [...perguntasTransversais(), ...perguntasDaFaixa(faixaId)];
}

export function itemPermitidoParaFamilia(faixaId: string, itemId: string): boolean {
  return itensDaFamilia(faixaId).some((p) => p.id === itemId);
}

/** Integridade do catálogo versionado — usada pelo teste de homologação. */
export function validarIntegridadeCatalogo(): { ok: boolean; problemas: string[] } {
  const problemas: string[] = [];
  if (catalog.versao !== INVENTARIO_TEA_VERSAO) problemas.push("versão divergente");
  const faixas = todasFaixas();
  if (faixas.length !== 11) problemas.push(`faixas: ${faixas.length} != 11`);
  const perguntas = todasPerguntas();
  if (perguntas.length !== 74) problemas.push(`perguntas: ${perguntas.length} != 74`);
  if (perguntasTransversais().length !== 8) problemas.push("transversais != 8");
  const atividades = todasAtividades();
  if (atividades.length !== 33) problemas.push(`atividades: ${atividades.length} != 33`);
  if (referencias().length !== 17) problemas.push("referências != 17");
  const ids = [...perguntas.map((p) => p.id), ...atividades.map((a) => a.id), ...faixas.map((f) => f.id)];
  if (new Set(ids).size !== ids.length) problemas.push("IDs duplicados");
  for (const f of faixas) {
    if (f.mesesMin > f.mesesMax) problemas.push(`faixa ${f.id} com limites invertidos`);
  }
  const cobertura = [...faixas].sort((a, b) => a.mesesMin - b.mesesMin);
  if (cobertura[0]?.mesesMin !== 0 || cobertura[cobertura.length - 1]?.mesesMax !== 227) {
    problemas.push("cobertura fora de 0–227");
  }
  return { ok: problemas.length === 0, problemas };
}

// ── Validação de entradas (mesma regra no cliente e no servidor) ────────────

export const MAX_TEXTO_REGISTRO = 4000;
export const MAX_TEXTO_SINTESE = 8000;
export const MAX_NOME_INFORMANTE = 200;
export const MAX_JUSTIFICATIVA = 500;

export const TRILHAS = ["familia", "escola", "clinica"] as const;
export type InventarioTeaTrilha = (typeof TRILHAS)[number];

export const FAIXA_ORIGENS = ["idade", "explicita", "corrigida"] as const;
export type InventarioTeaFaixaOrigem = (typeof FAIXA_ORIGENS)[number];

export type RegistroConteudo = {
  relato: string;
  comportamento: string;
  adaptacoes: string;
  impacto: string;
  incerteza: string;
};

export const CONTEUDO_VAZIO: RegistroConteudo = {
  relato: "",
  comportamento: "",
  adaptacoes: "",
  impacto: "",
  incerteza: "",
};

const CLIENT_REQUEST_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{7,119}$/;

function textoValido(value: unknown, max: number): value is string {
  return typeof value === "string" && value.length <= max;
}

export type NovoRegistroInput = {
  itemId: string;
  itemTipo: "T" | "P" | "J";
  condicao: string | null;
  conteudo: RegistroConteudo;
  perdaHabilidade: boolean;
  clientRequestId: string | null;
};

/**
 * Valida um registro (uma amostra) de uma trilha. Campos vazios são
 * permitidos como registro (o LEIA-ME proíbe preencher por omissão, não
 * registrar ausência) — mas pelo menos um campo de conteúdo ou a condição
 * precisa existir, para não gravar linhas vazias sem significado.
 */
export function validateRegistroInput(
  body: unknown,
  faixaId: string,
): { ok: true; value: NovoRegistroInput } | { ok: false; message: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, message: "Confira os campos do registro." };
  }
  const input = body as Record<string, unknown>;
  if (typeof input.itemId !== "string") return { ok: false, message: "Item não encontrado." };

  let itemTipo: "T" | "P" | "J";
  let condicao: string | null = null;
  if (atividadePorId(input.itemId)) {
    const atividade = atividadePorId(input.itemId)!;
    if (atividade.faixaId !== faixaId) return { ok: false, message: "Atividade fora da faixa desta aplicação." };
    itemTipo = "J";
    if (typeof input.condicao !== "string" || !CONDICOES_OBSERVACAO.includes(input.condicao)) {
      return { ok: false, message: "Escolha a condição da observação." };
    }
    condicao = input.condicao;
  } else if (perguntaPorId(input.itemId)) {
    const pergunta = perguntaPorId(input.itemId)!;
    if (pergunta.tipo === "P" && pergunta.faixaId !== faixaId) {
      return { ok: false, message: "Pergunta fora da faixa desta aplicação." };
    }
    itemTipo = pergunta.tipo;
  } else {
    return { ok: false, message: "Item não encontrado." };
  }

  const bruto = (input.conteudo ?? {}) as Record<string, unknown>;
  const conteudo: RegistroConteudo = { ...CONTEUDO_VAZIO };
  for (const chave of Object.keys(CONTEUDO_VAZIO) as Array<keyof RegistroConteudo>) {
    const value = bruto[chave];
    if (value === undefined || value === null) continue;
    if (!textoValido(value, MAX_TEXTO_REGISTRO)) {
      return { ok: false, message: "Confira os campos do registro." };
    }
    conteudo[chave] = (value as string).trim();
  }
  const temConteudo = Object.values(conteudo).some((v) => v.length > 0);
  if (!temConteudo && !condicao) {
    return { ok: false, message: "Registre ao menos uma observação ou escolha a condição." };
  }

  let clientRequestId: string | null = null;
  if (input.clientRequestId !== undefined && input.clientRequestId !== null) {
    if (typeof input.clientRequestId !== "string" || !CLIENT_REQUEST_ID.test(input.clientRequestId)) {
      return { ok: false, message: "Confira os campos do registro." };
    }
    clientRequestId = input.clientRequestId;
  }

  return {
    ok: true,
    value: {
      itemId: input.itemId,
      itemTipo,
      condicao,
      conteudo,
      perdaHabilidade: input.perdaHabilidade === true,
      clientRequestId,
    },
  };
}

export type NovaAplicacaoInput = {
  faixaId: string;
  faixaOrigem: InventarioTeaFaixaOrigem;
  justificativaFaixa: string | null;
  idadeMeses: number | null;
  informanteNome: string;
  informanteParentesco: string;
  atendimentoId: string | null;
};

/**
 * Regras de seleção de faixa (LEIA-ME item 1):
 *  - idade em meses completos dentro de 0–227 resolve a faixa; se o pedido
 *    trouxer outra faixa com origem "idade", é recusado;
 *  - idade ausente ou fora de 0–227 exige faixa explícita (origem
 *    "explicita" ou "corrigida");
 *  - origem "corrigida" (idade corrigida/adaptação manual) exige justificativa.
 */
export function validateNovaAplicacaoInput(
  body: unknown,
): { ok: true; value: NovaAplicacaoInput } | { ok: false; message: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, message: "Confira os campos da aplicação." };
  }
  const input = body as Record<string, unknown>;

  let idadeMeses: number | null = null;
  if (input.idadeMeses !== undefined && input.idadeMeses !== null) {
    if (typeof input.idadeMeses !== "number" || !Number.isInteger(input.idadeMeses) || input.idadeMeses < 0) {
      return { ok: false, message: "Informe a idade em meses completos ou deixe em branco." };
    }
    idadeMeses = input.idadeMeses;
  }

  const origem = input.faixaOrigem;
  if (typeof origem !== "string" || !(FAIXA_ORIGENS as readonly string[]).includes(origem)) {
    return { ok: false, message: "Informe como a faixa foi escolhida." };
  }

  let justificativaFaixa: string | null = null;
  if (input.justificativaFaixa !== undefined && input.justificativaFaixa !== null) {
    if (!textoValido(input.justificativaFaixa, MAX_JUSTIFICATIVA)) {
      return { ok: false, message: "Confira a justificativa da faixa." };
    }
    justificativaFaixa = (input.justificativaFaixa as string).trim() || null;
  }
  if (origem === "corrigida" && !justificativaFaixa) {
    return { ok: false, message: "A adaptação manual da faixa exige justificativa registrada." };
  }

  const resolvida = resolverFaixaPorMeses(idadeMeses);
  let faixaId: string;
  if (origem === "idade") {
    if (!resolvida) {
      return { ok: false, message: "Sem idade dentro de 0–227 meses, a faixa precisa ser escolhida explicitamente." };
    }
    if (input.faixaId !== undefined && input.faixaId !== null && input.faixaId !== resolvida.id) {
      return { ok: false, message: "A faixa informada não corresponde à idade em meses." };
    }
    faixaId = resolvida.id;
  } else {
    if (typeof input.faixaId !== "string" || !faixaPorId(input.faixaId)) {
      return { ok: false, message: "Escolha a faixa explicitamente." };
    }
    faixaId = input.faixaId;
  }

  if (!textoValido(input.informanteNome, MAX_NOME_INFORMANTE) || !(input.informanteNome as string).trim()) {
    return { ok: false, message: "Informe quem é o informante (responsável)." };
  }
  if (!textoValido(input.informanteParentesco, MAX_NOME_INFORMANTE) || !(input.informanteParentesco as string).trim()) {
    return { ok: false, message: "Informe o vínculo do informante com a pessoa avaliada." };
  }

  let atendimentoId: string | null = null;
  if (input.atendimentoId !== undefined && input.atendimentoId !== null) {
    if (typeof input.atendimentoId !== "string" || input.atendimentoId.length > 120) {
      return { ok: false, message: "Confira o atendimento vinculado." };
    }
    atendimentoId = input.atendimentoId;
  }

  return {
    ok: true,
    value: {
      faixaId,
      faixaOrigem: origem as InventarioTeaFaixaOrigem,
      justificativaFaixa,
      idadeMeses,
      informanteNome: (input.informanteNome as string).trim(),
      informanteParentesco: (input.informanteParentesco as string).trim(),
      atendimentoId,
    },
  };
}

/** Valida o mapa de síntese: só chaves do catálogo, textos com teto. */
export function validateSinteseInput(
  body: unknown,
): { ok: true; value: Record<string, string> } | { ok: false; message: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, message: "Confira os campos da síntese." };
  }
  const permitidas = new Set(camposSintese().map((c) => c.chave));
  const out: Record<string, string> = {};
  for (const [chave, value] of Object.entries(body as Record<string, unknown>)) {
    if (!permitidas.has(chave)) return { ok: false, message: "Campo de síntese não reconhecido." };
    if (!textoValido(value, MAX_TEXTO_SINTESE)) return { ok: false, message: "Confira os campos da síntese." };
    out[chave] = (value as string).trim();
  }
  return { ok: true, value: out };
}
