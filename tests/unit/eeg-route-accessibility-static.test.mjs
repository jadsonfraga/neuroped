/**
 * Regressão da remoção A1/B1 (auditoria profunda 2026-12-15).
 *
 * Decisões do Dr. Jadson: EEG e Nesplora estão ABANDONADOS desde 2026-12-03
 * — nunca anunciar EEG como serviço. A página pública de Vídeo-EEG
 * domiciliar (/#/eletroencefalograma) sai do ar: rota, página e handoff
 * público removidos. Conteúdo educativo sobre EEG em escalas/diários e
 * textos clínicos (ex.: laudo) NÃO é serviço e permanece.
 *
 * B1: client/src/components/BoaConsultaScheduleWidget.tsx não era usado em
 * nenhuma tela e mandava "concluir a solicitação" no BoaConsulta,
 * contradizendo a regra de que só a recepção agenda. Arquivo removido.
 *
 * (Este arquivo substitui o antigo teste que garantia a permanência da
 * página de EEG — a decisão clínica/comercial foi revertida pelo titular.)
 */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = new URL("../..", import.meta.url);
const read = (rel) => readFileSync(new URL(rel, root), "utf8");
const exists = (rel) => existsSync(new URL(rel, root));

test("A1: a página pública de Vídeo-EEG não existe mais", () => {
  assert.equal(
    exists("client/src/pages/eletroencefalograma.tsx"),
    false,
    "a página de Vídeo-EEG deve ter sido removida",
  );
});

test("A1: App.tsx não importa, não roteia e não entrega a página de EEG", () => {
  const app = read("client/src/App.tsx");
  assert.doesNotMatch(app, /eletroencefalograma/i, "App.tsx sem qualquer referência à rota de EEG");
  assert.doesNotMatch(app, /EletroencefalogramaPage/, "sem o componente da página de EEG");
});

test("A1: a rota some dos catálogos de rotas e da política de guarda", () => {
  for (const rel of [
    "client/src/security/knownRoutes.ts",
    "client/src/security/routeGuardPolicy.ts",
    "client/src/lib/publicRoutes.ts",
  ]) {
    assert.doesNotMatch(read(rel), /"\/eletroencefalograma"/, `${rel} sem a rota removida`);
  }
});

test("A1: a busca/navegação não encontra EEG como serviço", () => {
  const navigation = read("client/src/data/navigation.ts");
  assert.doesNotMatch(navigation, /eletroencefalograma/i, "navegação sem destino de EEG");
  assert.doesNotMatch(navigation, /v[ií]deo[- ]?eeg/i, "navegação sem oferta de Vídeo-EEG");
});

test("B1: o widget do BoaConsulta foi removido e nada o referencia", () => {
  assert.equal(
    exists("client/src/components/BoaConsultaScheduleWidget.tsx"),
    false,
    "BoaConsultaScheduleWidget.tsx deve ter sido removido",
  );
  const srcRoot = new URL("client/src/", root).pathname;
  const stack = [srcRoot];
  const offenders = [];
  while (stack.length) {
    const dir = stack.pop();
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (/\.(ts|tsx)$/.test(entry.name)) {
        const content = readFileSync(full, "utf8");
        if (/BoaConsultaScheduleGateway|BOACONSULTA_PROFILE|BoaConsultaScheduleWidget/.test(content)) {
          offenders.push(full);
        }
      }
    }
  }
  assert.deepEqual(offenders, [], "nenhum arquivo pode referenciar o widget removido");
});
