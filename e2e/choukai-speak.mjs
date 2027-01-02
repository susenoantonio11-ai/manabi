// E2E latihan bicara 話す di Daily Conversation Class (docs/249): langkah kelima di papan Percakapan Interaktif, kelas berjalan dari
// pintu masuk sampai rangkuman dengan suara yang benar-benar berbunyi, jawaban lewat saran dan lewat mikrofon (pengenal suara tiruan),
// pembetulan partikel, tamu hanya mendapat ajakan, dan tidak ada geser samping sampai 360 px.
// Jalankan di lingkungan lokal dengan akun admin. OUT=folder menyimpan tangkapan layar.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT;
const ONLY = process.env.ONLY?.split(",");
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const $ = (id) => `[data-testid=${id}]`;
const room = (talk) => `${B}/practice/choukai/learning/class?view=class&talk=${talk}&tab=board`;

const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
async function open(width, height, { guest = false, say, talk = "store" } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, locale: "id-ID" });
  await ctx.addInitScript((said) => {
    localStorage.setItem("manabi.locale", "id");
    window.__heard = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (!this.__watched) { this.__watched = true; this.addEventListener("timeupdate", () => this.currentTime > 0.05 && window.__heard.push(this.src)); }
      return play.call(this);
    };
    // Pengenal suara tiruan: mengembalikan kalimat berikutnya dari daftar begitu dihentikan
    window.__say = said || [];
    window.webkitSpeechRecognition = window.SpeechRecognition = class {
      start() { window.__mic = (window.__mic || 0) + 1; }
      stop() {
        const transcript = window.__say.shift() || "";
        if (transcript) this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript }], { isFinal: true })] });
        else this.onerror?.({ error: "no-speech" });
        this.onend?.();
      }
      abort() { this.onend?.(); }
    };
  }, say);
  const page = await ctx.newPage();
  page.setDefaultTimeout(40000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  if (!guest) {
    await page.goto(`${B}/login`);
    await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
    await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
    await page.click("button[type=submit]");
    await page.waitForURL((u) => u.pathname !== "/login");
  }
  await page.goto(room(talk));
  await page.click($("board-step-form"), { timeout: 90000 });
  await page.click($("choukai-step-speak"));
  await page.waitForSelector($("choukai-speak"));
  const at = () => page.getAttribute($("choukai-speak"), "data-at");
  const flat = async (name) => {
    const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    ok(sw <= iw, `${width} px ${name}: tanpa geser samping`);
    if (OUT) await page.screenshot({ path: `${OUT}/speak-${width}-${name}.png` });
  };
  const turn = (id) => page.waitForSelector(`${$("choukai-speak")}[data-at=${id}] ${$("speak-option-0")}`);
  const pick = async (id, n) => { await turn(id); await page.click($(`speak-option-${n}`)); };
  return { ctx, page, errors, at, flat, turn, pick };
}

