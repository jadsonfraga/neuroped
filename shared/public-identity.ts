/**
 * Fonte única da identidade pública do NeuroPed (vitrine para famílias).
 *
 * Valores confirmados pelo Dr. Jadson em 2026-12-11. Páginas públicas
 * (sobre, serviços da clínica, agendar/marcacao) leem daqui — nenhum
 * contato, credencial ou endereço deve ser copiado à mão nelas.
 * Dado fiscal não pertence à vitrine pública e não entra aqui.
 * Agendamento é exclusivamente pela recepção; paciente não se autoagenda.
 */
export const PUBLIC_IDENTITY = Object.freeze({
  doctorName: "Dr. Jadson Fraga Araújo Júnior",
  specialty: "Neuropediatra",
  credentials: "CRM-PE 25227 · RQE 17756",
  crm: "CRM-PE 25227",
  rqe: "RQE 17756",
  clinicName: "NeuroPed SDG",
  addressLine: "Rua Raimundo Lacerda, 001 — São José, Petrolina/PE, CEP 56302-470",
  cityLine: "Petrolina/PE",
  phoneDisplay: "(87) 9 9109-7371",
  phoneHref: "tel:+5587991097371",
  whatsappDisplay: "(87) 9 9109-7371",
  whatsappHref: "https://wa.me/5587991097371",
  // Mesma recepção, com a primeira frase já escrita (vitrine de especialidades).
  whatsappConsultaHref:
    "https://wa.me/5587991097371?text=Ol%C3%A1%2C%20gostaria%20de%20informa%C3%A7%C3%B5es%20sobre%20consulta%20em%20neuropediatria.",
  instagramHandle: "@drjadsonfraganeuroped",
  instagramHref: "https://www.instagram.com/drjadsonfraganeuroped/",
  email: "drjadsonfraga@proton.me",
  emailHref: "mailto:drjadsonfraga@proton.me",
  /**
   * Referência pública da clínica institucional no pedido de contato
   * (`#/agendar?clinic=@neuroped-sdg`). O `@` nunca é slug válido de clínica
   * (shared/tenant.ts isValidClinicSlug), então nenhuma clínica cadastrada
   * pode tomar este nome. O backend (functions/api/public-booking.ts)
   * resolve a referência para a única clínica institucional auditada e falha
   * fechado (lista vazia) se ela não existir ou não for única: a família que
   * chega pela vitrine nunca vê profissional de outra clínica.
   */
  receptionClinicRef: "@neuroped-sdg",
});

/** Link do pedido de contato preso à recepção do NeuroPed SDG. */
export const RECEPTION_CONTACT_HREF = `#/agendar?clinic=${encodeURIComponent(PUBLIC_IDENTITY.receptionClinicRef)}`;
