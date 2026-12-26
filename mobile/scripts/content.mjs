/**
 * Isi pelajaran di aplikasi disalin dari sumber web (frontend/src), supaya web dan aplikasi selalu sama.
 * node scripts/content.mjs          menulis ulang src/content/*.json
 * node scripts/content.mjs --check  gagal bila salinannya sudah berbeda dengan web (dipakai CI)
 */
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const web = path.resolve(here, "../../frontend/src");
const check = process.argv.includes("--check");
const out = await build({
  entryPoints: [path.join(here, "entry.ts")],
  bundle: true, write: false, format: "esm", platform: "node", jsx: "automatic",
  alias: { "@": web },
  nodePaths: [path.resolve(here, "../node_modules")],
  // Pustaka React di web tidak dipakai di sini, hanya datanya
  external: ["react", "react/jsx-runtime", "next/*"],
  treeShaking: true,
  // zod hanya memeriksa jawaban server di web. Datanya tidak memerlukannya, jadi cukup diganti benda kosong
  plugins: [{
    name: "tanpa-zod",
    setup(b) {
      b.onResolve({ filter: /^zod$/ }, () => ({ path: "zod", namespace: "kosong" }));
      b.onLoad({ filter: /.*/, namespace: "kosong" }, () => ({ contents: "export const z = new Proxy(function () {}, { get: () => z, apply: () => z });" }));
    },
  }],
});
const made = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString("base64")}`);
let stale = 0;
for (const [name, value] of Object.entries(made)) {
  const file = path.resolve(here, `../src/content/${name}.json`);
  const next = `${JSON.stringify(value)}\n`;
  let old = "";
  try {
    old = readFileSync(file, "utf8");
  } catch {
    /* belum ada */
  }
  if (old === next) continue;
  if (check) {
    console.error(`src/content/${name}.json tidak sama dengan web. Jalankan: npm run content`);
    stale = 1;
  } else {
    writeFileSync(file, next);
    console.log("ditulis", name, next.length);
  }
}
process.exit(stale);
