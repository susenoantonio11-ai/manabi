// E2E docs/84: materi yang baru berupa nama atau judul langsung bisa dibuatkan naskah AI di kedua kartu Add Material.
// Butuh AI_PROVIDER=mock dan akun demo berperan admin. SHOTS=<folder> menyimpan tangkapan layar.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch();
const errors = [];
const PATTERN = "～間";
const TOPICS = [["vocabulary", "料理の言葉（テスト）"], ["reading", "ごみの分け方（テスト）"], ["listening", "駅のアナウンス（テスト）"], ["conversation", "病院の受付で（テスト）"]];

for (const [size, viewport] of [["1440", { width: 1440, height: 900 }], ["390", { width: 390, height: 844 }]]) {
  const page = await (await browser.newContext({ viewport, locale: "id-ID", deviceScaleFactor: 2 })).newPage();
  page.setDefaultTimeout(30000);
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  await page.goto(`${B}/login`);
  await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
  await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
  await page.click("[data-testid=auth-submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  const at = (id) => page.locator(`[data-testid=${id}]`);
  const api = async (p) => (await page.request.get(`${B}/api/v1${p}`)).json();
  const del = (p) => page.request.delete(`${B}/api/v1${p}`);
  const shot = async (name, id) => {
    if (!SHOTS) return;
    await at(id).first().evaluate((e) => { e.style.scrollMarginTop = "90px"; e.scrollIntoView({ block: "start" }); });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${name}-${size}.png` });
  };
  const clean = async (key) => {
    for (const v of await api(`/admin/explainer-videos?key=${encodeURIComponent(key)}`)) await del(`/admin/explainer-videos/${v.id}`);
    for (const e of await api(`/admin/explainers?key=${encodeURIComponent(key)}`)) await del(`/admin/explainers/${e.id}`);
  };
  const cleanup = async () => {
    for (const g of await api("/grammar")) if (g.pattern === PATTERN) { await clean(`grammar:${g.id}`); await del(`/admin/explainers/patterns/${g.id}`); }
    for (const [kind, title] of TOPICS)
      for (const x of (await api(`/admin/explainers/materials?kind=${kind}&program=jlpt&level=3`)).items)
        if (x.label === title) { await clean(x.key); await del(`/admin/explainers/topics/${x.key.slice(6)}`); }
  };
  await cleanup();

  // Pola yang hanya ada namanya di daftar: kartu video dulu, persis seperti laporan user
  await page.goto(`${B}/course/add-material?section=explainer`);
  await at("exv-way-board").waitFor();
  await at("desk-level-4").click();
  await page.waitForFunction((p) => [...document.querySelector("[data-testid=exv-grammar]").options].some((o) => o.text === p), PATTERN);
  await at("exv-grammar").selectOption({ label: PATTERN });
  await page.locator("[data-testid^=exm-write]:visible").click();
  await at("exm-unsourced").waitFor();
  ok(await at("exv-script").isVisible(), `${size}: ${PATTERN} di meja video langsung mendapat naskah`);
  await shot("1-naskah-video", "exm-unsourced");
  await at("exv-back").click();
  await at("exv-way-board").click();
  await page.waitForFunction(() => document.querySelector("[data-testid=exs-source]")?.textContent.includes("ditulis AI"));
  ok(true, `${size}: cara Papan bersuara ikut terisi dan ditandai belum ada sumbernya`);
  await shot("2-materi-terisi", "exs-source");
  await page.locator("[data-testid^=exs-generate]:visible").click();
  await page.locator("[data-testid=exs-review] [data-testid=exs-approve]:not([disabled])").waitFor({ timeout: 60000 });
  ok((await at("exs-review").innerText()).includes("ditulis AI"), `${size}: ${PATTERN} di Papan bersuara juga jadi, dengan peringatan`);
  await shot("3-naskah-papan", "exs-review");

  // Jenis lain: cukup judulnya
  for (const [kind, title] of TOPICS) {
    await page.goto(`${B}/course/add-material?section=explainer`);
    await at(`desk-kind-${kind}`).click();
    await at("desk-level-3").click();
    await at("exv-way-board").click();
    await at("exs-topic-title").fill(title);
    await page.locator("[data-testid^=exs-generate]:visible").click();
    await page.locator("[data-testid=exs-review] [data-testid=exs-approve]:not([disabled])").waitFor({ timeout: 60000 });
    const key = await at("exs-material").inputValue();
    ok(key.startsWith("topic:") && !(await api(`/study/explainers/lessons?program=jlpt&kind=${kind}`)).some((x) => x.key === key), `${size}: ${kind} cukup dari judul, belum terlihat siswa`);
  }
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${size}: tanpa geser samping`);
  await cleanup();
}
ok(!errors.length, `tanpa galat halaman ${errors.join(" | ")}`);
await browser.close();
