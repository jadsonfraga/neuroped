import { useState } from "react";
import { Brain, ImageOff, ShieldCheck, Zap } from "lucide-react";
import { drJadsonMasterShieldLogo } from "@/assets/drJadsonMasterShieldLogo";
import drJadsonLogoFile from "@assets/dr-jadson-logo.jpeg";
import neuroPedLegacyLogo from "@assets/neuroped-logo.webp";
import drSuperMascot from "@assets/images/dr-jadson-logo-super.jpeg";
import drArteMascot from "@assets/images/dr-jadson-arte.jpeg";
import drSelfieMascot from "@assets/images/dr-jadson-selfie.jpeg";
// Fotografia institucional 2026: material profissional que substitui as fotos
// de costume nas superfícies de marca. Mascotes e fantasias seguem existindo,
// mas em uso pediátrico pontual — não como retrato do serviço.
import drRetratoJaleco from "@assets/images/dr-jadson-retrato-jaleco.webp";
import drRetratoInstitucional from "@assets/images/dr-jadson-retrato-institucional.webp";
// Fotos profissionais aprovadas pelo Dr. Jadson em 12/12/2026 (foto-1 a foto-6),
// otimizadas em WebP com recorte que tira texto defeituoso/truncado do quadro.
// Envelope SVG de texto porque a via de publicação disponível não transporta
// binário; dentro vai o WebP idêntico, servido como asset separado e lazy.
import drConsultorioCapa from "@assets/images/dr-jadson-consultorio-capa.svg";
import drSelfieBrinquedos from "@assets/images/dr-jadson-selfie-brinquedos.svg";
import drCorredorCapa from "@assets/images/dr-jadson-corredor-capa.svg";
import drRetratoEditorial from "@assets/images/dr-jadson-retrato-editorial.svg";
import drAvatarEditorial from "@assets/images/dr-jadson-avatar-editorial.svg";
import drConsultorioExecutivo from "@assets/images/dr-jadson-consultorio-executivo.svg";
import drRecepcaoLogo from "@assets/images/dr-jadson-recepcao-logo.svg";
// Fotos ultrarrealistas aprovadas em 13/12/2026 pelo Dr. Jadson (geradas a
// partir da foto apontada como a mais realista). Mesmo envelope SVG leve.
import drUltraConsultorio from "@assets/images/dr-jadson-ultra-consultorio.svg";
import drUltraMesa from "@assets/images/dr-jadson-ultra-mesa.svg";
import drUltraEmPe from "@assets/images/dr-jadson-ultra-em-pe.svg";
import drUltraRetrato from "@assets/images/dr-jadson-ultra-retrato.svg";
// Foto acrescentada em 13/12/2026: a mais realista segundo a esposa do
// Dr. Jadson (blazer azul-marinho à mesa do consultório). Mesmo envelope SVG.
import drConsultorioRealista from "@assets/images/dr-jadson-consultorio-realista.svg";
// Fotos exatas enviadas e aprovadas pelo Dr. Jadson em 13/12/2026 (a do
// retrato sentado foi a apontada pela esposa como a mais realista). Têm
// prioridade sobre qualquer foto gerada: são os arquivos dele, sem retoque.
import drExataRetrato from "@assets/images/dr-jadson-exata-retrato.svg";
import drExataEscrevendo from "@assets/images/dr-jadson-exata-escrevendo.svg";
import drExataEmPe from "@assets/images/dr-jadson-exata-em-pe.svg";
import drExataBracosCruzados from "@assets/images/dr-jadson-exata-bracos-cruzados.svg";
// Fotos novas enviadas e aprovadas pelo Dr. Jadson em 13/12/2026 (segunda
// leva): retrato de blazer cinza, escrevendo de blazer marinho, com livro de
// blazer bege e de scrub marinho gesticulando — inserção estratégica aditiva.
import drRetratoCinza from "@assets/images/dr-jadson-retrato-cinza.svg";
import drEscrevendoMarinho from "@assets/images/dr-jadson-escrevendo-marinho.svg";
import drLivroBege from "@assets/images/dr-jadson-livro-bege.svg";
import drScrubMarinho from "@assets/images/dr-jadson-scrub-marinho.svg";
// Seleção profissional de 17/12/2026: cinco fotos enviadas pelo Dr. Jadson
// e escolhidas por ele para posições nomeadas do app (capa de entrada, Sobre,
// Espaço das Famílias, Editor de Laudos e página de qualidade). Arquivos
// exatos dele, sem retoque; mesmo envelope SVG das levas anteriores.
import drCapaJalecoEscudo from "@assets/images/dr-jadson-capa-jaleco-escudo.svg";
import drSobreDiplomas from "@assets/images/dr-jadson-sobre-diplomas.svg";
import drEditorialTernoCinza from "@assets/images/dr-jadson-editorial-terno-cinza.svg";
// Fotos profissionais enviadas pelo Dr. Jadson em 19/12/2026: retrato de
// jaleco branco com o laço do autismo (página Sobre) e retrato de terno
// cinza sentado, sem jaleco (Espaço das Famílias). Arquivos exatos dele,
// sem retoque; mesmo envelope SVG das levas anteriores.
import drProfissionalJaleco from "@assets/images/dr-jadson-profissional-jaleco.svg";
import drProfissionalTerno from "@assets/images/dr-jadson-profissional-terno.svg";
import heroBrain from "@assets/images/hero-brain.webp";
import childAssessment from "@assets/images/child-assessment.webp";
import childDevelopment from "@assets/images/child-development.webp";
import mentalHealthChild from "@assets/images/mental-health-child.webp";
import neuralAbstract from "@assets/images/neural-abstract.webp";
import teamMultiprofessional from "@assets/images/team-multiprofessional.webp";

