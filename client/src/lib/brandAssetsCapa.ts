import drCapaJalecoEscudo from "@assets/images/dr-jadson-capa-jaleco-escudo.svg";

/**
 * Fatia estreita dos ativos de marca para a capa de entrada.
 *
 * A capa (EntryCover) só precisa da URL da foto oficial da seleção de
 * 17/12/2026. Importar o `brandAssets` completo de
 * `@/components/BrandAssets` arrastava para o grafo da capa o chunk do
 * logo mestre em base64 (`drJadsonMasterShieldLogo`: 128 KB, ~97 KB
 * gzip) — 100% sem uso na rota de entrada, pois quem consome
 * `masterShield` é o PageHero e a página de especialidades premium.
 * Medido no build 2627b181 (manifesto de produção): o estágio da capa
 * somava ~104 KB gzip além da entrada+App; sem o BrandAssets, cai para
 * poucos KB.
 *
 * O objeto exportado mantém a mesma forma (`brandAssets.photography…`)
 * e importa o MESMO arquivo-fonte que o BrandAssets importa, então a
 * URL servida é idêntica — nenhuma mudança visual ou de comportamento.
 * O registro completo (registry, mascotes, demais fotos e o logo
 * mestre) segue em `@/components/BrandAssets`, intocado.
 */
export const brandAssets = {
  photography: {
    /** Seleção 17/12/2026: jaleco com o escudo e martelo de reflexos — capa de entrada e foto principal do Sobre. */
    capaJalecoEscudo: drCapaJalecoEscudo,
  },
} as const;
