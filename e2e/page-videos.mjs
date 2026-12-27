// E2E Kelola Video (docs/106): akun official mengganti video demo JLPT dan video panduan kelas, siswa langsung melihatnya,
// versi lama bisa dipakai lagi, format yang tidak didukung ditolak dengan alasan, akun biasa tidak bisa masuk.
// VIDEOS = folder berisi jlpt.webm (1920x818), guide.webm (1280x720, 7 detik), hevc.mov, h264.mov. Butuh akun admin lokal.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const V = process.env.VIDEOS || "/tmp/v";
const SHOTS = process.env.SHOTS || "";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch();
const errors = [];
const open = async (login) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID", deviceScaleFactor: SHOTS ? 2 : 1 });
  await ctx.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  const r = await page.request.post(`${B}/api/v1/auth/${login.display_name ? "register" : "login"}`, { data: login });
  ok(r.ok(), `masuk sebagai ${login.email}`);
  return page;
};
const admin = await open({ email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" });
const student = await open({ email: `siswa-${Date.now()}@example.com`, password: "Password123", display_name: "Siswa" });
// Halaman kelas hanya terbuka untuk siswa dengan program aktif
ok((await student.request.post(`${B}/api/v1/programs/enroll`, { data: { program: "jlpt", full_name: "Siswa Uji", target_level: "N5", password: "Password123" } })).ok(), "siswa punya program aktif");
const at = (page, id) => page.locator(`[data-testid=${id}]:visible`);
for (const x of await (await admin.request.get(`${B}/api/v1/admin/site/videos`)).json()) {
  await admin.request.delete(`${B}/api/v1/admin/site/videos/slot/${x.slot}`);
  await admin.request.delete(`${B}/api/v1/admin/site/videos/${x.id}`);
}

await admin.goto(`${B}/`);
await at(admin, "lp-profile").click();
await at(admin, "lp-page-videos").waitFor();
if (SHOTS) await admin.screenshot({ path: `${SHOTS}/menu.png` });
await at(admin, "lp-page-videos").click();
await at(admin, "page-videos").waitFor();
const slot = (s) => admin.locator(`[data-testid=pv-slot-${s}]:visible`);
ok((await admin.locator("[data-testid^=pv-slot-]:visible").count()) === 16, "16 tempat video, semua dari menu profil official");

const file = (name) => admin.setInputFiles("[data-testid=pv-file]", `${V}/${name}`);
await slot("jlpt-demo").getByTestId("pv-replace").click();
await file("hevc.mov");
ok((await at(admin, "pv-error").innerText()).includes("H.264"), "video HEVC ditolak dengan alasan");
await admin.setInputFiles("[data-testid=pv-file]", { name: "catatan.txt", mimeType: "text/plain", buffer: Buffer.from("x") });
ok((await at(admin, "pv-error").innerText()).includes("bukan video"), "berkas bukan video ditolak");
await file("h264.mov");
await admin.waitForFunction(() => document.querySelector("[data-testid=pv-publish]:not(:disabled), [data-testid=pv-error]")?.textContent.match(/Tayangkan|rusak/));
ok(true, "MOV H.264 lolos pemeriksaan format"); // Chromium tanpa H.264 berhenti di "tidak bisa dibuka", bukan di format
const upload = async (name) => {
  await file(name);
  await admin.waitForFunction(() => { const b = document.querySelector("[data-testid=pv-publish]"); return b && !b.disabled; });
};
await upload("jlpt.webm");
await at(admin, "pv-publish").click();
await at(admin, "pv-done").waitFor();
ok((await slot("jlpt-demo").getByTestId("pv-state").innerText()).includes("jlpt.webm · 1920 x 818"), "video demo JLPT tayang");

// Siswa: video baru diputar di tempat sampulnya
await student.goto(`${B}/course/jlpt`);
const area = await at(student, "er-screen").boundingBox();
await at(student, "er-play").click();
await student.waitForFunction(() => { const v = document.querySelector("[data-testid=er-video]"); return v?.currentTime > 0.3 && v.videoWidth === 1920; });
const v = await at(student, "er-video").boundingBox();
ok(Math.abs(v.width - area.width) < 1, "siswa melihat video baru di tempat sampulnya");
await student.waitForFunction(() => { const e = document.querySelector("[data-testid=er-video]"); e.currentTime = 3; return e.currentTime >= 3; });

// Beranda: video pembuka di layar besar, lalu rekaman kelas yang berulang tanpa suara
for (const [s, name] of [["home-film", "jlpt.webm"], ["home-classroom", "guide.webm"]]) {
  await slot(s).getByTestId("pv-replace").click();
  await upload(name);
  await at(admin, "pv-publish").click();
  await at(admin, "pv-done").waitFor();
}
await student.goto(`${B}/`);
await at(student, "ht-film-play").click();
await student.waitForFunction(() => { const v = document.querySelector("[data-testid=ht-film]"); return v?.currentTime > 0.3 && v.videoWidth === 1920 && !v.muted; });
ok(true, "beranda: video pembuka baru diputar dengan suara");
await at(student, "ht-clip-home-classroom").scrollIntoViewIfNeeded();
await student.waitForFunction(() => { const v = document.querySelector("[data-testid=ht-clip-home-classroom]"); return v.currentTime > 0.3 && v.videoWidth === 1280 && v.muted && v.loop; });
ok(true, "beranda: rekaman kelas baru berputar sendiri tanpa suara");

// Video panduan semua kelas, lalu khusus satu kelas
await slot("class-guide").getByTestId("pv-replace").click();
await upload("guide.webm");
if (SHOTS) await admin.screenshot({ path: `${SHOTS}/unggah.png` });
await at(admin, "pv-publish").click();
await at(admin, "pv-done").waitFor();
const guide = async (path) => {
  await student.goto(`${B}${path}`);
  // Lima kelas tanpa halaman depan (docs/160): videonya di Pengaturan ruang
  if (path.startsWith("/course/")) await at(student, "dash-guide").click();
  else { await at(student, "virtual-settings").click(); await at(student, "room-guide").click(); }
  await student.waitForFunction(() => document.querySelector("[data-testid=dash-guide-dialog] video")?.duration > 0);
  return student.evaluate(() => { const v = document.querySelector("[data-testid=dash-guide-dialog] video"); return Math.round(v.duration); });
};
for (const path of ["/course/introduce-to-japanese/class", "/kanji/learn", "/grammar/learn", "/vocabulary/learn", "/practice/reading/class", "/practice/choukai/learning/class", "/course/jft/grammar"]) {
  const g = await guide(path);
  ok(g === 7, `video panduan baru di ${path} (${g} detik)`);
}
await student.waitForFunction(() => { const e = document.querySelector("[data-testid=dash-guide-dialog] video"); return e?.currentTime > 0.3 && !e.muted; });
ok(true, "video panduan berputar dengan suara");
await slot("guide-kanji-learn").getByTestId("pv-replace").click();
await upload("jlpt.webm");
await at(admin, "pv-publish").click();
await at(admin, "pv-done").waitFor();
ok((await guide("/kanji/learn")) === 5 && (await guide("/grammar/learn")) === 7, "video khusus Kanji Learning tidak mengubah kelas lain");

// Versi lama, bawaan, hapus
await slot("class-guide").getByTestId("pv-reset").click();
await slot("class-guide").getByTestId("pv-saved").waitFor();
ok((await guide("/grammar/learn")) > 20, "kembali ke video bawaan");
await slot("class-guide").locator("summary").click();
await slot("class-guide").getByTestId("pv-use").click();
await slot("class-guide").getByTestId("pv-reset").waitFor();
ok((await guide("/grammar/learn")) === 7, "video tersimpan ditayangkan lagi");
await slot("jlpt-demo").getByTestId("pv-reset").click();
await slot("jlpt-demo").locator("summary").click();
if (SHOTS) await admin.screenshot({ path: `${SHOTS}/kelola-1440.png`, fullPage: true });
for (const w of [1440, 1024, 390]) {
  await admin.setViewportSize({ width: w, height: 900 });
  await admin.waitForTimeout(250);
  ok((await admin.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `tanpa geser samping ${w}px`);
}
if (SHOTS) await admin.screenshot({ path: `${SHOTS}/kelola-390.png`, fullPage: true });
await slot("jlpt-demo").getByTestId("pv-delete").click();
await slot("jlpt-demo").getByTestId("pv-delete-sure").click();
await slot("jlpt-demo").getByTestId("pv-saved").waitFor({ state: "detached" });
ok(true, "video tersimpan bisa dihapus");

// Akun biasa
await student.goto(`${B}/resources/page-videos`);
await at(student, "access-denied").waitFor();
ok((await student.request.get(`${B}/api/v1/admin/site/videos`)).status() === 403, "akun biasa ditolak halaman dan server");
await student.goto(`${B}/`);
await at(student, "lp-profile").click();
ok(!(await student.locator("[data-testid=lp-page-videos]").count()), "menu Kelola Video tidak tampil untuk akun biasa");
ok(!errors.length, `tanpa error halaman ${errors.join()}`);
await browser.close();
