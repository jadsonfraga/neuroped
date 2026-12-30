import AgendarPage from "@/pages/agendar";

/**
 * Porta pública canônica da Secretaria NeuroPed.
 *
 * Paciente não se autoagenda — o agendamento é exclusivamente pela
 * recepção. A página mantém o pedido de contato / lista de espera (sem
 * reserva de horário) e a consulta/cancelamento de reserva já existente;
 * remarcação é com a recepção.
 *
 * A rota é montada fora do Layout clínico (App.tsx), então o landmark <main>
 * precisa vir daqui; em /agendar, dentro do Layout, o shell já o fornece.
 */
export default function MarcacaoPage() {
  // Fora do Layout não há menu lateral: sem este atalho a família só sairia
  // pelo botão Voltar do navegador (auditoria geral de 29/12/2026).
  return (
    <>
      <nav aria-label="Voltar" className="bg-background px-4 pt-4 sm:px-6" data-testid="marcacao-voltar">
        <a
          href="#/familia"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span aria-hidden="true">←</span> Voltar ao Espaço das Famílias
        </a>
      </nav>
      <main id="conteudo" className="min-h-screen bg-background px-4 py-6 sm:px-6">
        <AgendarPage />
      </main>
    </>
  );
}
