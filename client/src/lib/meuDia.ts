/**
 * meuDia.ts — Painel "Meu dia" por perfil + resumo de 1 tela antes da consulta.
 *
 * Funções puras sobre dados já devolvidos pelo servidor da clínica ativa
 * (agenda do dia + lista de espera). Nada aqui concede acesso: o servidor é a
 * autoridade de tenant/papel; o recorte por perfil é conveniência de interface
 * e minimização — recepção não vê fila clínica de revisão, assistente não
 * opera lista de espera, e nenhum perfil vê dado financeiro neste painel.
 *
 * Resumo de 1 tela: só campos já registrados entram; campo vazio vira
 * "Não registrado" e entra na lista de lacunas. Nenhuma inferência,
 * diagnóstico ou conduta nova é gerada.
 */
import type { Appointment, WaitlistEntry } from "@shared/operations";

export type MeuDiaPerfil = "medico" | "recepcao" | "assistente";

/** Flag desligada por padrão; só "1"/"true" (VITE_MEU_DIA) ligam. */
export function meuDiaEnabled(value: string | undefined): boolean {
  return value === "1" || value === "true";
}

/** Papel da clínica → perfil do painel. Papel desconhecido não ganha painel. */
export function perfilDoPapel(role: string | null | undefined): MeuDiaPerfil | null {
  switch (role) {
    case "owner":
    case "professional":
      return "medico";
    case "assistant":
      return "assistente";
    case "clinic_admin":
    case "financial":
      return "recepcao";
    default:
      return null;
  }
}

/** Sinais já registrados em outros fluxos, por id de consulta. Ausente = não registrado. */
export interface MeuDiaSinais {
  preConsultaFeitaIds?: ReadonlySet<string>;
  circuitoAgoraIds?: ReadonlySet<string>;
  aguardandoRevisaoIds?: ReadonlySet<string>;
}

export interface MeuDiaItem {
  /** Só o mínimo do balcão/consulta: sem financeiro, e-mail ou telefone. */
  appointment: Pick<Appointment, "id" | "patientId" | "patientName" | "startsAtLocal" | "status" | "serviceName">;
  hora: string;
  preConsultaFeita: boolean;
  circuitoAgora: boolean;
  aguardandoRevisao: boolean;
}

export interface MeuDia {
  perfil: MeuDiaPerfil;
  date: string;
  hoje: MeuDiaItem[];
  /** Próxima criança: quem já chegou primeiro; senão a próxima confirmada/pedida. */
  proxima: MeuDiaItem | null;
  preConsultaFeita: MeuDiaItem[];
  circuitoAgora: MeuDiaItem[];
  aguardandoRevisao: MeuDiaItem[];
  confirmacoesPendentes: MeuDiaItem[];
  chegadas: MeuDiaItem[];
  faltas: MeuDiaItem[];
  listaEsperaAtiva: WaitlistEntry[];
}

const ACTIVE_WAITLIST = new Set(["waiting", "offered"]);

export function buildMeuDia(input: {
  perfil: MeuDiaPerfil;
  date: string;
  nowLocal: string;
  appointments: Appointment[];
  waitlist: WaitlistEntry[];
  sinais?: MeuDiaSinais;
}): MeuDia {
  const { perfil, date, sinais } = input;
  const hoje: MeuDiaItem[] = input.appointments
    .filter((item) => item.startsAtLocal.startsWith(`${date}T`))
    .sort((a, b) => a.startsAtLocal.localeCompare(b.startsAtLocal) || a.id.localeCompare(b.id))
    .map((appointment) => ({
      appointment: {
        id: appointment.id,
        patientId: appointment.patientId,
        patientName: appointment.patientName,
        startsAtLocal: appointment.startsAtLocal,
        status: appointment.status,
        serviceName: appointment.serviceName,
      },
      hora: appointment.startsAtLocal.slice(11, 16),
      preConsultaFeita: sinais?.preConsultaFeitaIds?.has(appointment.id) ?? false,
      circuitoAgora: sinais?.circuitoAgoraIds?.has(appointment.id) ?? false,
      aguardandoRevisao: sinais?.aguardandoRevisaoIds?.has(appointment.id) ?? false,
    }));
  const byStatus = (...statuses: Appointment["status"][]) =>
    hoje.filter((item) => statuses.includes(item.appointment.status));
  const proxima =
    byStatus("checked_in")[0] ?? byStatus("in_care")[0] ?? byStatus("confirmed", "requested")[0] ?? null;
  const clinico = perfil === "medico";
  return {
    perfil,
    date,
    hoje,
    proxima,
    preConsultaFeita: clinico || perfil === "assistente" ? hoje.filter((i) => i.preConsultaFeita) : [],
    circuitoAgora: clinico ? hoje.filter((i) => i.circuitoAgora) : [],
    aguardandoRevisao: clinico ? hoje.filter((i) => i.aguardandoRevisao) : [],
    confirmacoesPendentes: perfil === "recepcao" ? byStatus("requested") : [],
    chegadas: byStatus("checked_in"),
    faltas: perfil === "recepcao" ? byStatus("no_show") : [],
    listaEsperaAtiva: perfil === "recepcao"
      ? input.waitlist.filter((entry) => ACTIVE_WAITLIST.has(entry.status))
      : [],
  };
}

export interface ResumoUmaTelaEntrada {
  pacienteNome?: string | null;
  motivo?: string | null;
  ultimaConduta?: string | null;
  medicacaoRegistrada?: string | null;
  /** Leitura registrada pelo médico na consulta anterior; nunca calculada aqui. */
  evolucaoAnterior?: "parcial" | "boa" | "insatisfatoria" | null;
  perguntasPendentes?: string[];
  observacaoAssistenteHoje?: string | null;
}

export interface ResumoUmaTela {
  titulo: string;
  linhas: { rotulo: string; valor: string; registrado: boolean }[];
  lacunas: string[];
}

const NAO_REGISTRADO = "Não registrado";

export function buildResumoUmaTela(e: ResumoUmaTelaEntrada): ResumoUmaTela {
  const campo = (rotulo: string, valor: string | null | undefined) => {
    const texto = typeof valor === "string" ? valor.trim() : "";
    return { rotulo, valor: texto || NAO_REGISTRADO, registrado: Boolean(texto) };
  };
  const perguntas = (e.perguntasPendentes ?? []).map((p) => p.trim()).filter(Boolean);
  const linhas = [
    campo("Motivo", e.motivo),
    campo("Última conduta", e.ultimaConduta),
    campo("Medicação registrada", e.medicacaoRegistrada),
    campo("Evolução anterior (registrada pelo médico)", e.evolucaoAnterior),
    {
      rotulo: "Perguntas pendentes",
      valor: perguntas.length ? perguntas.join(" · ") : NAO_REGISTRADO,
      registrado: perguntas.length > 0,
    },
    campo("Observação da assistente hoje", e.observacaoAssistenteHoje),
  ];
  return {
    titulo: e.pacienteNome?.trim() ? `Resumo — ${e.pacienteNome.trim()}` : "Resumo da consulta",
    linhas,
    lacunas: linhas.filter((l) => !l.registrado).map((l) => l.rotulo),
  };
}
