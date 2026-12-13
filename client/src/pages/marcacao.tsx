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
  return (
    <main id="conteudo" className="min-h-screen bg-background px-4 py-6 sm:px-6">
      <AgendarPage />
    </main>
  );
}
