import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
const source = readFileSync("client/src/pages/exame-via-assistente.tsx", "utf8");
test("Só tablet é aba destacada, ao lado do presencial e com painel identificável", () => {
  assert.match(source, /<TabsList aria-label="Modo da aplicação"/);
  assert.match(source, /<TabsTrigger value="tablet" disabled=\{hasRecords\}/);
  assert.match(source, /<TabsTrigger value="presence" disabled=\{hasRecords\}/);
  assert.match(source, /<TabsContent value=\{mode\}/);
});
