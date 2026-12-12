import { SaveToPatient } from "@/components/SaveToPatient";
import type { ScaleResponseItem } from "@/lib/scaleResponseReport";

/**
 * Bloco "Salvar no prontuário" das ferramentas de aplicação (exames, jogos,
 * trilhas e baterias). Reaproveita a ponte única de gravação das escalas
 * (SaveToPatient): em LIVE grava avaliação + documento cifrados no paciente
 * escolhido; no modo local grava em /api/results. Só paciente existente.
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
  if (hidden || items.length === 0) return null;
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
