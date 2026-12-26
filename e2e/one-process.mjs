// E2E video Sensei yang dibuat HeyGen dalam satu proses (docs/97), berdampingan dengan video dasar. Memakai backend lokal sungguhan
// (AI_PROVIDER=mock) dan HeyGen tiruan, jadi kiriman ke HeyGen benar-benar terjadi tanpa saldo.
//   python -m tests.fake_heygen 8099, lalu backend dengan HEYGEN_BASE_URL=http://127.0.0.1:8099 dan AI_WORKER_* terisi. SHOTS=<folder>.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch();
const errors = [];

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
    await page.locator(sel).first().evaluate((e) => { e.style.scrollMarginTop = "90px"; e.scrollIntoView({ block: "start" }); });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${name}-${size}.png` });
  };
  const fits = async (what) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${size}: ${what} tanpa geser samping`);
  const api = `${B}/api/v1/admin/explainer-videos`, keys = `${B}/api/v1/admin/ai-keys/heygen`;
  const token = async () => ({ headers: { Origin: B }, data: { api_key: "NmQ4ZTc0Y2QtZmFrZS1rZXk=-1700000000" } });
  const saved = await page.request.put(keys, await token());
  ok(saved.ok(), `${size}: kunci HeyGen tiruan diterima ${saved.ok() ? "" : await saved.text()}`);
  try {
    const g = (await (await page.request.get(`${B}/api/v1/grammar`)).json()).find((x) => x.pattern.includes("にほかならない"));
    const key = `grammar:${g.id}`;
    for (const v of await (await page.request.get(`${api}?key=${key}`)).json()) await page.request.delete(`${api}/${v.id}`);
    await page.goto(`${B}/course/add-material?section=explainer&explain=${encodeURIComponent(key)}`);
    await page.waitForSelector("[data-testid=exv-source] b");
    await page.locator("[data-testid^=exm-write]:visible").click();
    await page.waitForSelector("[data-testid=exv-notice].is-ok");

    ok(await at("exm-route-base").getAttribute("aria-pressed") === "true" && await at("exm-route-direct").isVisible() && await at("exm-motion-base").isVisible(), `${size}: dua pilihan berdampingan, video dasar tetap utuh`);
    await at("exm-route-direct").click();
    await at("exm-avatar").first().waitFor();
    ok(await at("exm-motion-base").count() === 0 && await at("exm-voice-make").count() === 0, `${size}: satu proses tidak meminta suara atau video dasar dulu`);
    ok((await at("exm-like").innerText()).includes("～がする") && await at("exm-mode-avatar-6").isChecked() && await at("exm-speaker").first().isChecked(), `${size}: avatar, mesin, dan suara sama dengan video HeyGen terakhir`);
    await page.waitForFunction(() => /Buat video \(\$/.test(document.querySelector("[data-testid=exm-make]")?.textContent ?? ""));
    ok(await at("exm-make").isEnabled() && (await at("exm-cost").innerText()).includes("ElevenLabs"), `${size}: biaya terlihat sebelum tombol ditekan`);
    await shot("1-dua-pilihan", "[data-testid=exm]");
    await shot("2-biaya", "[aria-labelledby=exm-cost]");
    ok(!(await page.locator("body").innerText()).includes("explainer.video."), `${size}: semua teks punya terjemahan`);
    await fits("satu proses");

    // Naskah yang berubah disiapkan dulu, supaya tag dan biayanya diperiksa sebelum saldo terpakai
    await at("exv-text-1").fill(`[happy] [open arms] 新しい文です。 ${await at("exv-text-1").inputValue()}`);
    ok(await at("exm-make").isDisabled() && (await at("exm-why").innerText()).includes("Siapkan"), `${size}: naskah berubah, alasan tombol mati tertulis`);
    await at("exm-prepare").click();
    await page.waitForFunction(() => /Buat video \(\$/.test(document.querySelector("[data-testid=exm-make]")?.textContent ?? "") && !document.querySelector("[data-testid=exm-prepare]"));
    ok(await at("exm-route-direct").getAttribute("aria-pressed") === "true" && (await at("exv-text-1").inputValue()).includes("新しい文"), `${size}: pilihan dan naskah tetap setelah disiapkan`);

    const post = page.waitForRequest((r) => r.url().endsWith("/make") && r.method() === "POST");
    await at("exm-make").click();
    const sent = (await post).postDataJSON();
    ok(sent.direct && sent.voice === "klon-1#eleven" && sent.avatar_id === "look-1" && sent.mode === "avatar-6" && !sent.base_id, `${size}: satu kiriman berisi avatar, mesin, dan suara`);
    await page.waitForSelector("[data-testid=exv-review][data-status=processing]");
    await shot("3-sedang-dibuat", "[data-testid=exv-review]");
    const id = (await (await page.request.get(`${api}?key=${key}`)).json())[0].id;
    let d;
    for (let i = 0; i < 40 && d?.maker?.state !== "done"; i++) {
      await page.waitForTimeout(1000);
      d = await (await page.request.get(`${api}/${id}`)).json();
    }
    ok(d.maker.state === "done" && d.maker.direct, `${size}: hasil HeyGen diambil ke MANABI`);
    await fits("tahap pembuatan");
  } finally {
    await page.request.delete(keys, { headers: { Origin: B } });
  }
  await ctx.close();
}
ok(!errors.length, `tidak ada error halaman ${errors.join(" ")}`);
await browser.close();
