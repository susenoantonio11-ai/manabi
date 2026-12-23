// E2E docs/79: daftar pola N5 sampai N1 langsung muncul di pemilih Level dan Pola (Add Material), tanpa mengetik.
// Butuh AI_PROVIDER=mock dan akun demo berperan admin. SHOTS=<folder> menyimpan tangkapan layar.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID", deviceScaleFactor: 2 })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
await page.goto(`${B}/login`);
await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
await page.click("[data-testid=auth-submit]");
await page.waitForURL((u) => !u.pathname.startsWith("/login"));
const admin = async (p) => (await page.request.get(`${B}/api/v1${p}`)).json();
const at = (id) => page.locator(`[data-testid=${id}]`);
const names = (id) => at(id).locator("option").allInnerTexts();
const shot = async (name) => {
  if (!SHOTS) return;
  await at("explainer-studio").evaluate((e) => { e.style.scrollMarginTop = "90px"; e.scrollIntoView({ block: "start" }); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
const TEST = "～ようものなら";
for (const g of await admin("/grammar")) if (g.pattern === TEST) await page.request.delete(`${B}/api/v1/admin/explainers/patterns/${g.id}`);

await page.goto(`${B}/course/add-material?section=explainer`);
await at("exs-level").waitFor();
const before = (await admin("/grammar")).length;
for (const n of [5, 4, 3, 2, 1]) {
  await at("exs-level").selectOption(String(n));
  const want = await admin(`/admin/explainers/patterns?level=${n}`);
  await page.waitForFunction((x) => document.querySelector("[data-testid=exs-grammar]").options.length === x, want.length + 1);
  ok(want.length >= 40, `N${n}: ${want.length} pola siap dipilih`);
}
await at("exs-level").selectOption("2");
await page.waitForFunction((p) => [...document.querySelector("[data-testid=exs-grammar]").options].some((o) => o.text === p), TEST);
await at("exs-grammar").selectOption({ label: TEST });
ok(await at("exs-new-pattern").inputValue() === TEST && await at("exv-new-pattern").inputValue() === TEST, "pola yang dipilih terisi di kedua kartu tanpa mengetik");
ok(await at("exv-grammar").inputValue() === `new:${TEST}`, "pilihan sama di kedua kartu");
ok((await admin("/grammar")).length === before, "memilih saja tidak menambah pola di database");
await shot("daftar-pola-1440");
await at("exs-level").selectOption("3");
ok(await at("exs-new-pattern").inputValue() === "", "ganti level mengosongkan pilihan");
await at("exs-level").selectOption("2");
await page.waitForFunction((p) => [...document.querySelector("[data-testid=exs-grammar]").options].some((o) => o.text === p), TEST);
await at("exv-grammar").selectOption({ label: TEST });
await at("exs-new-ai").click();
await at("exs-form-save").waitFor({ timeout: 20000 });
await at("exs-form-save").click();
await page.waitForFunction(() => document.querySelector("[data-testid=exv-grammar]").value.startsWith("grammar:"));
ok((await names("exs-grammar")).filter((x) => x.startsWith(TEST)).length === 1, "setelah disimpan tidak ada pola ganda");
ok(await at("exs-new-pattern").inputValue() === "" && await at("exv-new-pattern").inputValue() === "", "kolom tulis kembali kosong");
await at("exs-new-pattern").fill("～てみてもいいですか");
ok(await at("exs-new-pattern").inputValue() === "～てみてもいいですか", "pola di luar daftar tetap bisa ditulis");
await at("exs-program").selectOption("jft");
await page.waitForFunction(() => document.querySelector("[data-testid=exs-grammar]").options.length > 40);
ok(true, "daftar juga ada di program JFT (A1 dan A2)");
await page.setViewportSize({ width: 390, height: 844 });
ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "ponsel: tidak ada geser samping");
await shot("daftar-pola-390");
ok(!errors.length, `tanpa galat halaman ${errors.join(" | ")}`);
await browser.close();
