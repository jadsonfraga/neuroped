import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";
import {
  CONDICOES_OBSERVACAO,
  atividadesDaFaixa,
  camposSintese as camposSinteseCatalogo,
  perguntasDaFaixa,
  perguntasTransversais,
  type InventarioTeaCampoSintese,
  type InventarioTeaFaixa,
} from "../../../../shared/inventario-tea";

/**
 * Painel profissional do Inventário Observacional de TEA (v1.0).
 * Instrumento observacional autoral: registros descritivos em três trilhas
 * separadas (família, escola, clínica), sem escore, sem soma e sem
 * classificação. A síntese nasce "exige revisão médica". Perda de habilidade
 * relatada acende o alerta de regressão na hora.
 */

type AplicacaoResumo = {
  id: string;
  atendimentoId: string | null;
  versao: string;
  faixaId: string;
  faixaRotulo: string;
  faixaOrigem: string;
  idadeMeses: number | null;
  informanteNome: string;
  informanteParentesco: string;
  justificativaFaixa: string | null;
  sinteseStatus: string;
  regressao: boolean;
  status: string;
  versaoRegistro: number;
  createdAt: string;
  updatedAt: string;
};

type Registro = {
  id: string;
  trilha: string;
  itemId: string;
  itemTipo: string;
  itemTexto: string;
  condicao: string | null;
  conteudo: { relato: string; comportamento: string; adaptacoes: string; impacto: string; incerteza: string };
  perdaHabilidade: boolean;
  origem: string;
  createdAt: string;
};

type Detalhe = {
  aplicacao: AplicacaoResumo & { sintese: Record<string, string>; regressaoDetalhe: string };
  registros: Registro[];
  alertaRegressao: string | null;
};

const TRILHA_ROTULOS: Record<string, string> = {
  familia: "Relato da família",
  escola: "Relato escolar",
  clinica: "Observação clínica",
};

function stamp(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}

type Scope = { clinicId: string; patientId: string };

