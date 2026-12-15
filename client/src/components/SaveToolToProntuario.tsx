import { SaveToPatient } from "@/components/SaveToPatient";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { roleHasPermission } from "@shared/permissions";
import type { ScaleResponseItem } from "@/lib/scaleResponseReport";

/**
 * Bloco "Salvar no prontuário" das ferramentas de aplicação (exames, jogos,
 * trilhas e baterias). Reaproveita a ponte única de gravação das escalas
 * (SaveToPatient): em LIVE grava avaliação + documento cifrados no paciente
 * escolhido; no modo local grava em /api/results. Só paciente existente.
 *
 * No modo LIVE o bloco só aparece (e só consulta pacientes) para quem tem
 * permissão de escrita clínica na clínica ativa; perfis de apoio, como o
 * assistente, continuam usando a ferramenta sem acesso ao prontuário.
 *
 * A ferramenta entrega o que já mostra na tela, por extenso, como pares
 * pergunta/resposta. Este bloco não calcula, não pontua e não interpreta.
 */
export interface SaveToolToProntuarioProps {
  /** Nome legível da ferramenta, usado no título do registro. */
  toolName: string;
  /** Identificador estável do instrumento no prontuário. */
  instrumentId: string;
  /** Versão do contrato de resposta desta ferramenta. */
  instrumentVersion: string;
  items: ScaleResponseItem[];
  patientAge?: string;
  /** Esconde o bloco quando ainda não há registro a salvar. */
  hidden?: boolean;
  testId?: string;
  onSaved?: (patientId: string) => void;
}

export function SaveToolToProntuario({
  toolName,
  instrumentId,
  instrumentVersion,
  items,
  patientAge,
  hidden,
  testId,
  onSaved,
}: SaveToolToProntuarioProps) {
  const { accessMode, isAuthenticated } = useAuth();
  const { activeClinic, activeClinicId } = useClinic();
  const canWriteClinical = accessMode !== "remote" || (
    isAuthenticated
    && activeClinic?.status === "active"
    && activeClinic.id === activeClinicId
    && roleHasPermission(activeClinic.role, "clinical.write")
  );
  if (hidden || items.length === 0 || !canWriteClinical) return null;
  return (
    <div className="space-y-2" data-testid={testId ?? `salvar-prontuario-${instrumentId}`}>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        Salvar no prontuário do paciente
      </p>
      <SaveToPatient
        scaleName={toolName}
        instrumentId={instrumentId}
        instrumentVersion={instrumentVersion}
        patientAge={patientAge}
        responses={items}
        existingPatientsOnly
        observational
        onSaved={onSaved}
      />
    </div>
  );
}
