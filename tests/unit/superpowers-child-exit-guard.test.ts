import { test } from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { readFileSync, readdirSync } from "node:fs";
import { CHILD_EXIT_BUTTON_IDS, CHILD_EXIT_HOLD_MS, childExitGuardScript, renderMessage, withChildExitGuard } from "../../client/src/features/superpowers/frameProtocol";

type Handler = (event: FakeEvent) => void;
interface FakeEvent { target: unknown; detail?: number; defaultPrevented?: boolean; stopped?: boolean; preventDefault(): void; stopImmediatePropagation(): void }

function harness(options: { id?: string; holdLabel?: string } = {}) {
  const id = options.id ?? "returnAdult";
  const attributes: Record<string, string> = options.holdLabel === undefined ? {} : { "data-adult-hold": options.holdLabel };
  const handlers: Record<string, Handler[]> = {};
  const nodes: Record<string, { id: string; textContent: string; attrs: Record<string, string> }> = {};
  const button = {
    id,
    attrs: {} as Record<string, string>,
    closest: (selector: string) => (selector.split(",").some((part) => part === `#${id}` || (part === "[data-adult-hold]" && "data-adult-hold" in attributes)) ? button : null),
    getAttribute: (name: string) => attributes[name] ?? null,
    setAttribute(name: string, value: string) { this.attrs[name] = value; },
    insertAdjacentElement(_where: string, el: { id: string; textContent: string; attrs: Record<string, string> }) { nodes[el.id] = el; },
  };
  const timers: Array<() => void> = [];
  const document = {
    addEventListener: (name: string, fn: Handler) => { (handlers[name] ??= []).push(fn); },
    getElementById: (elementId: string) => (elementId === id ? button : nodes[elementId] ?? null),
    createElement: () => ({ id: "", textContent: "", style: {}, attrs: {} as Record<string, string>, setAttribute(n: string, v: string) { this.attrs[n] = v; } }),
  };
  const body = childExitGuardScript().replace(/^<script[^>]*>/, "").replace(/<\/script>$/, "");
  runInNewContext(body, { document, setTimeout: (fn: () => void) => timers.push(fn) });
  let clicked = 0;
  const fire = (name: string, detail?: number) => {
    const event: FakeEvent = { target: button, detail, preventDefault() { this.defaultPrevented = true; }, stopImmediatePropagation() { this.stopped = true; } };
    for (const fn of handlers[name] ?? []) fn(event);
    if (name === "click" && !event.stopped) clicked += 1;
    return event;
  };
  return { fire, runTimers: () => timers.splice(0).forEach((fn) => fn()), clicks: () => clicked, hint: () => nodes[`${id}-adult-hint`]?.textContent, note: () => nodes[`${id}-adult-note`]?.textContent };
}

test("saída da criança: toque rápido não devolve a tela ao adulto e mostra a instrução", () => {
  const h = harness();
  h.fire("pointerdown");
  h.fire("pointerup");
  const click = h.fire("click", 1);
  assert.equal(click.stopped, true);
  assert.equal(h.clicks(), 0);
  assert.match(h.hint() ?? "", /segure o botão por 1 segundo/);
});

test("saída da criança: segurar o tempo combinado libera; teclado e leitor de tela ativam direto", () => {
  const h = harness();
  h.fire("pointerdown");
  h.runTimers();
  h.fire("pointerup");
  h.fire("click", 1);
  assert.equal(h.clicks(), 1);
  h.fire("click", 0);
  assert.equal(h.clicks(), 2);
  assert.equal(CHILD_EXIT_HOLD_MS, 900);
});

test("proteção injetada pelo pai, uma vez, sem alterar o HTML autoral", () => {
  const html = "<html><body><button id=\"returnAdult\">Voltar à aplicadora</button></body></html>";
  const guarded = renderMessage(html).html;
  assert.equal(guarded.match(/data-neuroped-child-exit-guard/g)?.length, 1);
  assert.ok(guarded.indexOf("data-neuroped-child-exit-guard") < guarded.indexOf("</body>"));
  assert.match(guarded, /Isso não registra uma resposta/);
  assert.match(guarded, /Se recarregar ou sair da página/);
  assert.equal(withChildExitGuard(guarded), guarded);
  assert.equal(guarded.replace(childExitGuardScript(), ""), html);
});

test("todo roteiro Superpowers com tela da criança usa um dos botões protegidos", () => {
  const dir = "shared/superpowers/content";
  for (const file of readdirSync(dir).filter((name) => name.endsWith(".html"))) {
    const html = readFileSync(`${dir}/${file}`, "utf8");
    if (!html.includes("Voltar à aplicadora")) continue;
    assert.ok(CHILD_EXIT_BUTTON_IDS.some((id) => html.includes(`id="${id}"`)), `${file}: botão de saída fora da proteção`);
  }
});

test("ação de adulto marcada com data-adult-hold exige segurar e diz o verbo do botão", () => {
  const h = harness({ id: "finish", holdLabel: "encerrar" });
  h.fire("pointerdown");
  h.fire("pointerup");
  const click = h.fire("click", 1);
  assert.equal(click.stopped, true, "toque comum não executa a ação");
  assert.equal(h.clicks(), 0);
  assert.match(h.hint() ?? "", /segure o botão por 1 segundo para encerrar\./);
  h.fire("pointerdown");
  h.runTimers();
  h.fire("pointerup");
  h.fire("click", 1);
  assert.equal(h.clicks(), 1, "segurar o tempo combinado libera a ação");
});

test("saída sem o atributo mantém a instrução de voltar nas outras abas", () => {
  const h = harness();
  h.fire("pointerdown");
  h.fire("pointerup");
  h.fire("click", 1);
  assert.match(h.hint() ?? "", /segure o botão por 1 segundo para voltar\./);
});

test("ocultar modelo é controle de adulto em todo roteiro: exige segurar", () => {
  const dir = "shared/superpowers/content";
  let checked = 0;
  for (const file of readdirSync(dir).filter((name) => name.endsWith(".html"))) {
    const html = readFileSync(`${dir}/${file}`, "utf8");
    if (!html.includes('id="phase"')) continue;
    checked += 1;
    assert.match(html, /<button id="phase" data-adult-hold="alternar o modelo"/, `${file}: ocultar modelo fora da proteção`);
  }
  assert.ok(checked >= 4, "ao menos quatro roteiros usam o controle de ocultar modelo");
});

test("tela da criança sem nota fixa: a orientação ao adulto aparece só ao toque na saída", () => {
  const h = harness();
  assert.equal(h.note(), undefined, "nota persistente não deve ficar na tela da criança");
  h.fire("pointerdown");
  h.fire("pointerup");
  h.fire("click", 1);
  assert.match(h.hint() ?? "", /segure o botão por 1 segundo para voltar\./);
  assert.match(h.hint() ?? "", /Isso não registra uma resposta/);
  assert.match(h.hint() ?? "", /Se recarregar ou sair da página/);
});

test("ação com data-adult-hold não recebe o texto de saída da aplicadora", () => {
  const h = harness({ id: "finish", holdLabel: "encerrar" });
  h.fire("pointerdown");
  h.fire("pointerup");
  h.fire("click", 1);
  assert.doesNotMatch(h.hint() ?? "", /Isso não registra uma resposta/);
});
