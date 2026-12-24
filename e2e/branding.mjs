// E2E identitas brand MANABI (docs/74, docs/108): lambang Daun MANABI, wordmark, tagline Jepang, favicon, manifest, OG image.
// Tidak butuh backend: BASE=http://localhost:3000 node e2e/branding.mjs
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.BASE ?? "http://localhost:3000";
const TAGLINE = "日本語のその先へ、もっと広い世界へ。";
const OLD = /manabi-emblem|manabi-mark|manabi-maple|manabi-logo-horizontal|og-image\.jpg/;
const results = [];
const check = (name, ok, extra = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"} ${name} ${extra}`); };

const browser = await chromium.launch();
for (const width of [1440, 390, 360]) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  const old = [];
  p.on("request", (r) => OLD.test(r.url()) && old.push(r.url()));
  for (const [path, id] of [["/", "lp-logo"], ["/program", "lp-logo"], ["/login", "auth-logo"], ["/register", "auth-logo"]]) {
    await p.goto(`${BASE}${path}`);
    const logo = p.getByTestId(id).first();
    await logo.waitFor();
    await p.waitForTimeout(500);
    const mark = logo.locator("img");
    check(`${width} ${path}: lambang baru termuat`, await mark.evaluate((i) => i.complete && i.naturalWidth > 0 && i.getAttribute("src") === "/brand/manabi-daun.svg"));
    const tag = logo.getByTestId(`${id}-tagline`);
    check(`${width} ${path}: tagline`, (await tag.textContent()) === TAGLINE && (await tag.isVisible()));
    check(`${width} ${path}: tagline terbaca di ponsel`, width > 640 || (await tag.evaluate((t) => parseFloat(getComputedStyle(t).fontSize))) >= 10);
    check(`${width} ${path}: logo tidak menabrak tombol`, await logo.evaluate((l) => { const n = l.parentElement.lastElementChild.getBoundingClientRect(); const c = l.lastElementChild.getBoundingClientRect(); return c.right <= n.left; }));
    check(`${width} ${path}: tanpa tagline lama`, !/Beyond Japanese|学び続ける/.test(await p.locator("body").innerText()));
    check(`${width} ${path}: tanpa geser samping`, (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
  }
  check(`${width}: tidak ada aset lama`, old.length === 0, old.join(","));
  await p.close();
}
const p = await browser.newPage();
await p.goto(BASE);
const head = await p.evaluate(() => ({
  icons: [...document.querySelectorAll("link[rel~=icon],link[rel=apple-touch-icon]")].map((l) => l.getAttribute("href")),
  manifest: document.querySelector("link[rel=manifest]").getAttribute("href"),
  og: new URL(document.querySelector("meta[property='og:image']").content).pathname,
}));
const mf = await (await p.request.get(new URL(head.manifest, BASE).href)).json();
check("manifest: ikon maskable", mf.icons.some((i) => i.purpose === "maskable"));
for (const url of [...head.icons, ...mf.icons.map((i) => i.src), head.og, "/brand/manabi-wordmark.svg", "/brand/manabi-primary-logo.svg"]) {
  const r = await p.request.get(new URL(url, BASE).href);
  check(`aset ${url} 200`, r.status() === 200, r.headers()["content-type"]);
}
await browser.close();
const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
