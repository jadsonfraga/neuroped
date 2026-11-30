import { useEffect, useMemo, useState } from "react";
import { LineChart as LineChartIcon } from "lucide-react";
import { Link } from "wouter";
import { PageHero } from "@/components/PageHero";
import { EvolucaoEscalasPanel } from "@/components/EvolucaoEscalasPanel";
import { calcularEvolucao } from "@/lib/evolucaoEscalas";
import { loadPatientPrefill, loadPatientScaleResults } from "@/lib/patientPrefillSource";
import { usePatientDataSource } from "@/hooks/usePatientDataSource";
import { readRouteParam } from "@/lib/routeQuery";

export default function EvolucaoEscalasPage() {
  const patientId = readRouteParam("patientId") || null;
  const { source: patientSource, ready: patientSourceReady } = usePatientDataSource();
  const [nome, setNome] = useState("");
  const [resultados, setResultados] = useState<unknown[]>([]);
  const [estado, setEstado] = useState<"idle" | "carregando" | "ok" | "erro">("idle");

  useEffect(() => {
    if (!patientId || !patientSourceReady) return;
    let cancelado = false;
    setEstado("carregando");
    (async () => {
      try {
        const p = await loadPatientPrefill(patientId, patientSource);
        const lista = await loadPatientScaleResults(patientId, patientSource);
        if (cancelado) return;
        setNome(p?.name ?? "");
        setResultados(lista);
        setEstado("ok");
      } catch {
        if (!cancelado) setEstado("erro");
      }
    })();
    return () => { cancelado = true; };
  }, [patientId, patientSource, patientSourceReady]);

  const { series, pendentes } = useMemo(() => calcularEvolucao(resultados), [resultados]);

  return (
    <div className="space-y-5 pb-8" data-testid="page-evolucao-escalas">
      <PageHero icon={LineChartIcon} eyebrow="acompanhamento" title="Evolução das escalas" subtitle="Escores salvos ao longo das consultas, faixas do app e alertas de mudança. Somente apoio à leitura clínica." gradient="from-primary to-chart-2" />
      {!patientId && <p className="text-sm text-muted-foreground" data-testid="evolucao-sem-paciente">Abra esta tela a partir da ficha de um paciente. <Link href="/pacientes" className="underline">Ir para pacientes</Link></p>}
      {estado === "carregando" && <p className="text-xs text-muted-foreground">Carregando aplicações…</p>}
      {estado === "erro" && <p role="alert" className="text-sm text-red-700" data-testid="evolucao-erro">Não foi possível carregar as aplicações deste paciente.</p>}
      {estado === "ok" && (
        <>
          <p className="text-sm" data-testid="evolucao-paciente">Paciente: <strong>{nome || "sem nome"}</strong></p>
          <EvolucaoEscalasPanel series={series} pendentes={pendentes} />
        </>
      )}
    </div>
  );
}
