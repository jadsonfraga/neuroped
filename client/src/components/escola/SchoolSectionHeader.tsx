/**
 * SchoolSectionHeader — cabeçalho de seção da Camada Escola: selo em
 * pílula (a "etiqueta da escola"), título serifado na paleta do papel
 * timbrado e onda dourada desenhada à mão. Apenas áreas da
 * família/criança (escopo .np-escola).
 */
export function SchoolSectionHeader({
  kicker,
  title,
}: {
  kicker: string;
  title: string;
}) {
  return (
    <div>
      <span className="np-escola-kicker">{kicker}</span>
      <h2 className="np-escola-title">{title}</h2>
      <svg
        className="np-escola-wave"
        viewBox="0 0 120 10"
        aria-hidden="true"
        preserveAspectRatio="none"
      >
        <path
          d="M2 6 Q 16 1 30 6 T 58 6 T 86 6 T 114 6"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
