import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ClipboardCheck, Clock3, Users } from "lucide-react";
import { useClinic } from "@/contexts/ClinicContext";
import {
  buildMeuDia,
  buildResumoUmaTela,
  meuDiaEnabled,
  perfilDoPapel,
  type MeuDiaItem,
  type ResumoUmaTelaEntrada,
} from "@/lib/meuDia";
import type { OperationsDashboard } from "@shared/operations";

/**
 * MeuDiaPanel — painel do dia por perfil, atrás de VITE_MEU_DIA (desligada por
 * padrão). Aditivo no topo do cockpit: não muda navegação, rotas nem abas.
 * Dados vêm do dashboard já autorizado pelo servidor da clínica ativa; o
 * recorte por perfil minimiza o que cada papel vê. Sinais de pré-consulta,
 * circuito e revisão só aparecem quando registrados nos fluxos próprios —
 * sem registro, a fila mostra zero com o rótulo honesto, nunca inferência.
 */

function hojeRecife(): { date: string; nowLocal: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Recife",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  return { date, nowLocal: `${date}T${get("hour")}:${get("minute")}` };
}

function Fila({ titulo, itens, vazio }: { titulo: string; itens: MeuDiaItem[]; vazio: string }) {
  return (
    <div className="rounded-2xl border border-border/70 bg-card/70 p-3.5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {titulo} · {itens.length}
      </p>
      {itens.length === 0 ? (
        <p className="mt-1.5 text-[12.5px] text-muted-foreground">{vazio}</p>
      ) : (
        <ul className="mt-1.5 space-y-1">
          {itens.slice(0, 5).map((item) => (
            <li key={item.appointment.id} className="flex items-baseline gap-2 text-[13px]">
              <span className="font-semibold tabular-nums">{item.hora}</span>
              <span className="min-w-0 truncate">{item.appointment.patientName ?? "Paciente não informado"}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Resumo de 1 tela: só registrado, lacuna declarada, sem inferência nova. */
export function ResumoUmaTelaCard({ entrada }: { entrada: ResumoUmaTelaEntrada }) {
  const resumo = buildResumoUmaTela(entrada);
  return (
    <section aria-label={resumo.titulo} data-testid="resumo-uma-tela" className="rounded-2xl border border-primary/25 bg-primary/[0.07] p-3.5">
      <h3 className="text-[15px] font-semibold tracking-[-0.01em]">{resumo.titulo}</h3>
      <dl className="mt-2 space-y-1.5">
        {resumo.linhas.map((linha) => (
          <div key={linha.rotulo} className="flex flex-wrap gap-x-2 text-[13px]">
            <dt className="font-medium text-muted-foreground">{linha.rotulo}:</dt>
            <dd className={linha.registrado ? "" : "italic text-muted-foreground"}>{linha.valor}</dd>
          </div>
        ))}
      </dl>
      {resumo.lacunas.length > 0 && (
        <p className="mt-2 text-[11.5px] text-muted-foreground">
          Lacunas declaradas: {resumo.lacunas.join(", ")}. Nada foi inferido.
        </p>
      )}
    </section>
  );
}

export function MeuDiaPanel() {
  const { activeClinic, activeClinicId } = useClinic();
  const perfil = perfilDoPapel(activeClinic?.role);
  const enabled = meuDiaEnabled(import.meta.env.VITE_MEU_DIA) && perfil !== null && Boolean(activeClinicId);
  const { data, isLoading, isError } = useQuery<OperationsDashboard>({
    queryKey: ["/api/operations?resource=dashboard"],
    enabled,
    networkMode: "always",
  });
  if (!enabled || !perfil) return null;
  const { date, nowLocal } = hojeRecife();
  const dia = data
    ? buildMeuDia({ perfil, date, nowLocal, appointments: data.appointments ?? [], waitlist: data.waitlist ?? [] })
    : null;
  return (
    <section aria-label="Meu dia" data-testid="meu-dia" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[17px] font-semibold tracking-[-0.01em]">
          <CalendarDays className="h-5 w-5 text-primary" aria-hidden="true" /> Meu dia
        </h2>
        <Link href="/agenda" className="text-[12.5px] font-medium text-primary hover:underline">
          Abrir agenda
        </Link>
      </div>
      {isLoading ? (
        <div className="h-24 animate-pulse rounded-2xl bg-muted/50 motion-reduce:animate-none" role="status" aria-label="Carregando o dia" />
      ) : isError || !dia ? (
        <p className="rounded-2xl border border-border/70 bg-card/70 p-3.5 text-[13px] text-muted-foreground">
          Não foi possível carregar o dia agora. A agenda continua disponível na aba Agenda.
        </p>
      ) : (
        <>
          {dia.proxima && (
            <p className="flex items-center gap-2 rounded-2xl border border-primary/25 bg-primary/[0.07] p-3.5 text-[13.5px]">
              <Clock3 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>
                Próxima: <strong>{dia.proxima.hora}</strong> · {dia.proxima.appointment.patientName ?? "Paciente não informado"}
              </span>
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Fila titulo="Hoje" itens={dia.hoje} vazio="Nenhuma consulta hoje." />
            {perfil === "medico" && (
              <>
                <Fila titulo="Pré-consulta feita" itens={dia.preConsultaFeita} vazio="Sem registro de pré-consulta hoje." />
                <Fila titulo="Circuito agora" itens={dia.circuitoAgora} vazio="Nenhum circuito em andamento registrado." />
                <Fila titulo="Aguardando revisão" itens={dia.aguardandoRevisao} vazio="Nada aguardando revisão." />
              </>
            )}
            {perfil === "recepcao" && (
              <>
                <Fila titulo="Confirmações pendentes" itens={dia.confirmacoesPendentes} vazio="Nenhuma confirmação pendente." />
                <Fila titulo="Chegadas" itens={dia.chegadas} vazio="Ninguém na recepção agora." />
                <Fila titulo="Faltas" itens={dia.faltas} vazio="Nenhuma falta hoje." />
              </>
            )}
            {perfil === "assistente" && (
              <>
                <Fila titulo="Chegadas" itens={dia.chegadas} vazio="Ninguém aguardando agora." />
                <Fila titulo="Pré-consulta feita" itens={dia.preConsultaFeita} vazio="Sem registro de pré-consulta hoje." />
              </>
            )}
          </div>
          {perfil === "recepcao" && (
            <p className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
              <Users className="h-4 w-4" aria-hidden="true" />
              Lista de espera ativa: {dia.listaEsperaAtiva.length} — contato sem reserva de horário; só a recepção marca.
            </p>
          )}
          {perfil === "medico" && (
            <p className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              Resumo de 1 tela na ficha do paciente: só o registrado, lacuna declarada.
            </p>
          )}
        </>
      )}
    </section>
  );
}
