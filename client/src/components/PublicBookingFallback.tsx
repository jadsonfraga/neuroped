import { MessageCircle, Phone } from "lucide-react";

/**
 * Plano B do agendamento público (dossiê 11/12/2026, P0 item 1).
 *
 * Quando o perfil de agendamento não carrega (API fora, rede lenta, nenhum
 * profissional publicado) a família não pode ficar só com "Agendamento
 * indisponível". Este bloco dá um caminho garantido, sem depender da API:
 * o telefone e o WhatsApp da recepção — os mesmos números já publicados em
 * /servicos-clinica e /especialidades.
 */
export const RECEPTION_PHONE_DISPLAY = "(87) 9 9109-7371";
export const RECEPTION_PHONE_TEL = "tel:+5587991097371";
export const RECEPTION_WHATSAPP_URL =
  "https://wa.me/5587991097371?text=" +
  encodeURIComponent("Olá, gostaria de agendar uma consulta em neuropediatria.");

export function PublicBookingFallback() {
  return (
    <div className="mt-5 space-y-3 text-left" data-testid="public-booking-fallback">
      <p className="text-sm text-foreground">
        Você pode marcar direto com a recepção, pelo telefone ou pelo WhatsApp {RECEPTION_PHONE_DISPLAY}.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <a
          href={RECEPTION_WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          data-testid="public-booking-fallback-whatsapp"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" /> Chamar no WhatsApp
        </a>
        <a
          href={RECEPTION_PHONE_TEL}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
          data-testid="public-booking-fallback-phone"
        >
          <Phone className="h-4 w-4" aria-hidden="true" /> Ligar para a recepção
        </a>
      </div>
    </div>
  );
}
