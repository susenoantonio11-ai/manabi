// E2E video avatar di papan Pembahasan (docs/65): admin menulis naskah per bagian, mengunggah video, memeriksa ucapan dan
// papan sama, menyetujui, lalu siswa memutarnya di Smart Classroom. Butuh backend lokal (storage lokal) dan:
//   VIDEO=<mp4 avatar latar putih> HEARD=<json hasil dengar> PYTHON=<python backend, ffmpeg + opencv terpasang>
// REUSE=1 memakai video yang sudah diproses di putaran sebelumnya. SHOTS=<folder> menyimpan tangkapan layar.
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const API = process.env.API_URL || "http://localhost:8000";
const { VIDEO, HEARD, SHOTS, REUSE, PYTHON = "python" } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const errors = [];
async function session(email, password, viewport = { width: 1440, height: 900 }) {
  const ctx = await browser.newContext({ viewport, locale: "id-ID", deviceScaleFactor: 2, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${B}/login`);
  await page.fill("#identifier", email);
  await page.fill("#password", password);
  await page.click("[data-testid=auth-submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  return page;
}
const shot = async (page, name, sel) => {
  if (!SHOTS) return;
  if (sel) await page.locator(sel).evaluate((e) => { e.style.scrollMarginTop = "90px"; e.scrollIntoView({ block: "start" }); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

const admin = await session(process.env.E2E_EMAIL || "demo@example.com", process.env.E2E_PASSWORD || "DemoPass123!");
const g = (await (await admin.request.get(`${B}/api/v1/grammar`)).json()).find((x) => x.pattern.includes("にほかならない"));
const key = `grammar:${g.id}`;
if (!REUSE) for (const v of await (await admin.request.get(`${B}/api/v1/admin/explainer-videos?key=${key}`)).json()) await admin.request.delete(`${B}/api/v1/admin/explainer-videos/${v.id}`);

await admin.goto(`${B}/course/add-material?section=explainer&explain=${encodeURIComponent(key)}`);
await admin.waitForSelector("[data-testid=exs-source] b");
// Naskah yang sama dengan ucapan di video contoh
const PARTS = [
  ["intro", "今日の文法は、「～にほかならない」です。"],
  ["pattern", "接続は二つあります。一つ目は、「名詞＋にほかならない」。二つ目は、「普通形＋から・ため＋にほかならない」です。"],
  ["example", "一つ目の例文です。彼が成功したのは、努力の結果にほかならない。名詞「努力の結果」に続けることで、まさにそれが成功の本質だと強調しています。"],
  ["example", "二つ目の例文です。親が子どもを叱るのは、愛情があるからにほかならない。普通形「愛情がある」に「から」をつけ、本当の原因や理由を強調しています。"],
  ["points", "重要なポイントです。この文型は、物事の本質や本当の原因を強調するフォーマルな表現で、書き言葉でよく使われます。"],
  ["compare", "意味や程度を軽く見る「～にすぎない」と混同しないよう注意してください。"],
  ["summary", "まとめです。意味、まさにそれだ、他の何物でもない。接続、名詞＋にほかならない。普通形＋から・ため＋にほかならない。特徴、フォーマルで本質や原因を強調する。"],
];
let nth = 0;
const parts = [["opening", "皆さん、こんにちは。マナビ先生です。今日も一緒に日本語を勉強しましょう。"], ...PARTS, ["closing", "皆さん、今日の授業はここまでです。最後までよく頑張りましたね。また次の授業で会いましょう。今日もありがとうございました。お疲れ様でした。"]]
  .map(([kind, text]) => ({ kind, text, ref: kind === "example" ? ++nth : null }));
if (!REUSE) {
await admin.click("[data-testid=exv-way-upload]");
await admin.click("[data-testid=exv-write]");
await admin.waitForSelector("[data-testid=exv-script]");
ok(await admin.locator("[data-testid=exv-text-0]").evaluate((e) => e.readOnly && e.value.includes("マナビ先生")), "naskah dibuka dengan opening tetap");
const id = (await (await admin.request.post(`${B}/api/v1/admin/explainer-videos/draft`, { data: { key, lang: "ja" } })).json()).id;
ok((await admin.request.put(`${B}/api/v1/admin/explainer-videos/${id}/script`, { data: { parts } })).ok(), "naskah per bagian tersimpan");
await admin.click("[data-testid=exv-back]");
await admin.locator("[data-testid=exv-open]").first().click();
await admin.waitForFunction(() => document.querySelector("[data-testid=exv-text-1]")?.value.includes("今日の文法"));
await admin.fill("[data-testid=exv-text-1]", PARTS[0][1]);
await admin.click("[data-testid=exv-copy]");
await admin.waitForSelector("[data-testid=exv-notice].is-ok");
const copied = await admin.evaluate(() => navigator.clipboard.readText());
ok(copied.includes(PARTS[2][1]) && copied.split("\n\n").length === parts.length, "seluruh naskah tersalin untuk HeyGen");
await shot(admin, "1-naskah-1440", "[data-testid=exv-script]");

if (!VIDEO) { console.log("VIDEO tidak diisi, berhenti di naskah"); await browser.close(); process.exit(0); }
// Proxy Next membatasi unggahan besar. Di produksi browser mengunggah langsung ke object storage.
const cookies = (await admin.context().cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
const up = await admin.request.post(`${API}/api/v1/admin/explainer-videos/upload`, { headers: { cookie: cookies }, multipart: { key, lang: "ja", file: { name: "heygen.mp4", mimeType: "video/mp4", buffer: require("node:fs").readFileSync(VIDEO) } }, timeout: 120000 });
ok(up.ok() && (await up.json()).id === id, `video terunggah ke naskah yang sama (${up.status()})`);
console.log(execFileSync(PYTHON, ["-m", "scripts.process_explainer_video", id, ...(HEARD ? [HEARD] : [])], { cwd: new URL("../backend", import.meta.url).pathname }).toString().trim());

}
await admin.reload();
await admin.locator("[data-testid=exv-open]").first().click();
await admin.waitForSelector("[data-testid=exv-review][data-status]");
const scores = await admin.locator("[data-testid^=exv-match-]").evaluateAll((e) => e.map((x) => Number(x.dataset.score)));
ok(scores.length === parts.length && scores.every((n) => n >= 75), `ucapan dan papan cocok di ${scores.length} bagian (${scores.join(", ")}%)`);
await admin.waitForSelector(".exp-figure[data-shown=true]", { state: "attached", timeout: 30000 });
await shot(admin, "2-tinjau-1440", "[data-testid=exv-review]");
await shot(admin, "3-bagian-1440", "[data-testid=exv-editor]");
// Teks papan diubah: ditolak karena berbeda dari ucapan
if (REUSE) await admin.click("[data-testid=exv-reject]").then(() => admin.waitForSelector("[data-testid=exv-review][data-status=rejected]"), () => null);
const line = admin.locator("[data-testid=exv-editor] .exv-line textarea").nth(3);
const before = await line.inputValue();
await line.fill("とても楽しい一日でした。");
await admin.click("[data-testid=exv-save-publish]");
await admin.waitForSelector("[data-testid=exv-notice].is-error");
ok((await admin.locator("[data-testid=exv-notice]").innerText()).includes("cocok dengan ucapan"), "papan yang berbeda dari ucapan tidak bisa tayang");
await line.fill(before);
await admin.click("[data-testid=exv-approve]").catch(() => null);
await admin.waitForSelector("[data-testid=exv-review][data-status=approved]");
ok(true, "video disetujui admin");

// Siswa
const mail = `video-${Date.now()}@example.com`;
const anon = await (await browser.newContext()).newPage();
await anon.request.post(`${B}/api/v1/auth/register`, { data: { email: mail, password: "Password123", display_name: "Siswa" } });
const guest = await session(mail, "Password123");
const enroll = await guest.request.post(`${B}/api/v1/programs/enroll`, { data: { program: "jlpt", full_name: "Siswa Uji", target_level: "N1", password: "Password123" } });
const sid = JSON.stringify(await enroll.json()).match(/MNB-\d{2}-\d{5}/)[0];
for (const [name, viewport] of [["1440", { width: 1440, height: 900 }], ["1280", { width: 1280, height: 800 }], ["1024", { width: 1024, height: 768 }], ["768", { width: 768, height: 1024 }], ["390", { width: 390, height: 844 }]]) {
  const s = await session(sid, "Password123", viewport);
  await s.goto(`${B}/grammar/learn?level=${g.jlpt_level}&point=${g.id}`);
  await s.click("[data-testid=board-step-form]"); // tautan materi langsung ke ruang, papan pembahasan di langkah Bentuk (docs/121)
  // Smartboard = isi dan papan yang sama dengan Pembahasan, tanpa avatar (docs/66)
  await s.waitForSelector("[data-testid=smart-board-note]");
  const plain = (e) => { const c = e.cloneNode(true); c.querySelectorAll("rt").forEach((r) => r.remove()); return c.textContent; };
  const vid = (await (await s.request.get(`${B}/api/v1/study/explainers/videos?key=${key}`)).json())[0];
  const pages = 1 + vid.scenes.filter((x) => ["question", "arrange", "answer"].includes(x.kind)).length;
  ok(await s.locator("[data-testid^=smart-board-part-]").count() === (pages > 1 ? pages : 0), `${name}: Smartboard punya satu papan poin dan ${pages - 1} papan soal`);
  let said = "";
  for (let i = 1; i <= pages; i++) {
    if (pages > 1) await s.click(`[data-testid=smart-board-part-${i}]`);
    await s.waitForTimeout(150);
    said += (await s.locator("[data-testid=smart-board] .exb-sheet .exb-show").evaluateAll((es, f) => es.map(new Function("return " + f)()), plain.toString())).join("");
    ok(await s.locator("[data-testid=smart-board] .exb").evaluate((e) => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1), `${name}: bagian ${i} muat di papan`);
    await shot(s, `6-smartboard-${name}-${i}`, "[data-testid=virtual-chalkboard]");
  }
  const clean = (t) => t.replace(/[\s＋+]|プラス|例文|作り方|ポイント|まとめ/g, "");
  ok(vid.captions.every((c) => c.role === "form" || clean(said).includes(clean(c.text)) === !!c.role), `${name}: papan hanya memuat poin yang dipilih`);
  ok(await s.locator("[data-testid=virtual-chalkboard] :is(.exp-sensei, .exp-figure)").count() === 0, `${name}: Smartboard tanpa avatar`);
  await s.click("[data-testid=virtual-tab-explain]");
  await s.waitForSelector("[data-testid=explainer-video-player]");
  await s.waitForSelector(".exp-figure[data-shown=true]", { state: "attached", timeout: 30000 });
  await s.waitForTimeout(400);
  const fig = await s.evaluate(() => {
    const board = document.querySelector("[data-testid=explainer-board]");
    const b = board.getBoundingClientRect(), css = getComputedStyle(board);
    const inner = { top: b.top + parseFloat(css.borderTopWidth), bottom: b.bottom - parseFloat(css.borderBottomWidth), left: b.left + parseFloat(css.borderLeftWidth), right: b.right - parseFloat(css.borderRightWidth) };
    const a = document.querySelector(".exp-sensei").getBoundingClientRect();
    const v = document.querySelector("[data-testid=explainer-body]"), vb = v.getBoundingClientRect();
    const start = document.querySelector("[data-testid=explainer-start]").getBoundingClientRect();
    const lines = [...board.querySelectorAll(".exb-sheet .exb-show")].map((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); });
    const phone = innerWidth < 760, below = Math.max(...lines.map((l) => l.bottom)), beside = Math.max(...lines.map((l) => l.right));
    return {
      gap: +(inner.bottom - a.bottom).toFixed(1), video: +(inner.bottom - (vb.top + vb.height * Number(v.dataset.bottom))).toFixed(1), top: Math.round(a.top - inner.top), left: Math.round(a.left - inner.left), right: Math.round(inner.right - a.right),
      tall: +(a.height / (inner.bottom - inner.top)).toFixed(2), wide: +(a.width / (inner.right - inner.left)).toFixed(2), sleeves: !!document.querySelector("[data-testid=explainer-sleeves]"),
      clear: phone ? below <= a.top + 2 && start.right <= a.left + 40 : below <= start.top + 2 && beside <= a.left, photo: css.borderImageSource.includes("frame.webp"),
    };
  });
  ok(Math.abs(fig.gap) < 1.5 && Math.abs(fig.video) < 1.5 && fig.top > 0 && fig.right > 2 && fig.left > 8, `${name}: figur utuh dan berdiri di bingkai bawah (${JSON.stringify(fig)})`);
  ok(fig.sleeves, `${name}: bahu dan lengan lengkap`);
  ok(fig.photo, `${name}: papan memakai foto papan resmi`);
  ok(fig.clear, `${name}: tulisan tidak tertutup figur atau tombol putar`);
  await shot(s, `4-siswa-${name}-awal`, "[data-testid=explainer-video-player]");
  await s.click("[data-testid=explainer-start]");
  await s.waitForFunction(() => Number(document.querySelector("[data-testid=explainer-video-player]").dataset.time) > 1.5, null, { timeout: 20000 });
  ok(true, `${name}: video berjalan`);
  await s.click("[data-testid=explainer-play]");
  const video = await (await s.request.get(`${B}/api/v1/study/explainers/videos?key=${key}`)).json();
  for (const [i, sc] of video[0].scenes.entries()) {
    const end = video[0].scenes[i + 1]?.start ?? video[0].duration;
    const at = end - 0.6;
    await s.evaluate((t) => { document.querySelector("[data-testid=explainer-video]").currentTime = t; }, at);
    await s.locator("[data-testid=explainer-track]").evaluate((e, f) => { const r = e.getBoundingClientRect(); e.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: r.left + r.width * f, clientY: r.top + 5 })); }, at / video[0].duration);
    await s.waitForTimeout(900);
    const box = await s.locator("[data-testid=explainer-board]").evaluate((e) => ({
      kind: e.dataset.scene, over: e.scrollWidth > e.clientWidth + 1,
      now: (() => { const n = e.querySelector("[data-now=true]"); const c = n?.cloneNode(true); c?.querySelectorAll("rt").forEach((r) => r.remove()); return c?.textContent; })(),
    }));
    const cc = await s.locator("[data-testid=explainer-caption]").evaluate((e) => { const c = e.cloneNode(true); c.querySelectorAll("rt").forEach((r) => r.remove()); return c.textContent; });
    ok(box.kind === sc.kind && !box.over && box.now === cc, `${name}: papan ${sc.kind} sama dengan ucapan "${cc.slice(0, 18)}"`);
    await shot(s, `5-siswa-${name}-${i}-${sc.kind}`, "[data-testid=explainer-video-player]");
  }
  ok(await s.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: tidak ada geser samping`);
  await s.context().close();
}
ok(!errors.length, `tidak ada error halaman ${errors.join(" ")}`);
await browser.close();
