// ============================================================
// Exemplos práticos para PAIS — camada ADITIVA de ajuda por item.
//
// Ordem do titular (21/12/2026): um exemplo caprichado para cada
// pergunta dirigida aos pais no Banco de Escalas, para a família
// responder sem dúvidas, sem exagerar e sem diminuir. Cada exemplo
// traz uma cena concreta do dia a dia e, quando o item é de
// frequência/comportamento observável, o contraste do que CONTA e
// do que NÃO conta.
//
// Desenho (só aditivo, como sempre):
//  - Os textos vivem AQUI e nos arquivos de dados irmãos
//    (escalaExemplosPaisDadosA/B1/B2.ts), chaveados por
//    id da escala + índice do item — NENHUM arquivo de dados de
//    escala existente é alterado.
//  - A mescla acontece nos dois pontos de exibição onde os pais
//    leem as perguntas: getInteractiveScale de interactiveScales.ts
//    (runner no app + questionário remoto da família) e
//    getInteractiveScale de interactiveScaleItems.ts (GenericScale).
//  - A mescla SÓ preenche item sem exemplo: exemplo que já existe
//    no instrumento nunca é sobrescrito.
//  - Nada muda em texto de item, opções, escore, corte ou fluxo.
//
// Recorte desta entrega (inventário no corpo do PR):
//  - Sistema A (interactiveScales): q-chat-10, psc17, ari — as
//    escalas de relato dos pais do fluxo remoto/runner.
//  - Sistema B (interactiveScaleItems): todas as escalas do
//    catálogo com respondente SOMENTE "pais" cujos itens são sobre
//    a criança e ainda não tinham exemplo.
//  - Fora do recorte, com motivo registrado: escalas de
//    autorrelato do cuidador sobre si mesmo (phq9-cuidador,
//    gad7-cuidador, epds, na-sobrecarga-cuidador,
//    na-apoio-rede-cuidador) — PHQ-9 e EPDS têm ainda item de
//    ideação de autolesão, que não recebe "exemplo prático" sem
//    revisão clínica do titular; e escalas de autorrelato do
//    paciente (gad7ped, smfq) e de dor (fps-r/faces, nrs, vas),
//    que não são perguntas dirigidas aos pais.
//
// Rollback: basta virar ESCALA_EXEMPLOS_PAIS_ATIVO para false —
// a camada inteira some das telas sem tocar em nenhum instrumento.
// ============================================================

import { EXEMPLOS_PAIS_SISTEMA_A } from "./escalaExemplosPaisDadosA";
import {
  EXEMPLOS_PAIS_SISTEMA_B1,
  EXEMPLOS_PAIS_SISTEMA_B2,
} from "./escalaExemplosPaisDadosB";

/** Liga/desliga TODA a camada de exemplos para pais. */
export const ESCALA_EXEMPLOS_PAIS_ATIVO = true;

/** Mapa combinado do Sistema B (interactiveScaleItems). */
export const EXEMPLOS_PAIS_SISTEMA_B: Readonly<
  Record<string, Readonly<Record<number, string>>>
> = { ...EXEMPLOS_PAIS_SISTEMA_B1, ...EXEMPLOS_PAIS_SISTEMA_B2 };

export { EXEMPLOS_PAIS_SISTEMA_A };

type ItemComExemplo = { example?: string };

/**
 * Sistema A: preenche `example` dos itens que ainda não têm, a partir
 * da camada. Retorna a MESMA referência quando nada muda (flag
 * desligada, escala fora da camada ou tudo já com exemplo).
 */
export function comExemplosPaisA<
  T extends { id: string; items: ItemComExemplo[] },
>(def: T): T {
  if (!ESCALA_EXEMPLOS_PAIS_ATIVO) return def;
  const mapa = EXEMPLOS_PAIS_SISTEMA_A[def.id];
  if (!mapa) return def;
  let mudou = false;
  const items = def.items.map((item, indice) => {
    if (item.example && item.example.trim()) return item;
    const exemplo = mapa[indice];
    if (!exemplo) return item;
    mudou = true;
    return { ...item, example: exemplo };
  });
  return mudou ? { ...def, items } : def;
}

type ItemSistemaB = string | { text: string; example?: string };

/**
 * Sistema B: idem, sobre os itens achatados dos domínios (na ordem
 * dos domínios). Item em string simples com exemplo na camada vira
 * objeto { text, example } — forma que o GenericScale já renderiza
 * (itemExample). Item que já tem exemplo é preservado intacto.
 */
export function comExemplosPaisB<
  T extends { domains: Array<{ items: ItemSistemaB[] }> },
>(id: string, def: T): T {
  if (!ESCALA_EXEMPLOS_PAIS_ATIVO) return def;
  const mapa = EXEMPLOS_PAIS_SISTEMA_B[id];
  if (!mapa) return def;
  let mudou = false;
  let indice = -1;
  const domains = def.domains.map((dominio) => {
    let dominioMudou = false;
    const items = dominio.items.map((item) => {
      indice += 1;
      const atual =
        typeof item === "string" ? undefined : item.example;
      if (atual && atual.trim()) return item;
      const exemplo = mapa[indice];
      if (!exemplo) return item;
      dominioMudou = true;
      return typeof item === "string"
        ? { text: item, example: exemplo }
        : { ...item, example: exemplo };
    });
    if (dominioMudou) mudou = true;
    return dominioMudou ? { ...dominio, items } : dominio;
  });
  return mudou ? { ...def, domains } : def;
}
