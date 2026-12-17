/** VITE_PLANO_FAMILIA (lacunas 3, 20 e 18): desligada por padrão; só "1"/"true" ligam. Arquivo leve, sem conteúdo. */
export function planoFamiliaEnabled(value: unknown): boolean {
  return value === "1" || value === "true";
}
