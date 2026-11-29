import { build } from "esbuild";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";

await mkdir("dist/cognitive-preview", { recursive: true });
await build({
  entryPoints: ["tests/helpers/cognitive-lab-entry.tsx"],
  bundle: true,
  format: "esm",
  platform: "browser",
  jsx: "automatic",
  outfile: "dist/cognitive-preview/lab.js",
  define: {
    "import.meta.env": JSON.stringify({
      MODE: "test",
      DEV: false,
      PROD: false,
      VITE_AUTH_MODE: "auto",
      VITE_ZONE: "full",
    }),
    "process.env.NODE_ENV": '"production"',
  },
});
const css = (await readdir("dist/public/assets")).filter((file) =>
  file.endsWith(".css"),
);
await writeFile(
  "dist/cognitive-preview/lab.css",
  (
    await Promise.all(
      css.map((file) => readFile("dist/public/assets/" + file, "utf8")),
    )
  ).join("\n"),
);
await writeFile(
  "dist/cognitive-preview/index.html",
  '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Cognitive Lab · bancada sintética</title><link rel="stylesheet" href="/lab.css"></head><body><div id="root"></div><script type="module" src="/lab.js"></script></body></html>',
);
