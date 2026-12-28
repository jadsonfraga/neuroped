// Área da família: diário e mensagens não falham em silêncio, não duplicam,
// usam o dia local e não criam "tomou" sem resposta da família.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync("client/src/pages/area-familia.tsx", "utf8");
const panel = readFileSync("client/src/components/clinical/FamilyAccessPanel.tsx", "utf8");

assert.doesNotMatch(page, /toISOString\(\)\.slice\(0, 10\)/, "diário sem data UTC");
assert.match(page, /entryDate: localIsoDate\(\)/);
assert.doesNotMatch(panel, /toISOString\(\)\.slice\(0, 10\)/, "data da consulta sem UTC");
assert.match(page, /medicationTaken: "",/, "padrão sem resposta");
assert.match(page, /<option value="">Não informado<\/option>/);
assert.match(page, /diaryForm\.medicationName && diaryForm\.medicationTaken\s*\? diaryForm\.medicationTaken === "sim"\s*: undefined/, "sem resposta não envia tomou/não tomou");

for (const fn of ["sendMessage", "saveDiary"]) {
  const body = page.slice(page.indexOf(`async function ${fn}`), page.indexOf("\n  }\n", page.indexOf(`async function ${fn}`)));
  assert.match(body, /try \{[\s\S]*catch \(e\)[\s\S]*setError\(/, `${fn}: falha aparece para a família`);
  assert.match(body, /finally \{/, `${fn}: libera o botão`);
}
assert.match(page, /disabled=\{diaryBusy\}/, "diário sem toque duplo");
assert.match(page, /disabled=\{!newMessage\.trim\(\) \|\| messageBusy\}/, "mensagem sem toque duplo");
assert.match(page, /disabled=\{!login\.trim\(\) \|\| !code\.trim\(\) \|\| loginBusy\}/, "login sem envio duplo");
assert.match(page, /aria-label="Mensagem para a clínica"/);
assert.match(page, /chartState === "unavailable"/, "gráfico não fica em Carregando para sempre");
assert.match(panel, /evolutionQuery\.isError/, "painel da equipe também");
console.log("✓ área da família: diário e mensagens com erro visível, sem duplicar, dia local e dado ausente preservado");