export function InventarioTeaPanel({ clinicId, patientId }: Scope) {
  const alive = useRef(true);
  const lock = useRef(false);
  const [disabled, setDisabled] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [faixas, setFaixas] = useState<InventarioTeaFaixa[]>([]);
  const [campos, setCampos] = useState<InventarioTeaCampoSintese[]>([]);
  const [aplicacoes, setAplicacoes] = useState<AplicacaoResumo[]>([]);
  const [detalhe, setDetalhe] = useState<Detalhe | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const path = "/api/live/inventario-tea";
  const scope = { clinicId, patientId };
  const query = new URLSearchParams(scope).toString();

  // Formulário de nova aplicação
  const [idadeMeses, setIdadeMeses] = useState("");
  const [faixaId, setFaixaId] = useState("");
  const [faixaOrigem, setFaixaOrigem] = useState("idade");
  const [justificativa, setJustificativa] = useState("");
  const [informanteNome, setInformanteNome] = useState("");
  const [informanteParentesco, setInformanteParentesco] = useState("");

  // Formulário de registro
  const [trilha, setTrilha] = useState("clinica");
  const [itemId, setItemId] = useState("");
  const [condicao, setCondicao] = useState("");
  const [relato, setRelato] = useState("");
  const [comportamento, setComportamento] = useState("");
  const [adaptacoes, setAdaptacoes] = useState("");
  const [impacto, setImpacto] = useState("");
  const [incerteza, setIncerteza] = useState("");
  const [perdaHabilidade, setPerdaHabilidade] = useState(false);

  // Síntese
  const [sintese, setSintese] = useState<Record<string, string>>({});

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const refreshList = useCallback(async () => {
    try {
      const response = await apiRequest("GET", `${path}?${query}`);
      const json = await response.json();
      if (!alive.current) return;
      setFaixas(json.data.faixas ?? []);
      setCampos(json.data.camposSintese ?? camposSinteseCatalogo());
      setAplicacoes(json.data.aplicacoes ?? []);
      setDisabled(false);
      setLoadError(false);
    } catch (error) {
      if (!alive.current) return;
      if ((error as { status?: number })?.status === 503) {
        setDisabled(true);
        return;
      }
      setLoadError(true);
    }
  }, [path, query]);

  const openDetalhe = useCallback(
    async (aplicacaoId: string) => {
      try {
        const response = await apiRequest("GET", `${path}?${query}&aplicacaoId=${encodeURIComponent(aplicacaoId)}`);
        const json = await response.json();
        if (!alive.current) return;
        setDetalhe(json.data as Detalhe);
        setSintese((json.data as Detalhe).aplicacao.sintese ?? {});
        setStatus("");
      } catch {
        if (alive.current) setStatus("Não foi possível abrir a aplicação. Tente novamente.");
      }
    },
    [path, query],
  );

  useEffect(() => {
    void refreshList();
  }, [refreshList]);

  async function act(operation: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setStatus("");
    try {
      await operation();
    } catch (error) {
      if (!alive.current) return;
      const code = (error as { status?: number })?.status;
      setStatus(
        code === 409
          ? "Esta aplicação foi alterada em outra sessão. Recarregue antes de salvar de novo."
          : "Não foi possível confirmar a operação. Atualize antes de tentar novamente.",
      );
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }

  const itensDoDetalhe = detalhe
    ? [
        ...perguntasTransversais().map((p) => ({ id: p.id, rotulo: `${p.id} — ${p.texto}` })),
        ...perguntasDaFaixa(detalhe.aplicacao.faixaId).map((p) => ({ id: p.id, rotulo: `${p.id} — ${p.texto}` })),
        ...atividadesDaFaixa(detalhe.aplicacao.faixaId).map((a) => ({ id: a.id, rotulo: `${a.id} — ${a.titulo} (atividade)` })),
      ]
    : [];
  const itemEhAtividade = detalhe ? atividadesDaFaixa(detalhe.aplicacao.faixaId).some((a) => a.id === itemId) : false;

  return (
    <section aria-label="Inventário Observacional de TEA" data-testid="inventario-tea-panel" className="mt-8 rounded-2xl border bg-card p-4 sm:p-5">
      <h3 className="text-base font-bold">Inventário Observacional de TEA — NeuroPed v1.0</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Roteiro observacional autoral em avaliação: registros descritivos em três trilhas separadas
        (família, escola e observação clínica), sem escore, sem soma e sem classificação. A síntese
        exige revisão médica.
      </p>

      {disabled && (
        <p className="mt-3 text-sm text-muted-foreground">
          O Inventário TEA ainda não foi ligado nesta clínica (chave desligada no servidor).
        </p>
      )}
      {loadError && !disabled && (
        <p className="mt-3 text-sm text-muted-foreground">
          Não foi possível consultar o Inventário TEA. Confira a conexão e tente novamente.
        </p>
      )}
      {status && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {status}
        </p>
      )}

      {!disabled && !loadError && !detalhe && (
        <>
          <h4 className="mt-5 text-sm font-semibold">Nova aplicação</h4>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm">
              Idade em meses completos (vazio = sem idade)
              <input
                type="number"
                min={0}
                value={idadeMeses}
                onChange={(e) => setIdadeMeses(e.target.value)}
                className="min-h-11 rounded-xl border bg-background px-3"
              />
            </label>
            <label className="grid gap-1 text-sm">
              Como a faixa foi escolhida
              <select
                value={faixaOrigem}
                onChange={(e) => setFaixaOrigem(e.target.value)}
                className="min-h-11 rounded-xl border bg-background px-3"
              >
                <option value="idade">Pela idade em meses (0–227)</option>
                <option value="explicita">Seleção explícita (sem idade ou fora de 0–227)</option>
                <option value="corrigida">Idade corrigida / adaptação manual (exige justificativa)</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              Faixa etária
              <select
                value={faixaId}
                onChange={(e) => setFaixaId(e.target.value)}
                className="min-h-11 rounded-xl border bg-background px-3"
              >
                <option value="">{faixaOrigem === "idade" ? "Automática pela idade" : "Escolher a faixa"}</option>
                {faixas.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.rotulo} ({f.mesesMin}–{f.mesesMax} meses)
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              Justificativa da adaptação (quando houver)
              <input
                value={justificativa}
                onChange={(e) => setJustificativa(e.target.value)}
                className="min-h-11 rounded-xl border bg-background px-3"
              />
            </label>
            <label className="grid gap-1 text-sm">
              Informante (responsável) — nome
              <input
                value={informanteNome}
                onChange={(e) => setInformanteNome(e.target.value)}
                className="min-h-11 rounded-xl border bg-background px-3"
              />
            </label>
            <label className="grid gap-1 text-sm">
              Vínculo do informante
              <input
                value={informanteParentesco}
                onChange={(e) => setInformanteParentesco(e.target.value)}
                className="min-h-11 rounded-xl border bg-background px-3"
              />
            </label>
          </div>
          <Button
            type="button"
            className="mt-3"
            disabled={busy}
            onClick={() =>
              act(async () => {
                const response = await apiRequest("POST", path, {
                  ...scope,
                  action: "create",
                  idadeMeses: idadeMeses === "" ? null : Number(idadeMeses),
                  faixaId: faixaId || undefined,
                  faixaOrigem,
                  justificativaFaixa: justificativa || undefined,
                  informanteNome,
                  informanteParentesco,
                });
                const json = await response.json();
                await refreshList();
                await openDetalhe(json.data.aplicacao.id);
              })
            }
          >
            Iniciar aplicação
          </Button>

          <h4 className="mt-6 text-sm font-semibold">Aplicações desta criança</h4>
          {aplicacoes.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">Nenhuma aplicação registrada ainda.</p>
          ) : (
            <ul className="mt-2 grid gap-2">
              {aplicacoes.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-background p-3 text-sm">
                  <span>
                    <span className="font-medium">{a.faixaRotulo}</span>
                    <span className="block text-xs text-muted-foreground">
                      {a.status === "concluida" ? "Concluída" : "Em andamento"} · informante: {a.informanteNome} ({a.informanteParentesco}) ·{" "}
                      {stamp(a.createdAt)}
                      {a.regressao ? " · ⚠ perda de habilidade relatada" : ""}
                    </span>
                  </span>
                  <Button type="button" variant="outline" disabled={busy} onClick={() => void openDetalhe(a.id)}>
                    Abrir
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {!disabled && !loadError && detalhe && (
        <div>
          <div className="print:hidden">
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" onClick={() => setDetalhe(null)}>
                Voltar à lista
              </Button>
              <Button type="button" variant="outline" onClick={() => window.print()}>
                Imprimir aplicação
              </Button>
              <span className="text-sm text-muted-foreground">
                Faixa: <strong>{detalhe.aplicacao.faixaRotulo}</strong> · Informante: {detalhe.aplicacao.informanteNome} (
                {detalhe.aplicacao.informanteParentesco}) · Síntese:{" "}
                {detalhe.aplicacao.sinteseStatus === "revisada" ? "revisada" : "exige revisão médica"}
              </span>
            </div>

            {detalhe.alertaRegressao && (
              <p role="alert" className="mt-3 rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm font-semibold text-destructive">
                ⚠ {detalhe.alertaRegressao}
                {detalhe.aplicacao.regressaoDetalhe ? ` Relato: ${detalhe.aplicacao.regressaoDetalhe}` : ""}
              </p>
            )}

            {(["familia", "escola", "clinica"] as const).map((t) => (
              <div key={t} className="mt-5">
                <h4 className="text-sm font-semibold">{TRILHA_ROTULOS[t]}</h4>
                {detalhe.registros.filter((r) => r.trilha === t).length === 0 ? (
                  <p className="mt-1 text-sm text-muted-foreground">Sem registros nesta trilha.</p>
                ) : (
                  <ol className="mt-2 grid gap-2">
                    {detalhe.registros
                      .filter((r) => r.trilha === t)
                      .map((r) => (
                        <li key={r.id} className="rounded-xl border bg-background p-3 text-sm">
                          <p className="font-medium">
                            {r.itemId} — {r.itemTexto}
                            {r.perdaHabilidade ? " · ⚠ perda de habilidade" : ""}
                          </p>
                          {r.condicao && <p className="text-[13px]">Condição: {r.condicao}</p>}
                          {r.conteudo.relato && <p className="text-[13px]">Relato literal: {r.conteudo.relato}</p>}
                          {r.conteudo.comportamento && <p className="text-[13px]">Comportamento: {r.conteudo.comportamento}</p>}
                          {r.conteudo.adaptacoes && <p className="text-[13px]">Adaptações: {r.conteudo.adaptacoes}</p>}
                          {r.conteudo.impacto && <p className="text-[13px]">Impacto: {r.conteudo.impacto}</p>}
                          {r.conteudo.incerteza && <p className="text-[13px]">Incerteza: {r.conteudo.incerteza}</p>}
                          <p className="text-xs text-muted-foreground">
                            {r.origem === "familia" ? "Enviado pela família" : "Registrado pela equipe"} · {stamp(r.createdAt)}
                          </p>
                        </li>
                      ))}
                  </ol>
                )}
              </div>
            ))}

            {detalhe.aplicacao.status === "em_andamento" && (
              <>
                <h4 className="mt-6 text-sm font-semibold">Novo registro</h4>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1 text-sm">
                    Trilha
                    <select value={trilha} onChange={(e) => setTrilha(e.target.value)} className="min-h-11 rounded-xl border bg-background px-3">
                      <option value="familia">Relato da família</option>
                      <option value="escola">Relato escolar</option>
                      <option value="clinica">Observação clínica</option>
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm">
                    Item (pergunta ou atividade da faixa)
                    <select value={itemId} onChange={(e) => setItemId(e.target.value)} className="min-h-11 rounded-xl border bg-background px-3">
                      <option value="">Escolher o item</option>
                      {itensDoDetalhe.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.rotulo}
                        </option>
                      ))}
                    </select>
                  </label>
                  {itemEhAtividade && (
                    <label className="grid gap-1 text-sm">
                      Condição da observação
                      <select value={condicao} onChange={(e) => setCondicao(e.target.value)} className="min-h-11 rounded-xl border bg-background px-3">
                        <option value="">Escolher a condição</option>
                        {CONDICOES_OBSERVACAO.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label className="grid gap-1 text-sm">
                    Relato literal
                    <textarea value={relato} onChange={(e) => setRelato(e.target.value)} rows={2} className="rounded-xl border bg-background px-3 py-2" />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Comportamento descrito
                    <textarea value={comportamento} onChange={(e) => setComportamento(e.target.value)} rows={2} className="rounded-xl border bg-background px-3 py-2" />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Adaptações
                    <textarea value={adaptacoes} onChange={(e) => setAdaptacoes(e.target.value)} rows={2} className="rounded-xl border bg-background px-3 py-2" />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Impacto
                    <textarea value={impacto} onChange={(e) => setImpacto(e.target.value)} rows={2} className="rounded-xl border bg-background px-3 py-2" />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Incerteza
                    <textarea value={incerteza} onChange={(e) => setIncerteza(e.target.value)} rows={2} className="rounded-xl border bg-background px-3 py-2" />
                  </label>
                  <label className="flex items-center gap-2 text-sm sm:col-span-2">
                    <input type="checkbox" checked={perdaHabilidade} onChange={(e) => setPerdaHabilidade(e.target.checked)} />
                    Houve perda de habilidade já adquirida (acende o alerta de regressão imediatamente)
                  </label>
                </div>
                <Button
                  type="button"
                  className="mt-3"
                  disabled={busy || !itemId}
                  onClick={() =>
                    act(async () => {
                      await apiRequest("POST", path, {
                        ...scope,
                        action: "add_record",
                        aplicacaoId: detalhe.aplicacao.id,
                        trilha,
                        itemId,
                        condicao: itemEhAtividade ? condicao : undefined,
                        conteudo: { relato, comportamento, adaptacoes, impacto, incerteza },
                        perdaHabilidade,
                      });
                      setRelato("");
                      setComportamento("");
                      setAdaptacoes("");
                      setImpacto("");
                      setIncerteza("");
                      setPerdaHabilidade(false);
                      await openDetalhe(detalhe.aplicacao.id);
                    })
                  }
                >
                  Registrar
                </Button>
              </>
            )}

            <h4 className="mt-6 text-sm font-semibold">
              Síntese {detalhe.aplicacao.sinteseStatus === "revisada" ? "(revisada)" : "(exige revisão médica)"}
            </h4>
            <div className="mt-2 grid gap-3">
              {campos.map((campo) => (
                <label key={campo.chave} className="grid gap-1 text-sm">
                  {campo.rotulo}
                  <span className="text-xs text-muted-foreground">{campo.orientacao}</span>
                  <textarea
                    value={sintese[campo.chave] ?? ""}
                    onChange={(e) => setSintese((prev) => ({ ...prev, [campo.chave]: e.target.value }))}
                    rows={3}
                    className="rounded-xl border bg-background px-3 py-2"
                  />
                </label>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    await apiRequest("POST", path, {
                      ...scope,
                      action: "save_sintese",
                      aplicacaoId: detalhe.aplicacao.id,
                      campos: sintese,
                      expectedVersion: detalhe.aplicacao.versaoRegistro,
                    });
                    await openDetalhe(detalhe.aplicacao.id);
                  })
                }
              >
                Salvar síntese
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    await apiRequest("POST", path, {
                      ...scope,
                      action: "mark_reviewed",
                      aplicacaoId: detalhe.aplicacao.id,
                      expectedVersion: detalhe.aplicacao.versaoRegistro,
                    });
                    await openDetalhe(detalhe.aplicacao.id);
                  })
                }
              >
                Marcar síntese como revisada
              </Button>
              {detalhe.aplicacao.status === "em_andamento" && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    act(async () => {
                      await apiRequest("POST", path, {
                        ...scope,
                        action: "conclude",
                        aplicacaoId: detalhe.aplicacao.id,
                        expectedVersion: detalhe.aplicacao.versaoRegistro,
                      });
                      setDetalhe(null);
                      await refreshList();
                    })
                  }
                >
                  Concluir aplicação
                </Button>
              )}
            </div>
          </div>

          {/* Área de impressão: só a aplicação, sem o chrome do prontuário. */}
          <div className="hidden print:block" data-testid="inventario-tea-print">
            <h2>Inventário Observacional de TEA — NeuroPed v1.0</h2>
            <p>
              Faixa: {detalhe.aplicacao.faixaRotulo} · Informante: {detalhe.aplicacao.informanteNome} (
              {detalhe.aplicacao.informanteParentesco}) · Síntese:{" "}
              {detalhe.aplicacao.sinteseStatus === "revisada" ? "revisada" : "exige revisão médica"}
            </p>
            {detalhe.alertaRegressao && <p>⚠ {detalhe.alertaRegressao}</p>}
            {detalhe.registros.map((r) => (
              <p key={r.id}>
                [{TRILHA_ROTULOS[r.trilha] ?? r.trilha}] {r.itemId} — {r.itemTexto}
                {r.condicao ? ` · Condição: ${r.condicao}` : ""}
                {r.conteudo.relato ? ` · Relato: ${r.conteudo.relato}` : ""}
                {r.conteudo.comportamento ? ` · Comportamento: ${r.conteudo.comportamento}` : ""}
                {r.perdaHabilidade ? " · Perda de habilidade relatada" : ""}
              </p>
            ))}
            {campos.map((campo) =>
              sintese[campo.chave] ? (
                <p key={campo.chave}>
                  <strong>{campo.rotulo}:</strong> {sintese[campo.chave]}
                </p>
              ) : null,
            )}
          </div>
        </div>
      )}
    </section>
  );
}
