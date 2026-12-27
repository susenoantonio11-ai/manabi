// Merekam ulang Video Panduan Smart Classroom (docs/121) dari aplikasi yang berjalan, tanpa suara, dengan teks penjelasan.
// Jalankan pada server lokal berisi akun demo berperan learner (backend STUDENT_PORTAL_GATE=false), butuh ffmpeg:
//   node e2e/record-classroom-guide.mjs   -> frontend/public/classroom/guide.mp4 + guide-poster.webp
// Setelah itu perbarui SMART_CLASSROOM_GUIDE.seconds di frontend/src/lib/brand-assets.ts sesuai durasi yang dicetak.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = fileURLToPath(new URL("../frontend/public/classroom/", import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), "guide-"));
const size = { width: 1280, height: 800 };
const CLASS = `${B}/course/introduce-to-japanese/class`;

const browser = await chromium.launch();
const login = await browser.newContext({ viewport: size });
const p0 = await login.newPage();
await p0.goto(`${B}/login`);
await p0.evaluate(() => localStorage.setItem("manabi.locale", "id"));
await p0.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
await p0.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
await p0.click("button[type=submit]");
await p0.waitForURL((u) => u.pathname !== "/login");
const storageState = await login.storageState();
await login.close();

const ctx = await browser.newContext({ viewport: size, storageState, recordVideo: { dir: tmp, size } });
const page = await ctx.newPage();
const t0 = Date.now();
await page.goto(CLASS);
await page.waitForSelector("[data-testid=dash-strip]");
await page.waitForTimeout(800);
const start = (Date.now() - t0) / 1000;

const say = async (text, ms = 3600) => {
  await page.evaluate((s) => {
    let el = document.getElementById("guide-cap");
    if (!el) {
      el = document.createElement("div");
      el.id = "guide-cap";
      el.style.cssText = "position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:9999;max-width:900px;padding:14px 26px;border-radius:14px;background:rgba(17,17,17,.88);color:#fff;font:600 21px/1.4 sans-serif;text-align:center;pointer-events:none";
      document.body.append(el);
    }
    el.textContent = s;
  }, text);
  await page.waitForTimeout(ms);
};
const focus = async (sel, scroll = true) => {
  const el = page.locator(sel).first();
  if (scroll) await el.evaluate((n) => n.scrollIntoView({ block: "center", behavior: "smooth" }));
  await page.waitForTimeout(500);
  await el.evaluate((n) => { n.style.outline = "4px solid #d71920"; n.style.outlineOffset = "4px"; });
  return async () => el.evaluate((n) => { n.style.outline = ""; n.style.outlineOffset = ""; }).catch(() => {});
};
const step = async (sel, text, { click = false, ms } = {}) => {
  const off = await focus(sel);
  await say(text, ms);
  await off();
  if (click) { await page.click(sel); await page.waitForTimeout(900); }
};

await say("Ini halaman depan Smart Classroom. Pelajaran berikutnya sudah tertulis di papan.");
await step("[data-testid=dash-time]", "Pilih waktu belajarmu: 10, 25, atau 45 menit.");
await step("[data-testid=dash-notes]", "Setiap pelajaran yang selesai menjadi satu halaman di buku catatanmu.");
await step("[data-testid=virtual-class-enter]", "Tekan Masuk Smart Classroom untuk mulai belajar.", { click: true });
await page.waitForSelector("[data-testid=virtual-classroom]");
await page.locator("[data-testid=virtual-classroom]").evaluate((n) => window.scrollTo({ top: n.getBoundingClientRect().top + scrollY - 80, behavior: "smooth" }));
await page.waitForTimeout(700);
await step("[data-testid=class-roadmap]", "Kelas, level, dan pertemuan lain dipilih dari panel di kiri papan.");
await step("[data-testid=board-step-form]", "Pelajarannya lima langkah, dari tujuan sampai rangkuman.", { click: true });
await say("Papan interaktif menampilkan materi pertemuan yang sedang dibuka.", 3000);
await step("[data-testid=class-tool-dictionary]", "Ada kata yang belum tahu? Buka Kamus, cari artinya, dan dengarkan bunyinya.", { click: true });
await say("Kata yang ada di papan tinggal ditekan.", 2600);
await page.click("[data-testid=class-tool-dictionary]");
await step("[data-testid=class-tool-chat]", "Tekan foto Sensei untuk bertanya kepada マナビ先生.");
await step("[data-testid=virtual-tab-practice]", "Buka tab Latihan untuk menguji pemahamanmu.", { click: true });
await say("Kerjakan latihannya, lalu nilainya masuk ke Riwayat Belajar.", 2800);
await step("[data-testid=virtual-class-exit]", "Selesai? Tekan Keluar Smart Classroom untuk kembali.", { click: true });
await page.waitForSelector("[data-testid=class-dashboard]");
await say("Selamat belajar bersama MANABI!", 2600);
const end = (Date.now() - t0) / 1000;
const video = page.video();
await ctx.close();
const raw = await video.path();
await browser.close();

const ff = (...a) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...a], { stdio: "inherit" });
ff("-ss", String(start), "-to", String(end), "-i", raw, "-an", "-c:v", "libx264", "-crf", "26", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", join(OUT, "guide.mp4"));
ff("-ss", "0.05", "-i", join(OUT, "guide.mp4"), "-frames:v", "1", "-vf", "crop=iw:ih-110:0:0,scale=960:-2", "-c:v", "libwebp", "-quality", "82", join(OUT, "guide-poster.webp"));
console.log("durasi (detik):", execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", join(OUT, "guide.mp4")]).toString().trim());