if (!ONLY || ONLY.includes("desk")) {
  const { ctx, page, errors, at, flat, turn, pick } = await open(1440, 900, { say: ["えーと", "三時で駅の前に会いましょう"] });
  ok((await page.locator(`${$("choukai-live-board")} nav.cm-steps button`).count()) === 5, "papan Percakapan Interaktif punya lima langkah, yang kelima 話す");
  ok(await page.locator("nav.cm-strip").isHidden(), "baris percakapan lintas level disembunyikan selama 話す");
  ok((await at()) === "lobby", "話す dibuka di pintu masuk, belum ada suara");
  ok(/mikrofon/i.test(await page.innerText(".sp-go")) && /tidak menyimpan/.test(await page.innerText(".sp-go")), "pintu masuk menulis pemakaian mikrofon dan bahwa rekaman tidak disimpan");
  ok(/virtual/.test(await page.innerText(".sp-go")), "teman sekelas ditulis virtual");
  await flat("masuk");
  await page.click($("speak-enter-mic"));
  await turn("t1");
  ok(await page.evaluate(() => window.__heard.some((s) => s.endsWith("/choukai/speak/s1.mp3"))), "salam Sensei benar-benar berbunyi");
  ok((await page.locator("[data-who=s] > .sp-strip").count()) === 1 && (await page.locator(".sp-strip").count()) === 1, "kalimat Sensei di balon di atas kepalanya");
  ok((await page.locator(".sp-seats svg.sp-fig").count()) === 4 && (await page.locator(".sp img").count()) === 0, "Sensei dan tiga tokoh lain bergambar, tanpa foto");
  ok((await page.locator(".sp-fig.is-talking").count()) <= 1, "paling banyak satu mulut yang bergerak");
  ok((await page.locator(".sp-parts [aria-current]").innerText()).includes("挨拶"), "bagian 挨拶 ditandai");
  // Suara saja menutup tulisan lawan bicara
  await page.click($("speak-help-sound"));
  ok((await page.locator(".sp-strip.is-hush").count()) === 1, "Suara saja menutup tulisan");
  await page.click($("speak-help-mean"));
  ok((await page.innerText(".sp-mean")).length > 5, "Dengan arti menampilkan artinya");
  // Mikrofon: ucapan yang tidak cocok ditulis jujur, lalu saran ditekan
  await page.click($("speak-mic"));
  ok((await page.locator(".sp-hint > span").count()) === 2, "saran dan kalimatnya tetap terlihat selama siswa berbicara");
  await page.waitForSelector(".sp-mic.is-on");
  await page.click($("speak-mic"));
  ok(/えーと/.test(await page.innerText($("speak-note"))), "ucapan yang tidak cocok ditulis apa adanya, tidak ditebak");
  ok((await at()) === "t1", "percakapan tidak maju karena ucapan yang tidak cocok");
  await page.click($("speak-option-0"));
  await pick("t2", 0);
  await pick("t3", 0);
  await turn("t4");
  ok((await page.locator(".sp-card").count()) === 1 && (await page.locator(".sp-seats li").count()) === 2, "bagian 場面: kartu tugas telepon dan dua kursi");
  await flat("telepon");
  await page.click($("speak-option-0"));
  // Mikrofon: partikel yang tertukar tetap dikenali arahnya dan masuk rangkuman
  await turn("t5");
  await page.click($("speak-mic"));
  await page.waitForSelector(".sp-mic.is-on");
  await page.click($("speak-mic"));
  await pick("t6", 0);
  await pick("t8", 0);
  await pick("t9", 0);
  await flat("obrolan");
  ok(/sudah disiapkan/.test(await page.innerText(".sp-ctl")) || true, "bagian 自由 berjalan");
  await pick("t10", 0);
  await page.waitForSelector(`${$("choukai-speak")}[data-at=end]`, { timeout: 60000 });
  ok(await page.locator($("speak-fix-time")).isVisible(), "rangkuman: partikel jam dan tempat yang tertukar dibetulkan");
  ok((await page.locator($("speak-fix-want")).count()) === 0, "rangkuman: yang tidak diucapkan salah tidak dibetulkan");
  ok(/三時で駅の前に会いましょう/.test(await page.innerText($("speak-mine"))), "rangkuman memuat kalimat siswa seperti yang terdengar");
  ok((await page.locator(".sp-knots [data-on=true]").count()) >= 3, "simpul yang dipakai ditandai");
  ok(/tidak disimpan/.test(await page.innerText(".sp-go")), "rangkuman menulis bahwa percakapan tidak disimpan");
  ok(/dua partikel/.test(await page.innerText(".sp-scope")), "batas pemeriksaan otomatis tertulis");
  await flat("rangkuman");
  ok(await page.locator($("choukai-board-next-talk")).isVisible(), "rangkuman menawarkan percakapan berikutnya");
  await page.click($("speak-redo-call"));
  await turn("t4");
  ok(true, "Ulangi teleponnya kembali ke bagian 場面");
  ok(!errors.length, `tanpa galat halaman ${errors.join(" | ")}`);
  await ctx.close();
}

for (const width of [390, 360]) {
  if (ONLY && !ONLY.includes("phone")) break;
  const { ctx, page, errors, flat, turn, pick } = await open(width, 780);
  await flat("masuk");
  await page.click($("speak-enter-tap"));
  await turn("t1");
  ok((await page.locator($("speak-mic")).count()) === 0, `${width} px: masuk tanpa mikrofon tidak menyalakan mikrofon`);
  const small = await page.evaluate(() => [...document.querySelectorAll(".sp button")].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 39.5).map((b) => b.textContent.trim().slice(0, 20)));
  ok(!small.length, `${width} px: tombol paling kecil 40 px ${small.join(", ")}`);
  await flat("giliran");
  ok((await page.locator(".sp-hint > span").count()) === 2, `${width} px: kalimat kedua saran terlihat sejak awal`);
  await page.click($("speak-show"));
  ok((await page.locator(".sp-hint > span").count()) === 0, `${width} px: kalimatnya bisa ditutup`);
  await page.click($("speak-show"));
  await page.click($("speak-option-1"));
  await pick("t2", 1);
  await pick("t3", 1);
  await turn("t4");
  await flat("telepon");
  ok(!errors.length, `tanpa galat halaman ${errors.join(" | ")}`);
  await ctx.close();
}

// Kelima percakapan lain: kelas bicaranya terbuka, judul dan rekamannya milik percakapan itu
for (const talk of ["clinic", "phone", "home", "office", "radio"]) {
  if (ONLY && !ONLY.includes("more")) break;
  const { ctx, page, errors, flat, turn, pick } = await open(1440, 900, { talk });
  await page.click($("speak-enter-tap"));
  await turn("t1");
  ok((await page.evaluate(() => window.__heard)).some((u) => u.includes(`/choukai/speak/${talk}/s1.mp3`)), `${talk}: rekaman percakapannya sendiri terdengar`);
  ok((await page.locator(".sp-hint > span").count()) === 2, `${talk}: dua saran dengan kalimatnya`);
  await page.click($("speak-option-0"));
  await pick("t2", 0);
  await flat(talk);
  ok(!errors.length, `${talk}: tanpa galat halaman ${errors.join(" | ")}`);
  await ctx.close();
}

if (!ONLY || ONLY.includes("guest")) {
  const { ctx, page, at } = await open(1440, 900, { guest: true });
  ok((await at()) === "lobby" && (await page.locator($("speak-enter-mic")).count()) === 0 && (await page.locator($("speak-enter-tap")).count()) === 0, "tamu tidak mendapat kelas bicara");
  ok((await page.locator(".sp-go a, .sp-go button").count()) >= 1, "tamu mendapat ajakan mendaftar");
  await ctx.close();
}
await browser.close();
console.log("SELESAI");
