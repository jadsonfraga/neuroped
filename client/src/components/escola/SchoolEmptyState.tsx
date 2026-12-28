/**
 * SchoolEmptyState — estado vazio ilustrado da Camada Escola.
 * Cena em SVG puro (sol, nuvem, colinas e estrela) pintada apenas com
 * tokens --escola-*; nenhum valor de cor vive neste arquivo. Usar só em
 * áreas da família/criança (escopo .np-escola), nunca em área clínica.
 */
export function SchoolEmptyState({
  title,
  text,
}: {
  title: string;
  text?: string;
}) {
  return (
    <div className="np-escola-empty">
      <svg
        className="np-escola-empty__art"
        viewBox="0 0 220 120"
        role="img"
        aria-label="Ilustração de sol, nuvem e colinas em cores suaves"
      >
        <circle cx="182" cy="30" r="17" fill="var(--escola-sun)" />
        <ellipse cx="52" cy="30" rx="30" ry="11" fill="var(--escola-paper)" />
        <ellipse cx="76" cy="24" rx="20" ry="9" fill="var(--escola-paper)" />
        <path
          d="M104 22 l2.6 5.4 5.9.8 -4.3 4.1 1.1 5.8 -5.3-2.9 -5.2 2.9 1-5.8 -4.2-4.1 5.8-.8 Z"
          fill="var(--escola-gold)"
        />
        <path
          d="M0 96 Q 40 66 84 88 T 168 84 T 220 92 V120 H0 Z"
          fill="var(--escola-mint-soft)"
        />
        <path
          d="M0 106 Q 52 84 104 100 T 220 102 V120 H0 Z"
          fill="var(--escola-green-soft)"
        />
        <circle cx="34" cy="88" r="4" fill="var(--escola-coral)" opacity="0.75" />
        <circle cx="196" cy="80" r="4" fill="var(--escola-sky)" opacity="0.75" />
        <circle cx="128" cy="74" r="3.4" fill="var(--escola-berry)" opacity="0.7" />
      </svg>
      <p className="np-escola-empty__title">{title}</p>
      {text ? <p className="np-escola-empty__text">{text}</p> : null}
    </div>
  );
}
