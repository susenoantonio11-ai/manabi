// E2E video pembahasan マナビ先生 (docs/60): admin membuat naskah di Add Material, menyetujui, lalu siswa memutarnya di
// Kelas Virtual (3 bahasa, 3 mode). Siswa tidak melihat fitur pembuatan dan API admin menolak dengan 403. Tab Pembahasan
// harus ada di SEMUA halaman kelas. Jalankan backend dengan AI_PROVIDER=mock. SHOTS=<folder> menyimpan tangkapan layar.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const EMAIL = process.env.E2E_EMAIL || "demo@example.com";
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
const SHOTS = process.env.SHOTS;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const errors = [];
async function session(email, password, viewport = { width: 1440, height: 900 }) {
  const page = await (await browser.newContext({ viewport, locale: "id-ID" })).newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${B}/login`);
  await page.fill("#identifier", email);
  await page.fill("#password", password);
  await page.click("[data-testid=auth-submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  return page;
}
const shot = (page, name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png` }) : null);

const admin = await session(EMAIL, PASSWORD);
const grammar = await (await admin.request.get(`${B}/api/v1/grammar`)).json();
const g = grammar.sort((a, b) => b.question_count - a.question_count)[0];
const classUrl = `/grammar/learn?level=${g.jlpt_level}&point=${g.id}`;

// Tombol Tambah Materi membawa materi yang sedang dibuka
await admin.goto(`${B}${classUrl}`);
await admin.waitForSelector("[data-testid=grammar-lesson]");
const href = await admin.locator("[data-testid=class-add-material]").getAttribute("href");
ok(href.includes(encodeURIComponent(`grammar:${g.id}`)), "Add Material menerima materi aktif");
await admin.goto(`${B}${href}`);
await admin.click("[data-testid=am-section-explainer]");
await admin.waitForSelector("[data-testid=exs-source] b");
for (const m of ["steps", "deep"]) await admin.check(`[data-testid=exs-mode-${m}]`);
await admin.click("[data-testid=exs-generate]");
await admin.waitForSelector("[data-testid=exs-approve]", { timeout: 30000 });
await admin.waitForFunction(() => document.querySelectorAll("[data-testid=exs-items] [data-status=review]").length >= 3);
ok(true, "tiga naskah selesai ditulis dan menunggu tinjauan");
await shot(admin, "studio-1440");
let list = await (await admin.request.get(`${B}/api/v1/study/explainers?key=grammar:${g.id}`)).json();
ok(!list.some((x) => x.status === "review"), "naskah belum disetujui tidak ikut dikirim ke siswa");
await admin.fill("[data-testid=exs-say-0]", "Halo semua. Hari ini kita belajar satu pola tata bahasa.");
ok(await admin.locator("[data-testid=exs-approve]").isDisabled(), "tidak bisa disetujui sebelum perubahan disimpan");
ok((await admin.locator("[data-testid=exs-opening]").innerText()).includes("ようこそ") && (await admin.locator("[data-testid=exs-closing] button").count()) === 0, "opening dan penutup tetap terlihat dan tidak bisa dihapus");
await admin.click("[data-testid=exs-save]");
await admin.waitForSelector("[data-testid=exs-audio]");
await admin.waitForSelector("[data-testid=exs-approve]:not([disabled])");
await admin.click("[data-testid=exs-approve]");
await admin.waitForSelector("[data-testid=exs-review] [data-status=approved]");
for (const x of await (await admin.request.get(`${B}/api/v1/admin/explainers?key=grammar:${g.id}`)).json())
  if (x.status === "review") ok((await admin.request.post(`${B}/api/v1/admin/explainers/${x.id}/approve`)).ok(), `mode ${x.mode} disetujui`);

