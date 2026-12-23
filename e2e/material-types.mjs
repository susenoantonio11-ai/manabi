// E2E docs/81: tujuh jenis materi dengan kode tetap di kedua kartu Add Material, tulis materi baru, setujui, lalu tampil di kelas siswa.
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
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
await page.goto(`${B}/login`);
await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
await page.click("[data-testid=auth-submit]");
await page.waitForURL((u) => !u.pathname.startsWith("/login"));
const api = async (p) => (await page.request.get(`${B}/api/v1${p}`)).json();
const at = (id) => page.locator(`[data-testid=${id}]`);
const TITLE = "駅前の図書館（テスト）";
const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const shot = async (name, id) => {
  if (!SHOTS) return;
  if (id) await at(id).first().evaluate((e) => { e.style.scrollMarginTop = "90px"; e.scrollIntoView({ block: "start" }); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
const cleanup = async () => {
  for (const x of (await api("/admin/explainers/materials?kind=reading&program=jlpt&level=4")).items)
    if (x.label === TITLE) {
      for (const e of await api(`/admin/explainers?key=${x.key}`)) await page.request.delete(`${B}/api/v1/admin/explainers/${e.id}`);
      await page.request.delete(`${B}/api/v1/admin/explainers/topics/${x.key.slice(6)}`);
    }
};
await cleanup();

await page.goto(`${B}/course/add-material?section=explainer`);
await at("exs-kind").waitFor();
await at("exs-program").selectOption("jlpt");
for (const id of ["exs", "exv"]) {
  const names = await at(`${id}-kind`).locator("option").allInnerTexts();
  for (const c of ["BP", "KJ", "KK", "DK", "CK", "KW"]) ok(names.some((n) => n.startsWith(`${c} · `)), `${id}: jenis materi ${c} (${names.find((n) => n.startsWith(c))})`);
}
for (const [k, v] of [["listening", "integrated"], ["conversation", "hospital"]]) {
  await at("exs-kind").selectOption(k);
  await at("exs-category").selectOption(v);
  ok((await at("exv-category").inputValue()) === v, `${k}: jenis berlaku di kedua kartu`);
}
await at("exs-kind").selectOption("vocabulary");
await at("exs-level").selectOption("5");
await page.waitForFunction(() => document.querySelector("[data-testid=exs-material]").options.length > 100);
await at("exs-material-search").fill("学生");
await page.waitForFunction(() => { const o = [...document.querySelector("[data-testid=exs-material]").options]; return o.length < 20 && o.some((x) => x.text.startsWith("学生")); });
ok(true, "kosakata bisa dicari");

await at("exs-kind").selectOption("reading");
await at("exs-level").selectOption("4");
await at("exs-category").selectOption("short");
await at("exs-topic-title").fill(TITLE);
await at("exs-generate").click();
await at("exs-notice").filter({ hasText: "teks bahasa Jepang" }).waitFor();
ok(true, "tombol naskah tidak diam: alasan tertulis saat teks masih kosong");
await at("exs-topic-complete").click();
await page.waitForFunction(() => document.querySelector("[data-testid=exs-topic-text_ja]").value.length > 5);
await shot("reading-tulis-materi-1440", "explainer-studio");
await at("exs-topic-save").click();
await page.waitForFunction(() => document.querySelector("[data-testid=exv-material]").value.startsWith("topic:"));
const key = await at("exs-material").inputValue();
ok(true, "bacaan baru tersimpan dan terpilih di kedua kartu");
await page.waitForFunction(() => document.querySelector("[data-testid=exs-source] [data-testid=material-code]")?.textContent === "DK");
ok(true, "kartu sumber memakai kode DK");
await shot("reading-terpilih-1440", "explainer-studio");
ok(!(await api("/study/explainers/lessons?program=jlpt&kind=reading")).some((x) => x.key === key), "belum disetujui tidak terlihat siswa");
await at("exs-generate").click();
await page.locator("[data-testid=exs-review] [data-testid=exs-approve]:not([disabled])").waitFor({ timeout: 40000 });
await page.waitForFunction((t) => [...document.querySelectorAll("[data-testid=exs-items] > *")].some((e) => e.textContent.includes(t) && e.textContent.includes("DK")), TITLE);
ok(true, "daftar naskah memakai kode DK");
await at("exs-approve").click();
await page.locator("[data-testid=exs-review] [data-status=approved]").waitFor();

await page.goto(`${B}/practice/reading`);
await at("sensei-lessons").waitFor();
await shot("dokkai-1440", "sensei-lessons");
await page.locator("[data-testid=sensei-lessons] a", { hasText: TITLE }).click();
await page.waitForURL(/\/course\/lesson/);
await at("sensei-lesson").waitFor();
for (const t of ["Slide", "Materi", "Latihan"]) await page.locator("[role=tab]", { hasText: new RegExp(`^${t}$`) }).first().click();
await page.goto(`${B}/course/lesson?program=jlpt&type=reading&lesson=${key}&view=class`);
await at("sensei-lesson").waitFor();
await shot("kelas-materi-1440");
ok((await at("class-tool-chat").count()) === 1 && (await at("class-progress").count()) === 1, "alat kelas dan progres lengkap");
await at("mark-done").click();
await page.setViewportSize({ width: 390, height: 844 });
ok(await fits(), "kelas di ponsel: tidak ada geser samping");
await shot("kelas-materi-390");
await page.setViewportSize({ width: 1440, height: 900 });
await at("virtual-class-enter").first().click();
await at("virtual-tab-explain").click();
await at("explainer-player").waitFor();
ok(true, "pembahasan tampil di Smart Classroom");
await page.goto(`${B}/course/lesson?program=jlpt&type=reading&view=dashboard`);
await page.waitForFunction((t) => document.body.innerText.includes(t), TITLE);
await shot("dashboard-1440");

const href = await (async () => { await page.goto(`${B}/course/lesson?program=jlpt&type=reading&lesson=${key}&view=class`); await at("sensei-lesson").waitFor(); return at("class-add-material").getAttribute("href"); })();
await page.goto(`${B}${href}&section=explainer`);
await page.waitForFunction((k) => document.querySelector("[data-testid=exs-material]")?.value === k, key);
ok((await at("exs-kind").inputValue()) === "reading", "Tambah Materi dari kelas membuka materi yang sama");
await page.setViewportSize({ width: 390, height: 844 });
ok(await fits(), "Add Material di ponsel: tidak ada geser samping");
await shot("reading-390", "explainer-studio");
await cleanup();
ok(!errors.length, `tanpa galat halaman ${errors.join(" | ")}`);
await browser.close();
