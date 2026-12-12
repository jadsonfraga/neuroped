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
  instagramHandle: "@drjadsonfraganeuroped",
  instagramHref: "https://www.instagram.com/drjadsonfraganeuroped/",
  email: "drjadsonfraga@proton.me",
  emailHref: "mailto:drjadsonfraga@proton.me",
});