// Siswa
const mail = `siswa-${Date.now()}@example.com`;
const anon = await (await browser.newContext()).newPage();
ok((await anon.request.post(`${B}/api/v1/auth/register`, { data: { email: mail, password: "Password123", display_name: "Siswa" } })).ok(), "akun siswa dibuat");
const s = await session(mail, "Password123");
ok((await s.request.get(`${B}/api/v1/admin/explainers`)).status() === 403, "API pembuatan menolak siswa (403)");
await s.goto(`${B}/course/add-material?section=explainer`);
await s.waitForTimeout(1500);
ok((await s.locator("[data-testid=explainer-studio]").count()) === 0, "halaman pembuatan tidak tampil untuk siswa");
await s.goto(`${B}${classUrl}`);
ok((await s.locator("[data-testid=class-add-material]").count()) === 0, "tombol Tambah Materi tidak ada di halaman siswa");
await s.click("[data-testid=virtual-class-enter]");
await s.click("[data-testid=virtual-tab-explain]");
await s.waitForSelector("[data-testid=explainer-player]");
ok((await s.locator("[data-testid=class-tool-chat]").isVisible()) && (await s.locator("[data-testid=class-progress]").count()) === 1, "4 alat kanan dan progres tetap ada");
for (const m of ["quick", "steps", "deep"]) {
  await s.click(`[data-testid=explainer-mode-${m}]`);
  ok((await s.getAttribute(`[data-testid=explainer-mode-${m}]`, "aria-selected")) === "true", `mode ${m} bisa dipilih siswa`);
}
await s.click("[data-testid=explainer-mode-quick]");
for (const l of ["id", "en", "ja"]) {
  await s.click(`[data-testid=explainer-lang-${l}]`);
  ok((await s.getAttribute("[data-testid=explainer-caption]", "lang")) === l, `bahasa ${l} bisa dipilih siswa`);
}
ok((await s.getAttribute("[data-testid=explainer-board]", "data-scene")) === "opening" && (await s.locator("[data-testid=explainer-caption]").innerText()).includes("ようこそ"), "video dibuka dengan opening tetap");
await s.click("[data-testid=explainer-start]");
await s.waitForSelector("[data-testid=explainer-player][data-playing=true]");
let mouth = 0;
for (let i = 0; i < 40; i++) {
  mouth = Math.max(mouth, await s.evaluate(() => Number(getComputedStyle(document.querySelector("[data-testid=virtual-teacher] .avc-avatar")).getPropertyValue("--mouth")) || 0));
  await s.waitForTimeout(150);
}
const tts = (await (await s.request.get(`${B}/api/v1/study/tts/status`)).json()).available;
ok(!tts || mouth > 0.2, tts ? `mulut mengikuti suara (puncak ${mouth.toFixed(2)})` : "server suara mati di lingkungan ini, teks tetap berjalan");
await s.waitForSelector("[data-testid=explainer-board][data-scene=pattern]", { timeout: 90000 });
ok(true, "adegan berpindah otomatis");
await s.click("[data-testid=explainer-play]");
await s.waitForSelector("[data-testid=explainer-player][data-playing=false]");
await s.click("[data-testid=explainer-lang-id]");
const total = Number((await s.locator(".exp-count").innerText()).split("/")[1].match(/\d+/)[0]);
for (let i = 3; i < total; i++) {
  await s.click("[data-testid=explainer-next]");
  await s.waitForTimeout(700);
  const box = await s.locator("[data-testid=explainer-board]").evaluate((e) => ({ kind: e.dataset.scene, over: e.scrollWidth > e.clientWidth + 1 }));
  ok(!box.over, `papan ${box.kind} tidak meluber`);
  await s.locator("[data-testid=virtual-classroom]").evaluate((e) => e.scrollIntoView());
  await shot(s, `room-1440-${i}-${box.kind}`);
}
await s.waitForSelector("[data-testid=explainer-board][data-scene=closing]");
ok((await s.locator("[data-testid=explainer-caption]").innerText()).includes("はここまでです"), "video ditutup dengan penutup tetap");
await s.waitForTimeout(700);
await s.locator("[data-testid=virtual-classroom]").evaluate((e) => e.scrollIntoView());
await shot(s, "room-1440-closing");

// Narasi yang disimpan admin langsung muncul di pemutar siswa yang sedang terbuka, tanpa memuat ulang
await s.locator(".exp-track button").nth(1).click();
const fresh = `Narasi baru ${Date.now()}. Hari ini kita belajar satu pola.`;
await admin.fill("[data-testid=exs-say-0]", fresh);
await admin.click("[data-testid=exs-save]");
const saved = Date.now();
await s.waitForFunction((x) => document.querySelector("[data-testid=explainer-caption]").textContent.includes(x), fresh, { timeout: 20000 });
ok(true, `perubahan narasi tampil di siswa ${((Date.now() - saved) / 1000).toFixed(1)} detik setelah disimpan`);
ok((await admin.getAttribute("[data-testid=exs-review] [data-status]", "data-status")) === "approved", "naskah tetap tayang setelah diedit admin");
await admin.waitForTimeout(1500);
await admin.locator("[data-testid=exs-editor]").evaluate((e) => e.scrollIntoView());
await shot(admin, "editor-1440");
if ((await (await s.request.get(`${B}/api/v1/study/tts/status`)).json()).available) {
  await admin.waitForSelector("[data-testid=exs-audio][data-state=ready]", { timeout: 90000 });
  ok(true, `suara baru siap ${((Date.now() - saved) / 1000).toFixed(1)} detik setelah disimpan`);
}

// Fitur sama di semua kelas
const pages = ["/course/introduce-to-japanese", "/course/jft/grammar", "/course/jft/vocabulary", "/course/jft/reading", "/course/jft/kanji", "/kanji/learn", "/kanji/practice?level=5", "/grammar/practice?level=5", "/practice/reading/class?level=5", "/practice/reading/library", "/practice/choukai/practice?level=5", "/practice/choukai/learning/class"];
for (const p of pages) {
  await s.goto(`${B}${p}`);
  await s.click("[data-testid=virtual-class-enter]", { timeout: 15000 });
  await s.click("[data-testid=virtual-tab-explain]");
  await s.waitForSelector("[data-testid=explainer-empty], [data-testid=explainer-player]");
  ok(true, `tab Pembahasan ada di ${p}`);
}

// Ponsel
const m = await session(mail, "Password123", { width: 390, height: 844 });
await m.goto(`${B}${classUrl}`);
await m.click("[data-testid=virtual-class-enter]");
await m.click("[data-testid=virtual-tab-explain]");
await m.waitForSelector("[data-testid=explainer-player]");
await m.locator("[data-testid=explainer-player]").evaluate((e) => e.scrollIntoView());
await m.waitForTimeout(500);
ok(await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "tidak ada geser horizontal di 390 px");
await shot(m, "room-390");
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
