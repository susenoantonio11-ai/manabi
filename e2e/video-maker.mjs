// E2E membuat video Sensei dari MANABI (docs/82). Naskah memakai backend lokal sungguhan (AI_PROVIDER=mock), sedangkan suara,
// video dasar, harga, dan HeyGen ditiru di browser karena butuh server suara, AI Worker, dan saldo. Alur servernya diuji di tests/test_video_maker.py.
//   CLIP=<mp4 avatar> VOICE=<mp3>. SHOTS=<folder> menyimpan tangkapan layar.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS, CLIP, VOICE } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch();
const errors = [];
const clip = readFileSync(CLIP), voice = readFileSync(VOICE);

for (const [size, viewport] of [["1440", { width: 1440, height: 900 }], ["390", { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport, locale: "id-ID", deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const at = (id) => page.locator(`[data-testid=${id}]`);
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  await page.goto(`${B}/login`);
  await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
  await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
  await page.click("[data-testid=auth-submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  const shot = async (name, sel) => {
    if (!SHOTS) return;
    await page.locator(sel).evaluate((e) => { e.style.scrollMarginTop = "90px"; e.scrollIntoView({ block: "start" }); });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${name}-${size}.png` });
  };
  const fits = async (what) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${size}: ${what} tanpa geser samping`);

  const g = (await (await page.request.get(`${B}/api/v1/grammar`)).json()).find((x) => x.pattern.includes("にほかならない"));
  const key = `grammar:${g.id}`;
  for (const v of await (await page.request.get(`${B}/api/v1/admin/explainer-videos?key=${key}`)).json()) await page.request.delete(`${B}/api/v1/admin/explainer-videos/${v.id}`);

  // Tiruan: suara, video dasar, harga, dan tahap di HeyGen
  const fake = { track: null, state: "idle", keyReady: false, sent: null };
  const over = (d) => ({ ...d, status: fake.state === "idle" ? d.status : "processing", progress: 40, maker: { state: fake.state, written: true, unsourced: false, error: null, mode: null, says: d.maker?.says ?? [], style: d.maker?.style ?? null, track: fake.track, sample: null } });
  const api = `${B}/api/v1/admin/explainer-videos`;
  await page.route(`${api}/*`, async (r) => {
    const last = new URL(r.request().url()).pathname.split("/").pop();
    if (last === "voices") return r.fulfill({ json: { items: [{ id: "klon-1", name: "Suara klon saya", preview: `${B}/__voice.mp3`, same: false }], char_price: 0.000015, minute: null, note: null } });
    if (last === "bases") return r.fulfill({ json: [{ id: "00000000-0000-4000-8000-000000000001", title: "～にほかならない", lang: "ja", duration: 60, status: "approved", url: `${B}/__clip.mp4`, good: [12, 48.5] }, { id: "00000000-0000-4000-8000-000000000002", title: "～てもいいですか", lang: "id", duration: 60, status: "approved", url: `${B}/__clip.mp4`, good: null }] });
    if (r.request().method() !== "GET" || last === "draft") return r.continue();
    const res = await r.fetch();
    return r.fulfill({ response: res, json: over(await res.json()) });
  });
  const detail = async (url) => over(await (await page.request.get(url.replace(/\/(track|make)$/, ""))).json());
  await page.route(`${api}/*/track`, async (r) => { fake.track = { id: "suara-1", state: "making", done: 2, total: 9, seconds: null, error: null, voice: r.request().postDataJSON().voice, own: false }; await r.fulfill({ json: await detail(r.request().url()) }); });
  await page.route(`${api}/*/track-url`, (r) => r.fulfill({ json: { url: `${B}/__voice.mp3`, expires_in: 3600 } }));
  await page.route(`${api}/*/price?*`, (r) => { const m = new URL(r.request().url()).searchParams.get("mode"); return r.fulfill({ json: { mode: m, seconds: 74, cost: m === "speed" ? 1.04 : 2.15, unit: "usd", official: true, balance: fake.keyReady ? "$5.00" : null, key_ready: fake.keyReady, note: null } }); });
  await page.route(`${api}/*/make`, async (r) => { fake.sent = r.request().postDataJSON(); fake.state = "wait"; await r.fulfill({ json: await detail(r.request().url()) }); });
  await page.route("**/__clip.mp4", (r) => r.fulfill({ contentType: "video/mp4", body: clip }));
  await page.route("**/__voice.mp3", (r) => r.fulfill({ contentType: "audio/mpeg", body: voice }));

  await page.goto(`${B}/course/add-material?section=explainer&explain=${encodeURIComponent(key)}`);
  await page.waitForSelector("[data-testid=exv-source] b");
  ok(await at("exv-way-auto").getAttribute("aria-pressed") === "true" && await at("exv-file").count() === 0, `${size}: Buat otomatis menjadi pilihan pertama`);
  await at("exm-request").fill("Tekankan bedanya dengan ～にすぎない");
  await at("exv-way-upload").click();
  ok(await at("exv-file").isVisible() && await page.locator("[data-testid^=exv-upload]:visible").count() > 0 && await at("exv-write").isVisible(), `${size}: cara lama (unggah dan tulis naskah) tetap lengkap`);
  await at("exv-way-auto").click();
  ok((await at("exm-request").inputValue()).includes("にすぎない"), `${size}: isian tidak hilang saat berpindah`);
  await shot("1-buat-otomatis", ".exm-ways");
  await fits("kartu");

  await page.locator("[data-testid^=exm-write]:visible").click();
  await page.waitForSelector("[data-testid=exv-notice].is-ok");
  ok((await at("exv-text-1").inputValue()).length > 5 && (await (async () => { const v = await at("exv-text-0").inputValue(); await at("exv-text-0").fill("x"); return await at("exv-text-0").inputValue() === v; })()), `${size}: AI menulis naskah, salam pembuka tetap`);
  ok(await at("exm-make").isDisabled() && (await at("exm-why").innerText()).includes("suara"), `${size}: Buat video menunggu suara, alasannya tertulis`);
  await shot("2-naskah", "[data-testid=exv-script]");

  ok(await at("exm-voice-own").locator("input").isChecked() && (await at("exm-voice-cost").innerText()).includes("$"), `${size}: suara sendiri di HeyGen dipilih lebih dulu, biayanya terlihat`);
  await shot("2b-pilih-suara", "[data-testid=exm]");
  await at("exm-voice-make").click();
  await page.getByText("2 dari 9").waitFor();
  fake.track = { id: "suara-1", state: "ready", done: 9, total: 9, seconds: 74, error: null, voice: fake.track?.voice ?? null, own: false };
  await at("exm-audio").waitFor({ timeout: 15000 });
  await page.waitForFunction(() => document.querySelector("[data-testid=exm-why]")?.textContent.includes("Kunci API"));
  ok(await at("exm-make").isDisabled(), `${size}: tanpa kunci HeyGen tidak bisa membuat, ada tautan ke Settings`);
  fake.keyReady = true;
  await at("exm-mode-precision").check();
  await page.waitForFunction(() => document.querySelector("[data-testid=exm-cost]")?.textContent.includes("$2.15"));
  await at("exm-mode-speed").check();
  await page.waitForFunction(() => document.querySelector("[data-testid=exm-make]")?.textContent.includes("$1.04"));
  ok(await at("exm-make").isEnabled(), `${size}: biaya terlihat sebelum tombol ditekan`);
  ok(await at("exm-from").inputValue() === "0:12.0" && await at("exm-to").inputValue() === "0:48.5", `${size}: rentang gestur bagus terisi otomatis`);
  await shot("3-suara-gerakan-biaya", "[data-testid=exm]");
  await shot("4-biaya", "[data-testid=exm] section:nth-of-type(3)");
  ok(!(await page.locator("body").innerText()).includes("explainer.video."), `${size}: semua teks punya terjemahan`);
  ok(await at("exm-base").first().evaluate((c) => { const r = c.getBoundingClientRect(); return [...c.querySelectorAll("input, button, video")].every((e) => e.getBoundingClientRect().right <= r.right - 8); }), `${size}: isi kartu gerakan tidak keluar dari kartunya`);
  await fits("langkah pembuatan");
  // Naskah diubah: suara lama tidak boleh dipakai
  const text = await at("exv-text-1").inputValue();
  await at("exv-text-1").fill(`${text} もう一度。`);
  ok(await at("exm-make").isDisabled() && await at("exm-audio").count() === 0, `${size}: naskah berubah, suara harus dibuat lagi`);
  await at("exv-text-1").fill(text);

  await at("exm-to").fill("0:40");
  await at("exm-to").blur();
  await at("exm-make").click();
  await page.waitForSelector("[data-testid=exv-review][data-status=processing]");
  ok(fake.sent.start === 12 && fake.sent.end === 40 && fake.sent.mode === "speed" && fake.sent.track === "suara-1", `${size}: rentang, mutu, dan suara yang dipilih terkirim`);
  ok((await at("exv-review").innerText()).includes("HeyGen sedang menyesuaikan"), `${size}: tahap pembuatan tertulis jelas`);
  await shot("5-sedang-dibuat", "[data-testid=exv-review]");
  await fits("tahap pembuatan");

  {
    await page.goto(`${B}/settings#heygen`);
    await at("heygen-key-status").waitFor();
    ok((await at("heygen-key-status").innerText()).includes("belum diisi"), `${size}: kartu kunci HeyGen ada di Settings`);
    await shot("6-kunci-heygen", "[data-testid=heygen-key-card]");
    await fits("Settings");
  }
  await ctx.close();
}
ok(!errors.length, `tidak ada error halaman ${errors.join(" ")}`);
await browser.close();