export const brandAssets = {
  masterShield: drJadsonMasterShieldLogo,
  masterShieldFile: drJadsonLogoFile,
  legacyNeuroPedSymbol: neuroPedLegacyLogo,
  // Fotos com personagens de terceiros (Superman, Batman, figuras Marvel) saíram
  // de produção em 12/12/2026 (dossiê P0 item 3); originais arquivados em
  // attached_assets/arquivo/personagens-terceiros-2026-12-12/.
  mascots: {
    superDoctor: drSuperMascot,
    celebrationArt: drArteMascot,
    doctorSelfie: drSelfieMascot,
  },
  /** Fotografia real do serviço: o que aparece nas superfícies institucionais. */
  photography: {
    retratoJaleco: drRetratoJaleco,
    retratoInstitucional: drRetratoInstitucional,
    /** foto-1 aprovada: consultório, jaleco vermelho com capa. */
    consultorioCapa: drConsultorioCapa,
    /** foto-2 aprovada: selfie humana, mesa com brinquedos. */
    selfieBrinquedos: drSelfieBrinquedos,
    /** foto-3 aprovada: corredor, capa fluindo — só apresentação/divulgação. */
    corredorCapa: drCorredorCapa,
    /** foto-4 aprovada: jaleco branco, fundo escuro editorial. */
    retratoEditorial: drRetratoEditorial,
    /** Recorte rosto/ombros da foto-4 para avatar. */
    avatarEditorial: drAvatarEditorial,
    /** foto-5 aprovada: consultório executivo; placa com texto errado desfocada. */
    consultorioExecutivo: drConsultorioExecutivo,
    /** foto-6 aprovada: recepção com logo Dr. Jadson Fraga. */
    recepcaoLogo: drRecepcaoLogo,
    /** ultra aprovada 13/12/2026: escrevendo no caderno à mesa (foto exata enviada). */
    ultraConsultorio: drUltraConsultorio,
    /** ultra aprovada 13/12/2026: à mesa do consultório (foto exata enviada). */
    ultraMesa: drUltraMesa,
    /** ultra aprovada 13/12/2026: de pé junto à mesa (foto exata enviada). */
    ultraEmPe: drUltraEmPe,
    /** ultra aprovada 13/12/2026: retrato à mesa, a mais realista (foto exata enviada). */
    ultraRetrato: drUltraRetrato,
    /** foto acrescentada 13/12/2026: blazer azul-marinho à mesa, a mais realista. */
    consultorioRealista: drConsultorioRealista,
    /** Foto exata 13/12/2026: retrato sentado — a mais realista (esposa). */
    exataRetrato: drExataRetrato,
    /** Foto exata 13/12/2026: escrevendo no caderno, à mesa do consultório. */
    exataEscrevendo: drExataEscrevendo,
    /** Foto exata 13/12/2026: em pé no consultório, retrato vertical. */
    exataEmPe: drExataEmPe,
    /** Foto exata 13/12/2026: braços cruzados à mesa do consultório. */
    exataBracosCruzados: drExataBracosCruzados,
    /** Nova 13/12/2026: retrato principal — blazer cinza sentado à mesa. */
    retratoCinza: drRetratoCinza,
    /** Nova 13/12/2026: blazer marinho escrevendo no caderno — documentos/laudos. */
    escrevendoMarinho: drEscrevendoMarinho,
    /** Nova 13/12/2026: blazer bege com livro — metodologia e conhecimento. */
    livroBege: drLivroBege,
    /** Nova 13/12/2026: scrub marinho gesticulando — preparação humanizada (Amanda/pré-consulta), fora da tela da criança. */
    scrubMarinho: drScrubMarinho,
    /** Seleção 17/12/2026: jaleco com o escudo e martelo de reflexos — capa de entrada e foto principal do Sobre. */
    capaJalecoEscudo: drCapaJalecoEscudo,
    /** Seleção 17/12/2026: em pé, com os diplomas ao fundo — formação e credibilidade no Sobre. */
    sobreDiplomas: drSobreDiplomas,
    /** Seleção 17/12/2026: terno cinza sentado na bancada — retrato editorial da página de qualidade. */
    editorialTernoCinza: drEditorialTernoCinza,
    /** Profissional 19/12/2026: jaleco branco com o laço do autismo no bolso, braços cruzados — retrato de credibilidade clínica da página Sobre. */
    profissionalJaleco: drProfissionalJaleco,
    /** Profissional 19/12/2026: terno cinza sentado, sorrindo, sem jaleco — apresentação acolhedora do médico no Espaço das Famílias. */
    profissionalTerno: drProfissionalTerno,
  },
  illustrations: {
    heroBrain,
    childAssessment,
    childDevelopment,
    mentalHealthChild,
    neuralAbstract,
    teamMultiprofessional,
  },
} as const;

