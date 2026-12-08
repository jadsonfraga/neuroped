import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

(globalThis as typeof globalThis & { React: typeof React }).React = React;
const { ChildFrame, ChapterScene } = await import("../../client/src/features/amanda/AmandaUi");

test("the active child task contains only its stimulus, without a repeated welcome frame", () => {
  const html = renderToStaticMarkup(React.createElement(ChildFrame, { calm: false }, React.createElement("p", null, "Estímulo sintético")));
  assert.match(html, /Estímulo sintético/);
  assert.doesNotMatch(html, /Vamos olhar juntos|amanda-child-guide|amanda-mascot/);
});

test("welcome and transition chapters are age appropriate and calm mode removes decoration", () => {
  const preschool = renderToStaticMarkup(React.createElement(ChapterScene, { months: 48, phase: "welcome", calm: false }));
  const adult = renderToStaticMarkup(React.createElement(ChapterScene, { months: 216, phase: "transition", calm: false }));
  const calm = renderToStaticMarkup(React.createElement(ChapterScene, { months: 48, phase: "welcome", calm: true }));
  assert.match(preschool, /Vamos começar/);
  assert.match(adult, /Próxima atividade/);
  assert.doesNotMatch(adult, /Vamos começar|brincadeira|criança/);
  assert.doesNotMatch(calm, /amanda-scene-art/);
});
