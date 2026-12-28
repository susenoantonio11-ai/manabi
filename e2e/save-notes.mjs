// E2E tombol Simpan di tab Catatan dan Buku catatan di My Learning (docs/184), di komputer dan ponsel. Butuh backend STUDENT_PORTAL_GATE=false.
// ONLY=1440, 390, atau 360 menjalankan satu lebar saja. OUT=folder menyimpan gambarnya.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT || "";
if (OUT) mkdirSync(OUT, { recursive: true });
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch();

const run = async (width, height) => {
  const phone = width < 821;
  const c = await browser.newContext({ viewport: { width, height }, locale: "id-ID", timezoneId: "Asia/Jakarta", reducedMotion: "reduce", hasTouch: phone, extraHTTPHeaders: { origin: B }, deviceScaleFactor: OUT ? 2 : 1 });
  c.setDefaultTimeout(30000);
  await c.addInitScript(() => {
    localStorage.setItem("manabi.locale", "id");
    // Tombol pengembang Next menutupi tombol di bawah layar ponsel
    addEventListener("DOMContentLoaded", () => document.head.insertAdjacentHTML("beforeend", "<style>nextjs-portal{display:none}</style>"));
  });
  const errors = [];
  const email = `catatan-${width}-${Date.now()}@example.com`;
  ok((await c.request.post(`${B}/api/v1/auth/register`, { data: { email, password: "DemoPass123!", display_name: "Budi" } })).ok(), `akun baru (${width}px)`);
  const p = await c.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  const at = (id) => p.getByTestId(id).filter({ visible: true });
  const tidy = async (what) => ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${width}px: ${what} tanpa geser samping`);
  const shot = async (n) => OUT && p.screenshot({ path: `${OUT}/${n}-${width}.png` });
  const save = at("note-save");
  const put = () => p.waitForResponse((r) => r.url().endsWith("/study/notes") && r.request().method() === "PUT");
  const text = async (s) => { await at("virtual-notes").click(); await Promise.all([put(), p.keyboard.type(s)]); };

  const sheet = async (what) => {
    const area = await at("note-drawing").boundingBox();
    const paper = await p.locator(".avc-paper").filter({ visible: true }).boundingBox();
    const under = await p.locator(".ctb-page:has(.avc-free)").evaluate((e) => e.getBoundingClientRect().bottom - e.querySelector(".avc-paper").getBoundingClientRect().bottom);
    ok(Math.abs(area.width - paper.width) < 3 && Math.abs(area.height - paper.height) < 3 && under >= 12 && under <= 24, `${width}px ${what}: kertas coret sampai bawah halaman, sisa ${Math.round(under)}px (${Math.round(area.width)} x ${Math.round(area.height)})`);
    const ratio = await at("note-drawing").evaluate((c) => c.width / c.height - c.clientWidth / c.clientHeight);
    ok(Math.abs(ratio) < 0.01, `${width}px ${what}: coretan tidak melar`);
  };

  await p.goto(`${B}/my-learning#catatan`);
  await at("notebook-empty").waitFor();
  ok(true, `${width}px: belum ada catatan ditulis jujur`);

  await p.goto(`${B}/grammar/learn?level=5`);
  await at("virtual-tab-notes").click();
  await at("note-drawing").waitFor();
  ok((await at("note-written").count()) === 0, `${width}px: awalnya hanya kertas coret`);
  await sheet("kertas saja");
  await shot("kertas");
  await at("note-show").click();
  await at("virtual-notes").waitFor();
  await p.waitForFunction(() => !document.querySelector("[data-testid=virtual-notes]")?.disabled);
  ok((await save.isDisabled()) && (await save.innerText()).trim() === "Simpan", `${width}px: catatan kosong belum bisa disimpan`);
  await text("satu dua");
  await p.waitForTimeout(300);
  ok((await save.isEnabled()) && (await at("note-save-box").innerText()).includes("belum masuk ke My Learning"), `${width}px: tulisan baru menyalakan Simpan`);
  ok((await (await c.request.get(`${B}/api/v1/study/notebook`)).json()).length === 0, `${width}px: draf belum masuk ke My Learning`);
  await tidy("tab Catatan"); await shot("simpan");
  await sheet("dua halaman");
  const box = await save.boundingBox();
  if (phone) {
    const face = await p.locator(".scr-bubble").boundingBox();
    ok(box.y + box.height <= height && box.y > height - 90 && box.x + box.width <= face.x, `${width}px: Simpan di bawah layar, tidak tertutup foto Sensei`);
  } else {
    const foot = await p.locator(".scr-foot").boundingBox();
    ok(foot.y + foot.height <= height + 1 && (await p.evaluate(() => document.documentElement.scrollHeight - innerHeight)) <= 0, `${width}px: satu layar, garis hijau bawah terlihat`);
  }
  await Promise.all([put(), save.click()]);
  await p.waitForFunction(() => document.querySelector("[data-testid=note-save]")?.textContent.includes("Tersimpan"));
  ok(await save.isDisabled(), `${width}px: tombol menjadi Tersimpan`);
  await shot("tersimpan");
  await p.reload();
  await at("virtual-notes").waitFor();
  await p.waitForFunction(() => document.querySelector("[data-testid=note-save]")?.textContent.includes("Tersimpan"));
  ok(true, `${width}px: tetap Tersimpan setelah halaman dimuat ulang`);
  await p.keyboard.press("Tab");
  await text(" tiga");
  await p.waitForTimeout(300);
  ok((await save.innerText()).trim() === "Simpan" && (await save.isEnabled()), `${width}px: tulisan baru mengembalikan Simpan`);

  await at("note-my-learning").click();
  await p.waitForURL(/my-learning#catatan/);
  await at("notebook-page").waitFor();
  const page = await at("notebook-page").innerText();
  ok(page.includes("satu dua") && !page.includes("tiga"), `${width}px: My Learning memuat isi yang terakhir disimpan`);
  await p.waitForTimeout(800);
  ok(await p.evaluate(() => { const y = document.querySelector("#catatan").getBoundingClientRect().top; return y > 0 && y < innerHeight * 0.5; }), `${width}px: tautannya sampai di Buku catatan`);
  await tidy("Buku catatan"); await shot("buku");
  await at("notebook-find").fill("tidak ada kata ini");
  ok((await at("notebook-row").count()) === 0, `${width}px: pencarian tanpa hasil`);
  await at("notebook-find").fill("SATU");
  ok((await at("notebook-row").count()) === 1, `${width}px: pencarian membaca isi catatan`);
  ok(/tab=notes/.test(await at("notebook-edit").getAttribute("href")), `${width}px: Ubah catatan menuju tab Catatan`);
  await at("notebook-edit").click();
  await at("virtual-notes").waitFor();
  await p.waitForFunction(() => document.querySelector("[data-testid=virtual-notes]")?.value.includes("tiga"));
  ok(true, `${width}px: draf yang belum disimpan tidak hilang`);
  ok(!errors.length, `${width}px: tanpa galat halaman ${errors.slice(0, 2)}`);
  await c.close();
};
for (const [w, h] of [[1440, 900], [390, 844], [360, 740]]) if (!process.env.ONLY || +process.env.ONLY === w) await run(w, h);
await browser.close();
console.log("SEMUA LULUS");