export type VisualAssetStatus = "ativo" | "secundario" | "apoio";

export interface VisualAssetRegistryItem {
  id: string;
  group: string;
  name: string;
  path: string;
  src: string;
  status: VisualAssetStatus;
  usage: string;
  /** Legenda editorial exibida em /qualidade: o que a foto mostra e onde ela trabalha no app. */
  caption?: string;
  /** Retrato vertical: em /qualidade ocupa moldura 4/5 com object-cover ancorado no topo (sem amputar cabeça/corpo). */
  portrait?: boolean;
  auditRoute: string;
}

export const visualAssetRegistry: VisualAssetRegistryItem[] = [
  {
    id: "dr-jadson-logo-file",
    group: "Logo mestre",
    name: "Escudo Dr. Jadson Fraga — arquivo original",
    path: "attached_assets/dr-jadson-logo.jpeg",
    src: brandAssets.masterShieldFile,
    status: "ativo",
    usage: "registro físico do escudo mestre; auditado em /qualidade para garantir carregamento do arquivo do repositório",
    auditRoute: "/qualidade",
  },
  {
    id: "brasao-escudo",
    group: "Brasão oficial",
    name: "Escudo bordô — marca compacta e ícone do app",
    path: "client/public/brand/brasao-escudo.webp",
    src: "/brand/brasao-escudo.webp",
    status: "ativo",
    usage: "marca compacta na sidebar/cabeçalho móvel e base dos ícones PWA (192/512/maskable) — Camada Brasão 2026-12-17",
    caption: "Peça 1 da Camada Brasão: o escudo bordô limpo, sem a linha de texto, vira a marca pequena do app e o ícone instalado.",
    auditRoute: "/qualidade",
  },
  {
    id: "brasao-capa-escura",
    group: "Brasão oficial",
    name: "Brasão vertical azul-marinho — capa de entrada",
    path: "client/public/brand/brasao-capa-escura.webp",
    src: "/brand/brasao-capa-escura.webp",
    status: "ativo",
    usage: "composição principal da capa de entrada (EntryCover) — Camada Brasão 2026-12-17",
    caption: "Peça 2 da Camada Brasão: a placa vertical marinho com o escudo ornado recebe quem abre o app.",
    auditRoute: "/qualidade",
  },
  {
    id: "brasao-familias-clara",
    group: "Brasão oficial",
    name: "Brasão vertical creme — Espaço das Famílias",
    path: "client/public/brand/brasao-familias-clara.webp",
    src: "/brand/brasao-familias-clara.webp",
    status: "ativo",
    usage: "cabeçalho de boas-vindas do Espaço das Famílias (/familia) — Camada Brasão 2026-12-17",
    caption: "Peça 3 da Camada Brasão: a versão creme, clara e acolhedora, dá as boas-vindas às famílias.",
    auditRoute: "/qualidade",
  },
  {
    id: "brasao-largo-azul",
    group: "Brasão oficial",
    name: "Brasão horizontal azul-marinho — cabeçalho largo",
    path: "client/public/brand/brasao-largo-azul.webp",
    src: "/brand/brasao-largo-azul.webp",
    status: "ativo",
    usage: "cabeçalho largo de /sobre-neuroped e base da imagem de destaque da Play Store (1024×500) — Camada Brasão 2026-12-17",
    caption: "Peça 4 da Camada Brasão: a assinatura horizontal marinho encabeça a página institucional do produto.",
    auditRoute: "/qualidade",
  },
  {
    id: "brasao-largo-creme",
    group: "Brasão oficial",
    name: "Brasão horizontal creme — placa de credibilidade",
    path: "client/public/brand/brasao-largo-creme.webp",
    src: "/brand/brasao-largo-creme.webp",
    status: "ativo",
    usage: "placa de credibilidade da página Sobre, após o cartão de credenciais — Camada Brasão 2026-12-17",
    caption: "Peça 5 da Camada Brasão: a placa creme com moldura dourada fecha a seção de credenciais do Sobre.",
    auditRoute: "/qualidade",
  },
  {
    id: "brasao-monoline-marca",
    group: "Brasão oficial",
    name: "Monoline dourada — marca d'água",
    path: "client/public/brand/brasao-monoline-marca.webp",
    src: "/brand/brasao-monoline-marca.webp",
    status: "apoio",
    usage: "marca d'água discreta nos estados vazios, selo no login e detalhe na sidebar (derivada com alfa real da peça 6) — Camada Brasão 2026-12-17",
    caption: "Peça 6 da Camada Brasão: o contorno dourado vira marca d'água sutil onde o app respira.",
    auditRoute: "/qualidade",
  },
  {
    id: "neuroped-legacy-logo",
    group: "Logo histórica",
    name: "Símbolo NeuroPed roxo",
    path: "attached_assets/neuroped-logo.webp",
    src: brandAssets.legacyNeuroPedSymbol,
    status: "secundario",
    usage: "marca secundária/legado, acento histórico e apoio visual discreto",
    auditRoute: "/qualidade",
  },
  {
    id: "dr-superdoctor",
    group: "Mascote",
    name: "Dr. Jadson SuperNeuroPed",
    path: "attached_assets/images/dr-jadson-logo-super.jpeg",
    src: brandAssets.mascots.superDoctor,
    status: "ativo",
    usage: "boas-vindas, home e estados vazios por meio do Mascote e painel de qualidade",
    auditRoute: "/qualidade",
  },
  {
    id: "dr-arte",
    group: "Mascote",
    name: "Arte Dr. Jadson",
    path: "attached_assets/images/dr-jadson-arte.jpeg",
    src: brandAssets.mascots.celebrationArt,
    status: "ativo",
    usage: "celebração, conclusão de fluxos, exportações e painel de qualidade",
    auditRoute: "/qualidade",
  },
  {
    id: "dr-selfie",
    group: "Mascote",
    name: "Selfie Dr. Jadson",
    path: "attached_assets/images/dr-jadson-selfie.jpeg",
    src: brandAssets.mascots.doctorSelfie,
    status: "apoio",
    usage: "apoio humano, estados neutros e painel de qualidade",
    auditRoute: "/qualidade",
  },
  {
    id: "dr-retrato-institucional",
    group: "Fotografia institucional",
    name: "Retrato institucional — uniforme navy",
    path: "attached_assets/images/dr-jadson-retrato-institucional.webp",
    src: brandAssets.photography.retratoInstitucional,
    status: "ativo",
    usage: "retrato das superfícies profissionais; o navy e o ouro do uniforme são os mesmos do chrome do app",
    auditRoute: "/qualidade",
  },
  {
    id: "dr-retrato-jaleco",
    group: "Fotografia institucional",
    name: "Retrato clínico — jaleco vermelho",
    path: "attached_assets/images/dr-jadson-retrato-jaleco.webp",
    src: brandAssets.photography.retratoJaleco,
    status: "ativo",
    usage: "retrato das superfícies voltadas à família, onde a leitura pedida é aproximação e não protocolo",
    auditRoute: "/qualidade",
  },
  {
    id: "dr-consultorio-capa",
    group: "Fotografia aprovada 2026-12-12",
    name: "Consultório — jaleco vermelho com capa (foto-1)",
    path: "attached_assets/images/dr-jadson-consultorio-capa.svg",
    src: brandAssets.photography.consultorioCapa,
    status: "ativo",
    usage: "boas-vindas da tela inicial da família e agenda/contato",
    auditRoute: "/qualidade",
  },
  {
    id: "dr-selfie-brinquedos",
    group: "Fotografia aprovada 2026-12-12",
    name: "Selfie na mesa com brinquedos (foto-2)",
    path: "attached_assets/images/dr-jadson-selfie-brinquedos.svg",
    src: brandAssets.photography.selfieBrinquedos,
    status: "ativo",
    usage: "preparação da Amanda e da aba pragmática, fora da tela de tarefa da criança",
    auditRoute: "/qualidade",
  },
  {
    id: "dr-corredor-capa",
    group: "Fotografia aprovada 2026-12-12",
    name: "Corredor — capa fluindo (foto-3)",
    path: "attached_assets/images/dr-jadson-corredor-capa.svg",
    src: brandAssets.photography.corredorCapa,
    status: "ativo",
    usage: "só apresentação/divulgação (sobre o médico), fora de telas de tarefa",
    auditRoute: "/qualidade",
  },
  {
    id: "dr-retrato-editorial",
    group: "Fotografia aprovada 2026-12-12",
    name: "Retrato editorial — jaleco branco (foto-4)",
    path: "attached_assets/images/dr-jadson-retrato-editorial.svg",
    src: brandAssets.photography.retratoEditorial,
    status: "ativo",
    usage: "sobre o médico/perfil e assinatura visual dos documentos",
    auditRoute: "/qualidade",
  },
  {
    id: "dr-avatar-editorial",
    group: "Fotografia aprovada 2026-12-12",
    name: "Avatar — recorte da foto-4",
    path: "attached_assets/images/dr-jadson-avatar-editorial.svg",
    src: brandAssets.photography.avatarEditorial,
    status: "ativo",
    usage: "avatar da sessão quando quem está logado é o Dr. Jadson; demais usuários mantêm as iniciais",
    auditRoute: "/qualidade",
  },
  {
    id: "dr-consultorio-executivo",
    group: "Fotografia aprovada 2026-12-12",
    name: "Consultório executivo (foto-5)",
    path: "attached_assets/images/dr-jadson-consultorio-executivo.svg",
    src: brandAssets.photography.consultorioExecutivo,
    status: "ativo",
    usage: "carrossel sobre o médico; placa da prateleira com texto errado desfocada antes da publicação",
    auditRoute: "/qualidade",
  },
  {
    id: "dr-recepcao-logo",
    group: "Fotografia aprovada 2026-12-12",
    name: "Recepção com logo (foto-6)",
    path: "attached_assets/images/dr-jadson-recepcao-logo.svg",
    src: brandAssets.photography.recepcaoLogo,
    status: "ativo",
    usage: "carrossel sobre o médico/apresentação da clínica",
    auditRoute: "/qualidade",
  },
  {
    id: "dr-ultra-consultorio",
    group: "Fotografia aprovada 2026-12-13",
    name: "Ultrarrealista — consultório, escrevendo no caderno",
    path: "attached_assets/images/dr-jadson-ultra-consultorio.svg",
    src: brandAssets.photography.ultraConsultorio,
    status: "ativo",
    usage: "retrato gerado: Dr. Jadson escrevendo no caderno, no consultório; parte do carrossel Sobre o médico",
    auditRoute: "/qualidade",
  },
  {
    id: "dr-ultra-mesa",
    group: "Fotografia aprovada 2026-12-13",
    name: "Ultrarrealista — à mesa do consultório",
    path: "attached_assets/images/dr-jadson-ultra-mesa.svg",
    src: brandAssets.photography.ultraMesa,
    status: "ativo",
    usage: "retrato gerado: Dr. Jadson à mesa do consultório; parte do carrossel Sobre o médico",
    auditRoute: "/qualidade",
  },
  {
    id: "dr-ultra-em-pe",
    group: "Fotografia aprovada 2026-12-13",
    name: "Ultrarrealista — de pé junto à mesa",
    path: "attached_assets/images/dr-jadson-ultra-em-pe.svg",
    src: brandAssets.photography.ultraEmPe,
    status: "ativo",
    usage: "retrato gerado: Dr. Jadson de pé junto à mesa do consultório; parte do carrossel Sobre o médico",
    auditRoute: "/qualidade",
  },
  {
    id: "dr-ultra-retrato",
    group: "Fotografia aprovada 2026-12-13",
    name: "Ultrarrealista — retrato à mesa (a mais realista)",
    path: "attached_assets/images/dr-jadson-ultra-retrato.svg",
    src: brandAssets.photography.ultraRetrato,
    status: "ativo",
    usage: "retrato gerado: Dr. Jadson à mesa, o mais realista do conjunto gerado; parte do carrossel Sobre o médico",
    auditRoute: "/qualidade",
  },
  {
    id: "dr-consultorio-realista",
    group: "Fotografia aprovada 2026-12-13",
    name: "Consultório — blazer azul-marinho (mais realista)",
    path: "attached_assets/images/dr-jadson-consultorio-realista.svg",
    src: brandAssets.photography.consultorioRealista,
    status: "ativo",
    usage: "Dr. Jadson no consultório de blazer azul-marinho — a foto apontada pela família como a mais realista; parte do carrossel Sobre o médico",
    auditRoute: "/qualidade",
  },
  {
    id: "dr-exata-retrato",
    group: "Fotografia exata aprovada 2026-12-13",
    name: "Retrato sentado — foto exata (a mais realista)",
    path: "attached_assets/images/dr-jadson-exata-retrato.svg",
    src: brandAssets.photography.exataRetrato,
    status: "ativo",
    usage: "carrossel sobre o médico, primeira posição; arquivo exato enviado pelo Dr. Jadson, prioritário sobre fotos geradas",
    caption: "Dr. Jadson sentado à mesa do consultório, em retrato frontal. É a foto de referência do app: a família reconhece na tela o mesmo médico que encontra na consulta.",
    portrait: true,
    auditRoute: "/qualidade",
  },
  {
    id: "dr-exata-escrevendo",
    group: "Fotografia exata aprovada 2026-12-13",
    name: "Escrevendo no consultório — foto exata",
    path: "attached_assets/images/dr-jadson-exata-escrevendo.svg",
    src: brandAssets.photography.exataEscrevendo,
    status: "ativo",
    usage: "carrossel sobre o médico; arquivo exato enviado pelo Dr. Jadson",
    caption: "Dr. Jadson escrevendo no caderno à mesa do consultório. É o registro do atendimento virando anotação — a matéria-prima do laudo que a família recebe depois.",
    portrait: true,
    auditRoute: "/qualidade",
  },
  {
    id: "dr-exata-em-pe",
    group: "Fotografia exata aprovada 2026-12-13",
    name: "Em pé no consultório — foto exata",
    path: "attached_assets/images/dr-jadson-exata-em-pe.svg",
    src: brandAssets.photography.exataEmPe,
    status: "ativo",
    usage: "carrossel sobre o médico; arquivo exato enviado pelo Dr. Jadson",
    caption: "Dr. Jadson de pé no consultório, ao lado da mesa de atendimento. Mostra o ambiente real onde a criança é recebida — sem cenário montado.",
    portrait: true,
    auditRoute: "/qualidade",
  },
  {
    id: "dr-exata-bracos-cruzados",
    group: "Fotografia exata aprovada 2026-12-13",
    name: "Braços cruzados no consultório — foto exata",
    path: "attached_assets/images/dr-jadson-exata-bracos-cruzados.svg",
    src: brandAssets.photography.exataBracosCruzados,
    status: "ativo",
    usage: "carrossel sobre o médico; arquivo exato enviado pelo Dr. Jadson",
    caption: "Dr. Jadson de braços cruzados à mesa do consultório. Retrato de apresentação: quem agenda pelo app já sabe, antes de chegar, quem vai atender seu filho.",
    portrait: true,
    auditRoute: "/qualidade",
  },
  {
    id: "dr-retrato-cinza",
    group: "Fotografia aprovada 2026-12-13 (segunda leva)",
    name: "Retrato principal — blazer cinza sentado",
    path: "attached_assets/images/dr-jadson-retrato-cinza.svg",
    src: brandAssets.photography.retratoCinza,
    status: "ativo",
    usage: "retrato principal: carrossel sobre o médico (logo após as fotos exatas) e cabeçalho da agenda/contato; arquivo enviado pelo Dr. Jadson",
    caption: "Dr. Jadson de blazer cinza, sentado no consultório. É o retrato principal do app: abre o carrossel Sobre o médico e o cabeçalho de agenda e contato.",
    portrait: true,
    auditRoute: "/qualidade",
  },
  {
    id: "dr-escrevendo-marinho",
    group: "Fotografia aprovada 2026-12-13 (segunda leva)",
    name: "Escrevendo — blazer marinho no consultório",
    path: "attached_assets/images/dr-jadson-escrevendo-marinho.svg",
    src: brandAssets.photography.escrevendoMarinho,
    status: "ativo",
    usage: "documentos e laudos (Laudo em um clique), cabeçalho do Editor de Laudos (seleção de 17/12/2026 — mesma foto reenviada por ele) e carrossel sobre o médico em posição secundária; arquivo enviado pelo Dr. Jadson",
    caption: "Dr. Jadson de blazer marinho escrevendo no consultório. Acompanha a área de documentos e laudos — a imagem do momento em que o registro da consulta é produzido.",
    portrait: true,
    auditRoute: "/qualidade",
  },
  {
    id: "dr-livro-bege",
    group: "Fotografia aprovada 2026-12-13 (segunda leva)",
    name: "Com livro — blazer bege no consultório",
    path: "attached_assets/images/dr-jadson-livro-bege.svg",
    src: brandAssets.photography.livroBege,
    status: "ativo",
    usage: "metodologia e conhecimento: carrossel sobre o médico; arquivo enviado pelo Dr. Jadson",
    caption: "Dr. Jadson de blazer bege com um livro na mão, no consultório. Ilustra a área de metodologia e conhecimento: o estudo por trás de cada conduta explicada à família.",
    portrait: true,
    auditRoute: "/qualidade",
  },
  {
    id: "dr-scrub-marinho",
    group: "Fotografia aprovada 2026-12-13 (segunda leva)",
    name: "Scrub marinho gesticulando — atendimento",
    path: "attached_assets/images/dr-jadson-scrub-marinho.svg",
    src: brandAssets.photography.scrubMarinho,
    status: "ativo",
    usage: "preparação humanizada da Amanda (painel da assistente antes do plano), fora da tela de tarefa da criança, e boas-vindas do Espaço das Famílias (seleção de 17/12/2026 — mesma foto reenviada por ele); arquivo enviado pelo Dr. Jadson",
    caption: "Dr. Jadson de scrub marinho, gesticulando em conversa de atendimento. Aparece na preparação da Amanda, no painel da assistente — nunca na tela de tarefa da criança.",
    portrait: true,
    auditRoute: "/qualidade",
  },
  {
    id: "dr-capa-jaleco-escudo",
    group: "Fotografia aprovada 2026-12-17",
    name: "Capa — jaleco com escudo e martelo de reflexos",
    path: "attached_assets/images/dr-jadson-capa-jaleco-escudo.svg",
    src: brandAssets.photography.capaJalecoEscudo,
    status: "ativo",
    usage: "capa de entrada do app e foto principal da página Sobre o médico; arquivo exato enviado pelo Dr. Jadson",
    caption: "Dr. Jadson de jaleco com o escudo NeuroPed SDG no peito e o martelo de reflexos na mão. É a foto da porta de entrada: quem abre o app encontra primeiro o médico, não um desenho.",
    portrait: true,
    auditRoute: "/qualidade",
  },
  {
    id: "dr-sobre-diplomas",
    group: "Fotografia aprovada 2026-12-17",
    name: "Em pé — diplomas ao fundo",
    path: "attached_assets/images/dr-jadson-sobre-diplomas.svg",
    src: brandAssets.photography.sobreDiplomas,
    status: "ativo",
    usage: "segunda foto da página Sobre o médico, na área de formação e credibilidade; arquivo exato enviado pelo Dr. Jadson",
    caption: "Dr. Jadson em pé no consultório, com os diplomas e certificados emoldurados ao fundo. Acompanha a área de formação e credibilidade do Sobre: a trajetória que sustenta cada decisão clínica.",
    portrait: true,
    auditRoute: "/qualidade",
  },
  {
    id: "dr-editorial-terno-cinza",
    group: "Fotografia aprovada 2026-12-17",
    name: "Editorial — terno cinza na bancada",
    path: "attached_assets/images/dr-jadson-editorial-terno-cinza.svg",
    src: brandAssets.photography.editorialTernoCinza,
    status: "ativo",
    usage: "retrato editorial em destaque na página de qualidade; arquivo exato enviado pelo Dr. Jadson",
    caption: "Dr. Jadson de terno cinza, sentado na bancada do consultório. Retrato editorial da página de qualidade: a apresentação de quem responde pelo que o app promete.",
    portrait: true,
    auditRoute: "/qualidade",
  },
  {
    id: "dr-profissional-jaleco",
    group: "Fotografia aprovada 2026-12-19",
    name: "Profissional — jaleco branco com laço do autismo",
    path: "attached_assets/images/dr-jadson-profissional-jaleco.svg",
    src: brandAssets.photography.profissionalJaleco,
    status: "ativo",
    usage: "retrato de credibilidade clínica da página Sobre o médico, logo após o cartão de credenciais; arquivo exato enviado pelo Dr. Jadson",
    caption: "Dr. Jadson de jaleco branco, com o laço colorido do autismo no bolso e os braços cruzados. Retrato profissional da página Sobre: a credibilidade clínica de quem assina o cuidado.",
    portrait: true,
    auditRoute: "/qualidade",
  },
  {
    id: "dr-profissional-terno",
    group: "Fotografia aprovada 2026-12-19",
    name: "Profissional — terno cinza sentado, sem jaleco",
    path: "attached_assets/images/dr-jadson-profissional-terno.svg",
    src: brandAssets.photography.profissionalTerno,
    status: "ativo",
    usage: "apresentação do médico às famílias no Espaço das Famílias (/familia), em seção própria de boas-vindas; arquivo exato enviado pelo Dr. Jadson",
    caption: "Dr. Jadson de terno cinza, sentado e sorrindo, sem jaleco. Recebe as famílias no Espaço das Famílias: a apresentação de quem cuida, em tom de conversa.",
    portrait: true,
    auditRoute: "/qualidade",
  },
  {
    id: "hero-brain",
    group: "Ilustração",
    name: "Cérebro infantil",
    path: "attached_assets/images/hero-brain.webp",
    src: brandAssets.illustrations.heroBrain,
    status: "ativo",
    usage: "login, splash secundário, bloqueio clínico e painel de qualidade",
    auditRoute: "/qualidade",
  },
  {
    id: "child-assessment",
    group: "Ilustração",
    name: "Avaliação infantil",
    path: "attached_assets/images/child-assessment.webp",
    src: brandAssets.illustrations.childAssessment,
    status: "ativo",
    usage: "onboarding, filtro clínico, estados vazios e painel de qualidade",
    auditRoute: "/qualidade",
  },
  {
    id: "child-development",
    group: "Ilustração",
    name: "Desenvolvimento infantil",
    path: "attached_assets/images/child-development.webp",
    src: brandAssets.illustrations.childDevelopment,
    status: "ativo",
    usage: "educação familiar, desenvolvimento e painel de qualidade",
    auditRoute: "/qualidade",
  },
  {
    id: "mental-health-child",
    group: "Ilustração",
    name: "Saúde mental infantil",
    path: "attached_assets/images/mental-health-child.webp",
    src: brandAssets.illustrations.mentalHealthChild,
    status: "ativo",
    usage: "saúde mental pediátrica, psiquiatria e painel de qualidade",
    auditRoute: "/qualidade",
  },
  {
    id: "neural-abstract",
    group: "Background",
    name: "Neural abstract",
    path: "attached_assets/images/neural-abstract.webp",
    src: brandAssets.illustrations.neuralAbstract,
    status: "ativo",
    usage: "hero institucional, fundos premium discretos e painel de qualidade",
    auditRoute: "/qualidade",
  },
  {
    id: "team-multiprofessional",
    group: "Ilustração",
    name: "Equipe multiprofissional",
    path: "attached_assets/images/team-multiprofessional.webp",
    src: brandAssets.illustrations.teamMultiprofessional,
    status: "ativo",
    usage: "fluxos multiprofissionais, família, PDFs e painel de qualidade",
    auditRoute: "/qualidade",
  },
];

