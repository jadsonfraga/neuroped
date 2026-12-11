/**
 * Escopo da busca global (paleta Ctrl/Cmd+K).
 *
 * Fonte única do texto que explica o que a busca alcança em cada rota e do
 * mínimo de caracteres antes de listar resultados. Sem termo, a paleta mostra
 * só atalhos e recentes: nunca a lista inteira de escalas e páginas.
 */
export const COMMAND_PALETTE_MIN_QUERY = 2;

export function commandPaletteQueryReady(normalizedSearch: string): boolean {
  return normalizedSearch.length >= COMMAND_PALETTE_MIN_QUERY;
}

export interface CommandPaletteScopeInput {
  /** Rota pública ou zona pública: só páginas públicas entram na busca. */
  publicSurface: boolean;
  /** O perfil atual pode abrir a lista de pacientes. */
  canOpenPatients: boolean;
}

export function commandPaletteScopeText({ publicSurface, canOpenPatients }: CommandPaletteScopeInput): string {
  const min = `Digite ao menos ${COMMAND_PALETTE_MIN_QUERY} letras.`;
  if (publicSurface) {
    return `Busca só nas páginas públicas. Escalas e pacientes aparecem apenas dentro da área clínica. ${min}`;
  }
  const scope = canOpenPatients
    ? "Busca em páginas, escalas e pacientes desta clínica."
    : "Busca em páginas e escalas. Pacientes não estão disponíveis para este perfil.";
  return `${scope} ${min}`;
}
