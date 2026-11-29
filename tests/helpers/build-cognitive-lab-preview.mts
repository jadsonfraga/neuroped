import { build } from "esbuild";
import {
  copyFile,
  mkdir,
  readFile,
  readdir,
  writeFile,
} from "node:fs/promises";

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

await copyFile(
  "client/public/dr-jadson-mascot-guide.webp",
  "dist/cognitive-preview/dr-jadson-mascot-guide.webp",
);

// Real CSS viewports for manual desktop/tablet/mobile layout inspection.
await writeFile(
  "dist/cognitive-preview/responsive.html",
  `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Cogteste — inspeção responsiva sintética</title><body style="margin:0;background:#e9edf0;font:16px system-ui"><div style="padding:12px"><label>Largura da área de teste <select aria-label="Largura da área de teste" onchange="document.getElementById('viewport').style.width=this.value+'px'"><option value="390">Celular · 390 px</option><option value="320">Celular compacto · 320 px</option><option value="768">Tablet · 768 px</option><option value="1280">Computador · 1280 px</option></select></label><p>Somente dados sintéticos. Verifica layout CSS; não simula hardware nem precisão temporal.</p></div><iframe id="viewport" title="Cogteste sintético" src="/index.html" style="display:block;margin:0 auto;width:390px;max-width:100%;height:900px;border:1px solid #aeb7bf;background:white"></iframe></body></html>`,
);