export const assetInventory = visualAssetRegistry.map((asset) => ({
  group: asset.group,
  name: asset.name,
  status: asset.status === "ativo" ? "A — ativo e auditado" : asset.status === "secundario" ? "A — secundário e auditado" : "B — apoio e auditado",
  usage: asset.usage,
})) as ReadonlyArray<{ group: string; name: string; status: string; usage: string }>;

const sizeClasses = {
  xs: "w-8 h-8",
  sm: "w-10 h-10",
  md: "w-16 h-16",
  lg: "w-24 h-24",
  xl: "w-32 h-32",
} as const;

interface SafeAssetImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackClassName?: string;
  onLoadStateChange?: (loaded: boolean) => void;
  /**
   * Para a imagem mais provável de ser o LCP da rota (ex.: a foto do hero da
   * home, acima da dobra). `loading="lazy"` é o padrão certo para o resto do
   * app, mas aplicado sem exceção também atrasava essa foto — o navegador só
   * prioriza o download depois do layout, empurrando o LCP.
   */
  priority?: boolean;
  /** Dimensões intrínsecas do arquivo: reservam a proporção antes do download. O CSS continua mandando no tamanho. */
  width?: number;
  height?: number;
}

export function SafeAssetImage({
  src,
  alt,
  className = "",
  fallbackClassName = "",
  onLoadStateChange,
  priority = false,
  width,
  height,
}: SafeAssetImageProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex h-full min-h-[96px] w-full items-center justify-center rounded-2xl border border-destructive/40 bg-destructive/10 text-destructive ${fallbackClassName}`}
        role="img"
        aria-label={`Imagem indisponível: ${alt}`}
      >
        <div className="flex flex-col items-center gap-2 text-center text-xs font-semibold">
          <ImageOff className="h-5 w-5" />
          <span>Imagem não abriu</span>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      className={`${className} ${loaded ? "opacity-100" : "opacity-0"} transition-opacity duration-200`}
      onLoad={() => {
        setLoaded(true);
        onLoadStateChange?.(true);
      }}
      onError={() => {
        setFailed(true);
        onLoadStateChange?.(false);
      }}
    />
  );
}

interface BrandMarkProps {
  size?: keyof typeof sizeClasses;
  showWordmark?: boolean;
  compact?: boolean;
  className?: string;
  imageClassName?: string;
  titleClassName?: string;
  subtitle?: string;
}

export function BrandMark({
  size = "md",
  showWordmark = false,
  compact = false,
  className = "",
  imageClassName = "",
  titleClassName = "",
  subtitle = "Plataforma Clínica de Neuropediatria",
}: BrandMarkProps) {
  return (
    <div className={`flex items-center ${compact ? "gap-2" : "gap-3"} ${className}`}>
      <div className="relative flex-shrink-0">
        <div className="absolute inset-0 rounded-[1.35rem] bg-amber-400/25 blur-md" aria-hidden="true" />
        <SafeAssetImage
          src={brandAssets.masterShield}
          alt="Escudo Dr. Jadson Fraga — logo mestre NeuroPed"
          className={`${sizeClasses[size]} relative rounded-[1.2rem] object-cover shadow-lg ring-2 ring-amber-300/60 dark:ring-amber-400/40 ${imageClassName}`}
          fallbackClassName={sizeClasses[size]}
        />
        <span className="absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-lg bg-gradient-to-br from-amber-300 to-yellow-600 text-red-950 shadow-md ring-1 ring-white/70 dark:ring-black/40" aria-hidden="true">
          <Zap className="h-3 w-3" strokeWidth={2.5} />
        </span>
      </div>
      {showWordmark && (
        <div className="min-w-0">
          <p className={`truncate text-base font-bold tracking-tight text-foreground ${titleClassName}`}>NeuroPed</p>
          <p className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{subtitle}</p>
        </div>
      )}
    </div>
  );
}

export function MiniShield({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-red-800 via-red-700 to-red-950 text-amber-300 shadow-sm ring-1 ring-amber-400/40 ${className}`} aria-hidden="true">
      <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2.25} />
    </span>
  );
}

