// E2E percakapan suara dengan マナビ先生 (docs/201): beranda untuk tamu dan ruang kelas untuk siswa, komputer dan ponsel 360 px.
// Pengenal suara browser dan berkas suaranya ditiru. Butuh backend AI_PROVIDER=mock STUDENT_PORTAL_GATE=false.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT || "";
if (OUT) mkdirSync(OUT, { recursive: true });
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const account = { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" };

/** WAV nada pendek, supaya pemutarnya benar-benar berbunyi. */
function wav(seconds) {
  const rate = 8000, n = rate * seconds, b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(9000 * Math.sin(i / 4)), 44 + i * 2);
  return b;
}

const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const errors = [];
async function open(width, height, { site = "id", consent = true, mic = true } = {}) {
  const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: OUT ? 2 : 1, extraHTTPHeaders: { origin: B } });
  await c.addInitScript(({ site, consent, mic }) => {
    localStorage.setItem("manabi.locale", site);
    if (consent && !sessionStorage.getItem("asked")) localStorage.setItem("manabi.vc.micConsent", "1");
    window.__device = 0;
    window.__mics = [];
    if (window.speechSynthesis) window.speechSynthesis.speak = () => void window.__device++;
    // Tes memanggil __say("...") untuk satu ucapan, atau __say("") untuk hening
    window.webkitSpeechRecognition = window.SpeechRecognition = !mic ? undefined : class {
      start() {
        window.__mics.push(this.lang);
        window.__on = true;
        const over = () => { window.__on = false; this.onend?.(); };
        this.over = over;
        window.__part = (text) => this.onresult({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: text } }] });
        window.__say = (text) => {
          if (text) this.onresult({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: text } }] });
          else this.onerror({ error: "no-speech" });
          over();
        };
      }
      stop() { setTimeout(this.over, 50); }
      abort() { window.__on = false; }
    };
  }, { site, consent, mic });
  const p = await c.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  return p;
}
const seen = (p, id) => p.getByTestId(id).filter({ visible: true });
const step = (p, s) => p.locator(`[data-testid=sensei-talk][data-step=${s}]`).filter({ visible: true }).waitFor({ timeout: 15000 });
const on = (p) => p.evaluate(() => window.__on === true);
const shot = (p, name) => OUT && p.screenshot({ path: `${OUT}/${name}.png` });
async function neat(p, n) {
  ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${n}: tanpa geser samping`);
  const v = p.viewportSize();
  for (const id of ["sensei-talk-main", "sensei-talk-end"]) {
    const b = await seen(p, id).boundingBox();
    ok(b.x >= 0 && b.x + b.width <= v.width && b.y + b.height <= v.height && b.height >= 44, `${n}: ${id} utuh di layar`);
  }
}

/** Satu percakapan penuh. chat = tombol pembuka sudah terlihat. */
async function talk(p, n, voiceUrl, lang) {
  const spoken = [];
  let slow = 1.2;
  await p.route(voiceUrl, (r) => { spoken.push({ ...r.request().postDataJSON(), mic: null }); return r.fulfill({ body: wav(slow), contentType: "audio/wav" }); });
  await seen(p, "sensei-talk-start").first().click();
  await step(p, "listen");
  await p.evaluate(() => window.__part("Saya baru"));
  await p.getByText("Saya baru").filter({ visible: true }).waitFor();
  await neat(p, n);
  await shot(p, `${n}-dengar`);
  await p.evaluate(() => window.__say("Saya baru mulai belajar"));
  await step(p, "speak");
  ok(!(await on(p)), `${n}: mikrofon mati saat Sensei berbicara`);
  await shot(p, `${n}-bicara`);
  await step(p, "listen");
  ok(spoken.length > 0 && spoken.every((x) => x.lang === lang), `${n}: dibacakan suara server ${lang}, lalu mendengar lagi sendiri`);
  slow = 20;
  await p.evaluate(() => window.__say("Tolong jelaskan partikel wa"));
  await step(p, "speak");
  await seen(p, "sensei-talk-main").click();
  await step(p, "listen");
  ok(await on(p), `${n}: ucapan Sensei bisa dipotong`);
  slow = 1.2;
  await p.evaluate(() => window.__part("Terima kasih"));
  await seen(p, "sensei-talk-main").click();
  await step(p, "speak");
  await step(p, "listen");
  ok(true, `${n}: tombol Selesai bicara mengirim ucapannya`);
  await p.evaluate(() => window.__say(""));
  await p.waitForFunction(() => window.__on);
  await p.evaluate(() => window.__say(""));
  await step(p, "rest");
  ok(!(await on(p)) && (await p.getByText("Tidak ada suara yang terdengar").filter({ visible: true }).count()) === 1, `${n}: hening dua kali, mikrofon mati sendiri`);
  await shot(p, `${n}-hening`);
  await p.route(voiceUrl, (r) => r.fulfill({ status: 503, json: { error: { code: "tts_unavailable", message: "x" } } }));
  await seen(p, "sensei-talk-main").click();
  await step(p, "listen");
  await p.evaluate(() => window.__say("Masih ada suaranya?"));
  await step(p, "rest");
  ok((await p.getByText("Suara Sensei sedang tidak tersedia").filter({ visible: true }).count()) === 1 && (await seen(p, "sensei-talk-reply").count()) === 1, `${n}: mesin suara mati, jawabannya tetap tertulis`);
  ok((await p.evaluate(() => window.__device)) === 0, `${n}: suara perangkat tidak dipakai`);
  await seen(p, "sensei-talk-end").click();
  ok((await seen(p, "sensei-talk").count()) === 0 && !(await on(p)), `${n}: diakhiri, mikrofon mati`);
}

const home = (width, height) => async () => {
  const n = `beranda-${width}`;
  const p = await open(width, height, { consent: false });
  await p.goto(`${B}/`);
  await seen(p, "sensei-float-open").click();
  await p.locator('[data-testid="sensei-talk-start"]:enabled').waitFor();
  await shot(p, `${n}-chat`);
  await seen(p, "sensei-talk-start").click();
  await step(p, "consent");
  ok((await p.evaluate(() => window.__mics.length)) === 0, `${n}: mikrofon menunggu persetujuan`);
  await shot(p, `${n}-setuju`);
  await seen(p, "sensei-talk-agree").click();
  await step(p, "listen");
  await seen(p, "sensei-talk-end").click();
  let sent;
  p.on("request", (r) => r.url().endsWith("/site/sensei/messages") && (sent = r.postDataJSON()));
  await talk(p, n, "**/site/sensei/voice", "id");
  ok(sent.spoken === true && sent.lang === "id", `${n}: jawaban pendek untuk dibacakan`);
  ok((await seen(p, "sensei-float-reply").count()) === 4, `${n}: percakapannya tertulis di chat`);
  await seen(p, "sensei-talk-start").click();
  await step(p, "listen");
  await seen(p, "sensei-talk-lang").selectOption("ja");
  await step(p, "rest");
  await seen(p, "sensei-talk-main").click();
  await step(p, "listen");
  ok((await p.evaluate(() => window.__mics.at(-1))) === "ja-JP", `${n}: bahasa percakapan bisa diganti ke Jepang`);
  await p.keyboard.press("Escape");
  await seen(p, "sensei-float-open").waitFor();
  ok(!(await on(p)), `${n}: chat ditutup, mikrofon mati`);
};

const room = (width, height) => async () => {
  const n = `kelas-${width}`;
  const p = await open(width, height);
  ok((await p.request.post(`${B}/api/v1/auth/login`, { data: account })).ok(), `${n}: masuk`);
  await p.route("**/study/tts/status", (r) => r.fulfill({ json: { available: true, languages: ["ja", "id", "en", "ko", "vi", "es"] } }));
  await p.goto(`${B}/grammar/learn?view=class&tab=board`);
  await seen(p, "class-tool-chat").click();
  await p.locator('[data-testid="sensei-talk-start"]:enabled').waitFor();
  await shot(p, `${n}-chat`);
  await talk(p, n, "**/study/tts", "id");
  await shot(p, `${n}-tertulis`);
  await seen(p, "sensei-talk-start").click();
  await step(p, "listen");
  await seen(p, "sensei-small").click();
  ok(!(await on(p)), `${n}: chat dikecilkan, mikrofon mati`);
};

const troubles = async () => {
  const p = await open(390, 844, { mic: false });
  await p.goto(`${B}/`);
  await seen(p, "sensei-float-open").click();
  await p.locator('[data-testid="sensei-talk-start"]:enabled').click();
  await step(p, "rest");
  ok((await seen(p, "sensei-talk").getByRole("alert").count()) === 1, "browser tanpa pengenal suara: ditulis jujur");
  const q = await open(360, 740, { site: "en" });
  await q.route("**/site/sensei/messages", (r) => r.fulfill({ status: 429, json: { error: { code: "rate_limited", message: "x" } } }));
  await q.goto(`${B}/`);
  await seen(q, "sensei-float-open").click();
  await q.locator('[data-testid="sensei-talk-start"]:enabled').click();
  await step(q, "listen");
  await neat(q, "en-360");
  await q.evaluate(() => window.__say("Hello"));
  await step(q, "rest");
  ok((await seen(q, "sensei-talk").getByText("That was a bit fast").count()) === 1, "terlalu cepat bertanya: dijelaskan dan mikrofon mati");
};

try {
  await Promise.all([home(1440, 900)(), home(360, 740)()]);
  await Promise.all([room(1440, 900)(), room(360, 740)(), troubles()]);
  ok(!errors.length, `tanpa galat halaman ${errors}`);
} finally {
  await browser.close();
}
