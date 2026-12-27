// E2E suara jawaban マナビ先生 di chat Smart Classroom (docs/151): pertanyaan lewat mikrofon dijawab dengan suara SERVER
// dalam bahasa jawabannya, tidak pernah dengan suara perangkat. Pengenal suara browser ditiru, isi jawabannya diganti
// supaya bahasanya pasti. Butuh backend AI_PROVIDER=mock STUDENT_PORTAL_GATE=false dengan TTS_URL dan TTS_MULTI_URL menyala.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const account = { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" };

const CASES = [
  { site: "id", mic: "id-ID", voice: "id", reply: "Pola 〜たら artinya kalau atau setelah. Contohnya 駅に着いたら、電話してください。" },
  { site: "en", mic: "en-US", voice: "en", reply: "The pattern 〜たら means if or when. For example, 駅に着いたら、電話してください。" },
  { site: "ja", mic: "ja-JP", voice: "ja", reply: "「〜たら」は条件を表します。駅に着いたら、電話してください。" },
  // Siswa meminta jawaban dalam bahasa lain dari bahasa situsnya
  { site: "id", mic: "id-ID", voice: "en", reply: "You use this pattern when one thing happens after the other." },
  // Bahasa jawaban dipilih di chat: ada suaranya (Vietnam), atau hanya tertulis (Myanmar)
  { site: "id", pick: "vi", mic: "vi-VN", voice: "vi", reply: "Mẫu câu 〜たら có nghĩa là nếu hoặc sau khi." },
  { site: "id", pick: "my", mic: "my-MM", reply: "ဘူတာရောက်ရင် ဖုန်းဆက်ပါ။" },
];

const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
for (const [n, x] of [...CASES, { ...CASES[0], off: true }].entries()) {
  const c = await browser.newContext({ viewport: n === 1 || n === 5 ? { width: 360, height: 740 } : { width: 1440, height: 900 }, extraHTTPHeaders: { origin: B } });
  await c.addInitScript((site) => {
    localStorage.setItem("manabi.locale", site);
    localStorage.setItem("manabi.vc.micConsent", "1");
    window.__device = 0;
    window.__loud = 0;
    if (window.speechSynthesis) window.speechSynthesis.speak = () => void window.__device++;
    window.webkitSpeechRecognition = window.SpeechRecognition = class {
      start() {
        window.__mic = this.lang;
        setTimeout(() => {
          this.onresult({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "tes" } }] });
          this.onend();
        }, 200);
      }
      stop() {}
      abort() {}
    };
    const read = AnalyserNode.prototype.getFloatTimeDomainData;
    AnalyserNode.prototype.getFloatTimeDomainData = function (buf) {
      read.call(this, buf);
      window.__loud = Math.max(window.__loud, ...buf);
    };
  }, x.site);
  ok((await c.request.post(`${B}/api/v1/auth/login`, { data: account })).ok(), `${x.site}${x.off ? ", mesin suara mati" : ""}: masuk`);
  const p = await c.newPage();
  const asked = [];
  p.on("request", (r) => r.url().endsWith("/study/tts") && asked.push(r.postDataJSON()));
  if (x.off) await p.route("**/study/tts/status", (r) => r.fulfill({ json: { available: false, reason: "unreachable" } }));
  await p.route("**/ai/tutor/messages", async (r) => {
    const res = await r.fetch();
    const d = await res.json();
    d.messages.at(-1).content = x.reply;
    await r.fulfill({ response: res, json: d });
  });
  await p.goto(`${B}/grammar/learn?view=class&tab=board`);
  await p.getByTestId("class-tool-chat").filter({ visible: true }).click();
  let sent = null;
  p.on("request", (r) => r.url().endsWith("/ai/tutor/messages") && (sent = r.postDataJSON().lang));
  if (x.pick) await p.getByTestId("sensei-answer-lang").selectOption(x.pick);
  await p.locator("[data-testid=virtual-mic]:not([disabled])").click();
  await p.locator(".mss-messages .is-ai:not(.is-typing)").waitFor();
  ok((await p.evaluate(() => window.__mic)) === x.mic, `mikrofon mendengarkan ${x.mic}`);
  ok(sent === (x.pick ?? x.site), `Sensei diminta menjawab dalam ${sent}`);
  const note = p.getByTestId("sensei-voice-note");
  if (x.off) {
    await note.getByText("Suara Sensei sedang tidak tersedia").waitFor();
    ok(asked.length === 0, "mesin suara mati: ditulis jujur");
  } else if (!x.voice) {
    await note.getByText("Suara untuk bahasa ini belum tersedia").waitFor();
    ok(asked.length === 0, "bahasa tanpa suara: ditulis jujur");
  } else {
    await p.waitForFunction(() => window.__loud > 0.05, null, { timeout: 60000 });
    ok(asked.every((a) => a.lang === x.voice), `jawaban dibacakan suara server ${x.voice}`);
    ok(await note.isVisible(), "tertulis bahwa suaranya dibuat mesin");
  }
  ok((await p.evaluate(() => window.__device)) === 0, "suara perangkat tidak dipakai");
  ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, "tanpa geser samping");
  if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/suara-${n}.png` });
  await c.close();
}
await browser.close();