export function BrandWatermark({ className = "" }: { className?: string }) {
  return (
    <div className={`pointer-events-none absolute opacity-[0.055] dark:opacity-[0.075] ${className}`} aria-hidden="true">
      <SafeAssetImage src={brandAssets.masterShield} alt="" className="h-full w-full object-contain no-zoom-media" />
    </div>
  );
}

export function ClinicalBrandIcon({ className = "" }: { className?: string }) {
  return (
    <div className={`relative flex items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-red-800 via-red-700 to-slate-950 shadow-md ring-1 ring-amber-300/40 ${className}`}>
      <Brain className="h-5 w-5 text-amber-200" strokeWidth={1.75} aria-hidden="true" />
      <Zap className="absolute -right-1 -bottom-1 h-5 w-5 text-amber-400/80" strokeWidth={2.25} aria-hidden="true" />
    </div>
  );
}

type AssetShowcaseVariant = "clinical" | "family" | "mascots" | "all";

const showcaseIds: Record<AssetShowcaseVariant, string[]> = {
  clinical: ["child-assessment", "team-multiprofessional", "mental-health-child", "hero-brain", "dr-atendimento-crianca", "neural-abstract"],
  family: ["child-development", "team-multiprofessional", "dr-selfie", "mental-health-child", "child-assessment", "dr-arte"],
  mascots: ["dr-superdoctor", "dr-arte", "dr-selfie"],
  all: visualAssetRegistry.map((asset) => asset.id),
};

