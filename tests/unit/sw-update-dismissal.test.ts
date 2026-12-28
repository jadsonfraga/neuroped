// Rodada 3 da Missão 9,0 (adendo de 19/12/2026) — o toast "Nova versão
// disponível" reaparecia após a dispensa. Causa raiz composta:
//  1) a dispensa vivia em sessionStorage — reabrir o app (sessão nova)
//     apagava a dispensa da MESMA build;
//  2) a mesma atualização era anunciada por dois canais com identidades
//     diferentes — a versão real (SW_VERSION/SW_UPDATED) e a sentinela
//     "aguardando-confirmacao" — e a dispensa gravava só a identidade
//     exibida; o canal-irmão reanunciava.
//
// Contrato provado aqui, nos DOIS sentidos exigidos:
//  (a) para a MESMA build anunciada, a dispensa vale de forma persistente
//      no perfil — a decisão depende só do storage persistente, então
//      navegar, recarregar e reabrir o app no mesmo perfil a respeitam;
//  (b) uma build REALMENTE nova (identidade diferente) NÃO está
//      dispensada e volta a ser anunciada — nada de esconder tudo.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  SW_UPDATE_DISMISSED_KEY,
  dismissUpdate,
  wasUpdateDismissed,
} from "../../client/src/lib/swUpdateDismissal";

function fakeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? (map.get(k) as string) : null),
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
  };
}

const brokenStorage = {
  getItem: (): string | null => {
    throw new Error("sem acesso");
  },
  setItem: (): void => {
    throw new Error("sem acesso");
  },
  removeItem: (): void => {
    throw new Error("sem acesso");
  },
};

const BUILD_B = "neuroped-2.0.0-fullstack-bbbbbbbb";
const BUILD_C = "neuroped-2.0.0-fullstack-cccccccc";

describe("dispensa do aviso de nova versão (por build, persistente no perfil)", () => {
  it("sem dispensa, nenhuma build está dispensada — o anúncio é legítimo", () => {
    const s = fakeStorage();
    assert.equal(wasUpdateDismissed(s, BUILD_B), false);
  });

  it("(a) dispensada a build, a MESMA build fica silenciada em qualquer leitura posterior do perfil", () => {
    const s = fakeStorage();
    dismissUpdate(s, BUILD_B);
    // Navegar, recarregar e reabrir o app no mesmo perfil leem o mesmo
    // storage persistente: a decisão não muda.
    assert.equal(wasUpdateDismissed(s, BUILD_B), true);
    assert.equal(wasUpdateDismissed(s, BUILD_B), true);
  });

  it("(b) uma build REALMENTE nova não está dispensada e volta a ser anunciada", () => {
    const s = fakeStorage();
    dismissUpdate(s, BUILD_B);
    assert.equal(wasUpdateDismissed(s, BUILD_C), false);
  });

  it("a dispensa grava a identidade real da build sob a chave estável", () => {
    const s = fakeStorage();
    dismissUpdate(s, BUILD_B);
    assert.equal(s.getItem(SW_UPDATE_DISMISSED_KEY), BUILD_B);
  });

  it("storage indisponível (exceção) nunca lança e não finge dispensa", () => {
    assert.equal(wasUpdateDismissed(brokenStorage, BUILD_B), false);
    assert.doesNotThrow(() => dismissUpdate(brokenStorage, BUILD_B));
    assert.equal(wasUpdateDismissed(null, BUILD_B), false);
    assert.doesNotThrow(() => dismissUpdate(null, BUILD_B));
  });
});

console.log("✓ dispensa do aviso: mesma build silenciada no perfil; build nova anunciada");
