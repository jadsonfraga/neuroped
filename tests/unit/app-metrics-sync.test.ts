/**
 * Auditoria 23/12/2026, P2: o tour e a Home diziam "253 escalas" enquanto o
 * catálogo aplicável tinha 375. A contagem exibida tem de bater com o
 * catálogo real.
 *
 * Rodar: node --import tsx tests/unit/app-metrics-sync.test.ts
 */
import assert from "node:assert/strict";
import { appMetrics } from "../../client/src/data/appMetrics";
import { allScales } from "../../client/src/data/scaleFilter";

assert.equal(
  appMetrics.scaleCount,
  allScales.length,
  `appMetrics.scaleCount (${appMetrics.scaleCount}) difere do catálogo aplicável (${allScales.length}): atualize client/src/data/appMetrics.ts`,
);
console.log(`app-metrics-sync: ${allScales.length} escalas no catálogo e no texto exibido OK`);