interface AssetShowcaseProps {
  variant?: AssetShowcaseVariant;
  title?: string;
  subtitle?: string;
  max?: number;
  compact?: boolean;
  className?: string;
}

export function AssetShowcase({
  variant = "clinical",
  title = "Biblioteca visual NeuroPed",
  subtitle = "Mascotes e ilustrações oficiais reaproveitados com proporção preservada.",
  max = 6,
  compact = false,
  className = "",
}: AssetShowcaseProps) {
  const allowed = new Set(showcaseIds[variant]);
  const assets = visualAssetRegistry.filter((asset) => allowed.has(asset.id)).slice(0, max);

  return (
    <section className={`overflow-hidden rounded-3xl border border-border/70 bg-card/80 p-4 shadow-sm ${className}`} aria-label={title}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">assets oficiais</p>
          <h2 className="text-base font-bold text-foreground">{title}</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{subtitle}</p>
        </div>
        <span className="hidden rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-primary sm:inline-flex">
          {assets.length} usados
        </span>
      </div>
      <div className={`grid gap-2 ${compact ? "grid-cols-3 sm:grid-cols-6" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6"}`}>
        {assets.map((asset) => (
          <div key={asset.id} className="group overflow-hidden rounded-2xl border border-border/70 bg-background/60 p-2">
            <div className="asset-proportion-box aspect-card-safe rounded-xl bg-muted/40">
              <SafeAssetImage src={asset.src} alt={asset.name} className="no-zoom-media h-full w-full rounded-xl object-contain" />
            </div>
            {!compact && (
              <p className="mt-2 line-clamp-2 text-[10px] font-semibold leading-tight text-muted-foreground group-hover:text-foreground">
                {asset.name}
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
