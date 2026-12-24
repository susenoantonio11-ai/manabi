// Merekam video demo Smart Exam Room untuk hero /course/jlpt (docs/105) dari aplikasi yang berjalan, tanpa suara, dengan
// teks penjelasan. Jalankan pada server lokal (backend STUDENT_PORTAL_GATE=false, AI_PROVIDER=mock) dengan akun demo
// berperan admin, butuh ffmpeg. Soal contoh buatan MANABI dibuat sekali di folder "Demo N5".
//   node e2e/record-exam-demo.mjs   -> frontend/public/course/jlpt/demo.mp4
// Video sungguhan dari user cukup menimpa berkas itu.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = fileURLToPath(new URL("../frontend/public/course/jlpt/", import.meta.url));
mkdirSync(OUT, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "exam-demo-"));
// Rasio sama dengan pemandangan di hero (1920 x 819) supaya video mengisi area itu tanpa bidang kosong
const size = { width: 1536, height: 655 };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1.25, locale: "id-ID" });
await ctx.addInitScript(() => {
  localStorage.setItem("manabi.locale", "id");
  // Ukuran rekaman tetap: tanpa layar penuh, tanpa tombol alat Next, tanpa teks AI tiruan (AI_PROVIDER=mock)
  Element.prototype.requestFullscreen = () => Promise.resolve();
  document.addEventListener("DOMContentLoaded", () => {
    const css = document.createElement("style");
    css.textContent = "nextjs-portal{display:none}[data-testid=ai-analysis]{display:none!important}";
    document.head.append(css);
  });
});
const page = await ctx.newPage();
const id = (x) => page.getByTestId(x);
const api = async (m, p, data) => {
  const r = await page.request[m](`${B}/api/v1${p}`, data && { data });
  if (!r.ok()) throw new Error(`${m} ${p}: ${r.status()} ${await r.text()}`);
  return r.json();
};
await api("post", "/auth/login", { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" });

const QUESTIONS = [
  ["kanji", "毎朝、<u>水</u>を飲みます。「水」の読み方はどれですか。", ["みず", "ひ", "き", "つち"]],
  ["kanji", "<u>山</u>の上に雪があります。「山」の読み方はどれですか。", ["やま", "かわ", "うみ", "もり"]],
  ["kanji", "あした、友だちに<u>会います</u>。読み方はどれですか。", ["あいます", "かいます", "いいます", "すいます"]],
  ["vocabulary", "駅まで（　　）で十分ぐらいです。", ["バス", "はし", "いす", "かさ"]],
  ["vocabulary", "寒いですから、（　　）を着てください。", ["コート", "めがね", "くつ", "ぼうし"]],
  ["vocabulary", "昨日は（　　）早く寝ました。", ["とても", "あまり", "ぜんぜん", "だれも"]],
  ["grammar", "図書館（　　）本を読みます。", ["で", "へ", "が", "と"]],
  ["grammar", "ここで写真を（　　）もいいですか。", ["とって", "とる", "とります", "とった"]],
  ["grammar", "日本へ（　　）ことがあります。", ["行った", "行く", "行きます", "行って"]],
  ["grammar", "母は私（　　）ケーキを作ってくれました。", ["に", "を", "で", "は"]],
  ["reading", "田中さんは毎日七時に起きて、公園を歩いてから会社へ行きます。田中さんは会社へ行く前に何をしますか。", ["公園を歩きます", "本を読みます", "買い物をします", "電車で寝ます"]],
  ["reading", "あしたは雨です。だから、サッカーは体育館でします。サッカーはどこでしますか。", ["体育館", "公園", "学校の外", "川の近く"]],
];
const folders = await api("get", "/media/folders");
const list = Array.isArray(folders) ? folders : (folders.items ?? folders.folders ?? []);
if (!list.some((f) => f.name === "Demo N5")) {
  const folder = await api("post", "/media/folders", { name: "Demo N5", jlpt_level: 5 });
  for (const [category, stem_ja, options] of QUESTIONS)
    await api("post", "/questions", { category, stem_ja: stem_ja.replace(/<\/?u>/g, ""), options: options.map((text_ja) => ({ text_ja })), correct_position: 1, difficulty: 2, folder_id: folder.id });
}
await page.goto(`${B}/exam`);
await id("exam-type-jlpt").waitFor();
await page.waitForTimeout(1200);

// Rekaman: bingkai JPEG dari Chromium beserta waktunya
const frames = [];
const cdp = await ctx.newCDPSession(page);
cdp.on("Page.screencastFrame", ({ data, sessionId, metadata }) => {
  frames.push([metadata.timestamp, data]);
  void cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 819 });

const say = async (text, ms = 3000) => {
  await page.evaluate((s) => {
    let el = document.getElementById("demo-cap");
    if (!el) {
      el = document.createElement("div");
      el.id = "demo-cap";
      el.style.cssText = "position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:9999;max-width:1000px;padding:12px 28px;border-radius:999px;background:rgba(60,14,24,.93);color:#fff;font:700 22px/1.35 sans-serif;text-align:center;pointer-events:none";
      document.body.append(el);
    }
    el.textContent = s;
  }, text);
  await page.waitForTimeout(ms);
};
const show = async (loc, block = "center") => {
  await loc.first().evaluate((n, b) => n.scrollIntoView({ block: b, behavior: "smooth" }), block);
  await page.waitForTimeout(700);
};
const press = async (loc) => {
  await loc.evaluate((n) => { n.style.outline = "4px solid #d71920"; n.style.outlineOffset = "3px"; });
  await page.waitForTimeout(650);
  await loc.evaluate((n) => { n.style.outline = ""; n.style.outlineOffset = ""; });
  await loc.click();
};

await say("Selamat datang di Smart Exam Room.");
await show(id("exam-type-jlpt"));
await say("Pilih simulasi ujian JLPT.", 1800);
await press(id("exam-type-jlpt"));
await page.waitForURL(/\/exam\/jlpt$/);
await id("setup-level-5").waitFor();
await say("Pilih level N5 sampai N1.", 2000);
await press(id("setup-level-5"));
await page.waitForTimeout(600);
await show(id("sim-structure"));
await say("Bagian dan waktunya mengikuti format JLPT.");
await show(id("setup-start"));
await say("Periksa ringkasannya, lalu mulai.", 1800);
await press(id("setup-start"));
await page.waitForURL(/\/mock-exam\/session\//);
await id("section-timer").waitFor();
await page.waitForTimeout(900);
await show(id("sim-question"), "center");
await say("Kerjakan soal dengan waktu yang terus berjalan.", 2400);
const sections = page.locator(".sim-tabs button");
const answer = async (n, wait) => {
  for (let i = 0; i < n; i++) {
    const right = await page.evaluate((qs) => {
      const text = document.querySelector("[data-testid=sim-question]").innerText;
      const q = qs.find(([s]) => text.includes(s));
      return q ? q[1] : null;
    }, QUESTIONS.map(([, s, o], n) => [s.replace(/<\/?u>/g, ""), o[n === 8 || n === 11 ? 1 : 0]])); // dua jawaban salah supaya hasilnya terlihat nyata
    const labels = id("sim-question").locator("label");
    const pick = right ? labels.filter({ hasText: right }) : labels;
    await pick.first().click();
    await page.waitForTimeout(wait);
    if (i < n - 1) await id("sim-next").click();
    await page.waitForTimeout(wait / 2);
  }
};
const total = await sections.count();
for (let s = 0; s < total; s++) {
  const n = await id("question-nav").locator("button").count();
  if (s === 0) { await answer(2, 900); await say("Setiap jawaban tersimpan otomatis.", 1600); await id("sim-next").click(); await answer(n - 2, 450); }
  else await answer(n, 450);
  if (s < total - 1) {
    await sections.nth(s + 1).click();
    if (s === 0) await say("Lanjut ke bagian berikutnya.", 1200);
    await page.getByRole("dialog").getByRole("button", { name: /Lanjut ke bagian/ }).click();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await page.waitForTimeout(500);
  }
}
await id("sim-next").click();
await page.getByRole("dialog").getByRole("button", { name: /Selesaikan ujian/ }).click();
await id("verdict").waitFor();
await show(id("verdict"));
await say("Nilai langsung keluar begitu ujian selesai.");
await show(page.locator(".sim-pair"), "center");
await say("Lihat bagian yang kuat dan yang perlu dilatih.");
await show(id("sim-question"), "center").catch(() => {});
await say("Baca pembahasannya, lalu coba lagi. Selamat berlatih!", 3400);
await cdp.send("Page.stopScreencast");
const end = Date.now() / 1000;
await browser.close();

const lines = frames.flatMap(([t, data], i) => {
  const f = join(tmp, `${String(i).padStart(5, "0")}.jpg`);
  writeFileSync(f, Buffer.from(data, "base64"));
  return [`file '${f}'`, `duration ${Math.max(0.001, (frames[i + 1]?.[0] ?? end) - t).toFixed(3)}`];
});
writeFileSync(join(tmp, "list.txt"), lines.join("\n"));
const ff = (...a) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...a], { stdio: "inherit" });
ff("-f", "concat", "-safe", "0", "-i", join(tmp, "list.txt"), "-vf", "fps=25,scale=1920:818:force_original_aspect_ratio=increase,crop=1920:818", "-an", "-c:v", "libx264", "-crf", "24", "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart", join(OUT, "demo.mp4"));
console.log("bingkai:", frames.length, "durasi (detik):", execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", join(OUT, "demo.mp4")]).toString().trim());
