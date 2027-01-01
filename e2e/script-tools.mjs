// E2E alat naskah video Sensei (docs/86): tag, gaya, pelafalan, rekam suara, dan avatar HeyGen. Naskah, gaya, dan rekaman memakai
// backend lokal sungguhan (AI_PROVIDER=mock). Hanya daftar suara, avatar, dan harga dari HeyGen yang ditiru di browser.
//   SHOTS=<folder> menyimpan tangkapan layar.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const errors = [];
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="#eee"/><circle cx="80" cy="34" r="16" fill="#999"/><rect x="50" y="54" width="60" height="36" fill="#456"/></svg>`;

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
  const api = `${B}/api/v1/admin/explainer-videos`;
  const g = (await (await page.request.get(`${B}/api/v1/grammar`)).json()).find((x) => x.pattern.includes("にほかならない"));
  const key = `grammar:${g.id}`;
  for (const v of await (await page.request.get(`${api}?key=${key}`)).json()) await page.request.delete(`${api}/${v.id}`);
  let sample = null; // contoh suara memakai saldo, jadi ditiru
  await page.route(`${api}/voices`, (r) => r.fulfill({ json: { items: [["klon-1#eleven", true], ["klon-1", false]].map(([id, same]) => ({ id, same, name: "Suara klon saya", preview: null })), char_price: 0.000015, minute: sample ? { cost: 0.6, unit: "usd" } : null, note: null } }));
  await page.route(`${api}/*/sample`, async (r) => {
    const d = await (await page.request.get(r.request().url().replace(/\/sample$/, ""))).json();
    sample = { id: "contoh-1", state: "ready", voice: r.request().postDataJSON().voice, error: null, cost: { cost: 0.05, unit: "usd" } };
    return r.fulfill({ json: { ...d, maker: { ...d.maker, sample } } });
  });
  await page.route(`${api}/*/sample-url`, (r) => r.fulfill({ json: { url: "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=", expires_in: 60 } }));
  await page.route(`${api}/avatars`, (r) => r.fulfill({ json: { items: ["Sensei jas biru", "Sensei duduk"].map((name, i) => ({ id: `a${i}`, name, image: `data:image/svg+xml,${encodeURIComponent(svg)}`, modes: ["avatar-6-turbo", "avatar-6"] })), note: null } }));
  await page.route(`${api}/*/price?*`, (r) => { const m = new URL(r.request().url()).searchParams.get("mode"); return r.fulfill({ json: { mode: m, seconds: 60, cost: { "avatar-6-turbo": 3, "avatar-6": 6 }[m] ?? 1, unit: "usd", official: false, balance: "$12.50", key_ready: true, note: null } }); });
  let sent = null;
  await page.route(`${api}/*/make`, (r) => { sent = r.request().postDataJSON(); return r.fulfill({ status: 409, json: { error: { code: "x", message: "berhenti di sini" } } }); });

  await page.goto(`${B}/course/add-material?section=explainer&explain=${encodeURIComponent(key)}`);
  await page.waitForSelector("[data-testid=exv-source] b");
  await page.locator("[data-testid^=exm-write]:visible").click();
  await page.waitForSelector("[data-testid=exv-notice].is-ok");

  // Naskah AI mengucapkan semua tulisan papan. Kalimat yang dihapus langsung disebut, lalu bisa disamakan lagi (docs/217)
  ok(!(await at("exv-unsaid").count()), `${size}: naskah baru sama dengan tulisan papan`);
  {
    const [{ id }] = await (await page.request.get(`${api}?key=${key}`)).json();
    const v = await (await page.request.get(`${api}/${id}`)).json();
    await page.request.put(`${api}/${v.id}/script`, { data: { parts: v.script.filter((p) => p.kind !== "example") } });
    await page.reload();
    await page.locator("button:visible", { hasText: "Bunpou, Video Sensei" }).first().click();
    await at("exv-unsaid").waitFor();
    ok((await at("exv-unsaid").locator("li").count()) > 0, `${size}: tulisan papan yang belum diucapkan disebut satu per satu`);
    await fits("daftar yang belum diucapkan");
    await shot("belum-diucapkan", "[data-testid=exv-unsaid]");
    await at("exv-same").click();
    await at("exv-rewrite-warn").waitFor();
    await at("exv-same").click();
    await at("exv-unsaid").waitFor({ state: "detached" });
    await page.waitForFunction(() => document.querySelector("[data-testid=exv-text-1]")?.value.includes("[")); // gayanya dipasang sesudah ditulis
    ok(true, `${size}: naskah disamakan lagi dengan papan`);
  }

  // Tag disisipkan di posisi kursor, salam tetap tidak bisa diubah kalimatnya
  const text = at("exv-text-1");
  // Naskah AI baru langsung memakai gaya video HeyGen lama
  ok((await text.inputValue()).includes("[") && !(await at("exv-like").count()), `${size}: naskah baru langsung bertag gaya video HeyGen`);
  ok(await at("sct-style-mine").getAttribute("aria-pressed") === "true", `${size}: gaya awal meniru video HeyGen lama`);
  await at("sct-style-none").click();
  await at("sct-apply").click();
  await at("exv-like").waitFor();
  ok(await at("sct-apply").isDisabled() && (await at("sct-style").innerText()).includes("belum punya nada"), `${size}: tanpa gaya dan tanpa tag, tombolnya mati dengan alasan`);
  await shot("0-samakan", "[data-testid=exv-script]");
  await fits("kartu samakan");
  await at("exv-like-style").click();
  await at("exv-like").waitFor({ state: "detached" });
  ok((await text.inputValue()).includes("["), `${size}: Samakan memasang tag di naskah lama`);
  await at("sct-style-none").click();
  await at("sct-apply").click();
  await at("exv-like-write").click();
  ok((await at("exv-rewrite-warn").innerText()).includes("diganti"), `${size}: menulis ulang meminta kepastian`);
  await at("exv-like-write").click();
  await at("exv-like").waitFor({ state: "detached" });
  await at("sct-style-none").click();
  await at("sct-apply").click();
  await at("exv-like").waitFor();
  // Lama video dan naskah satu lembar (docs/94)
  ok((await at("exv-length").innerText()).includes("Batas 2:00") && (await at("exv-length").innerText()).includes("$"), `${size}: perkiraan lama, batas, dan biaya terlihat`);
  await at("exv-sheet").click();
  const page1 = at("exv-sheet-text");
  ok((await page1.inputValue()).split("\n").length >= 4 && (await page1.inputValue()).startsWith("皆さん"), `${size}: seluruh naskah tampil di satu lembar`);
  await page1.fill("");
  await page1.evaluate((e) => {
    const d = new DataTransfer();
    d.setData("text/plain", '[Happy] [✋ open arms] 皆さん、こんにちは！\nHari ini kita main game! <break time="0.5s"/>\n[laughs] Siap?');
    e.dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true }));
  });
  ok(await page1.inputValue() === "[happy] [open arms] 皆さん、こんにちは！\nHari ini kita main game! [pause 0.5s]\n[laughs] Siap?", `${size}: tempelan dari HeyGen dikenali (${JSON.stringify(await page1.inputValue())})`);
  ok((await at("exv-unknown").innerText()).includes("[laughs]"), `${size}: tag asing diberi tahu`);
  await shot("0b-lembar", "[data-testid=exv-script]");
  await fits("satu lembar");
  await page1.fill("Kalimat ini sengaja dibuat panjang sekali supaya melewati batasnya. ".repeat(60));
  ok((await at("exv-over").innerText()).includes("lebih panjang"), `${size}: naskah terlalu panjang diperingatkan, tidak dipotong`);
  await shot("0c-terlalu-panjang", "[data-testid=exv-script]");
  await page1.fill("皆さん、こんにちは！\nHari ini kita main game!");
  await at("exv-script-save").click();
  await page.waitForFunction(() => document.querySelector("[data-testid=exv-notice]")?.textContent.includes("tersimpan"));
  ok(await page1.inputValue() === "皆さん、こんにちは！\nHari ini kita main game!", `${size}: lembar tersimpan apa adanya`);
  await at("exv-parts").click();
  ok(await at("exv-text-1").isVisible(), `${size}: cara per bagian tetap ada`);
  await at("exv-back").click();
  await page.locator("[data-testid^=exm-write]:visible").click();
  await at("exm-replace").click();
  await page.waitForSelector("[data-testid=exv-notice].is-ok");
  await at("sct-style-none").click();
  await at("sct-apply").click();
  await at("exv-like").waitFor();
  const before = await text.inputValue();
  await text.click();
  await text.evaluate((e) => e.setSelectionRange(0, 0));
  const chip = (m) => page.locator(`[data-testid=sct-tools] [data-mark="${m}"]`);
  await chip("warm").click();
  await chip("open arms").click();
  await page.keyboard.press("Control+End");
  await chip("pause 0.5s").click();
  ok(await text.inputValue() === `[warm] [open arms] ${before} [pause 0.5s] `, `${size}: nada, gestur, dan jeda masuk di posisi kursor (${JSON.stringify([before, await text.inputValue()])})`);
  const hello = await at("exv-text-0").inputValue();
  await at("exv-text-0").click();
  await at("exv-text-0").fill("halo");
  ok(await at("exv-text-0").inputValue() === hello, `${size}: kalimat salam tidak berubah`);
  await at("exv-text-0").evaluate((e) => e.setSelectionRange(0, 0));
  await chip("happy").click();
  ok((await at("exv-text-0").inputValue()).startsWith("[happy] "), `${size}: salam tetap bisa diberi nada`);
  await text.click();
  const align = await text.evaluate((e) => { const b = e.previousElementSibling; const x = getComputedStyle(e), y = getComputedStyle(b); return [Math.abs(e.offsetHeight - b.offsetHeight), Math.abs(e.scrollHeight - e.clientHeight), x.fontSize === y.fontSize && x.lineHeight === y.lineHeight && x.fontFamily === y.fontFamily]; });
  ok(align[0] <= 1 && align[1] <= 2 && align[2], `${size}: warna tag pas dengan tulisannya ${align}`);
  await shot("1-tag", "[data-testid=exv-script]");
  await fits("editor naskah");
  await at("sct-toggle").uncheck();
  ok(await text.inputValue() === before && await text.evaluate((e) => e.readOnly), `${size}: tag bisa disembunyikan`);
  await at("sct-toggle").check();

  await at("sct-say-add").click();
  await at("sct-word-0").fill("文法");
  await at("sct-say-0").fill("ぶんぽう");
  // Gaya: AI hanya menambah tag
  await at("sct-style-custom").click();
  ok(await at("sct-apply").isDisabled(), `${size}: gaya sendiri harus ditulis dulu`);
  await at("sct-style-friendly").click();
  await at("sct-intensity-strong").click();
  ok(await at("sct-waiting").isVisible(), `${size}: gaya yang belum dipasang diberi tahu`);
  await at("sct-apply").click();
  await page.waitForFunction(() => document.querySelector("[data-testid=exv-notice]")?.textContent.includes("Tag sudah dipasang"));
  const styled = await text.inputValue();
  ok(styled.includes("[") && styled.replace(/\s*\[[^\]]+\]\s*/g, "") === before, `${size}: kalimat tidak berubah setelah diberi gaya`);
  ok(await at("sct-word-0").inputValue() === "文法" && await at("sct-intensity-strong").getAttribute("aria-pressed") === "true", `${size}: pelafalan dan gaya tersimpan`);
  await shot("2-gaya", "[data-testid=exv-script]");
  await shot("2b-panel-gaya", "[data-testid=sct-style]");

  ok(await at("exm-voice-same").locator("input").isChecked() && await at("exm-voice-make").isDisabled(), `${size}: suara seperti video HeyGen terpilih, contoh dibuat dulu`);
  await shot("5-contoh-sebelum", "[data-testid=exm]");
  await at("exm-sample-make").click();
  await at("exm-sample-audio").waitFor();
  await page.waitForFunction(() => document.querySelector("[data-testid=exm-sample]")?.textContent.includes("$0.60"));
  ok(await at("exm-voice-make").isEnabled(), `${size}: setelah contoh, biaya terukur terlihat dan suara bisa dibuat`);
  await shot("6-contoh-sesudah", "[data-testid=exm]");
  // Gaya diganti tanpa menekan Pakai gaya ini: tetap dipasang saat contoh dibuat
  await at("sct-style-excited").click();
  ok(await at("exm-sample-old").isVisible(), `${size}: contoh lama ditandai`);
  await shot("7-contoh-lama", "[data-testid=exm]");
  const [put] = await Promise.all([page.waitForRequest((r) => r.url().endsWith("/style")), at("exm-sample-make").click()]);
  ok(put.postDataJSON().style === "excited" && put.postDataJSON().intensity === "strong", `${size}: gaya yang dipilih ikut dipasang`);
  await at("sct-waiting").waitFor({ state: "detached" });
  await at("exm-voice-manabi").locator("input").check();
  ok(await at("exm-tone-note").isVisible() && await at("exm-hand-note").isVisible(), `${size}: yang tidak berpengaruh dijelaskan`);
  // Rekam suara sendiri dengan mikrofon tiruan
  await at("exm-source-record").click();
  await at("exm-record").click();
  await page.waitForTimeout(4000);
  await at("exm-record").click();
  await at("exm-audio").waitFor({ timeout: 20000 });
  await page.waitForTimeout(600);
  ok(!(await at("exm-record").innerText()).includes("Selesai"), `${size}: tombol rekam kembali seperti semula`);
  ok((await at("exm-audio").getAttribute("src")).length > 5, `${size}: rekaman tersimpan dan bisa didengarkan`);
  await at("exm-motion-avatar").click();
  await at("exm-avatar").nth(1).locator("input").check();
  ok(await at("exm-mode-avatar-6").isChecked(), `${size}: Avatar 6 terpilih, sama dengan video HeyGen lama`);
  await at("exm-mode-avatar-6-turbo").check();
  await page.waitForFunction(() => document.querySelector("[data-testid=exm-make]")?.textContent.includes("$3.00"));
  await at("exm-mode-avatar-6").check();
  await page.waitForFunction(() => document.querySelector("[data-testid=exm-make]")?.textContent.includes("$6.00"));
  await shot("3-suara-avatar", "[data-testid=exm]");
  await shot("4-avatar-biaya", "[data-testid=exm] section:nth-of-type(2)");
  await fits("suara dan avatar");
  ok(!(await page.locator("body").innerText()).includes("explainer.video."), `${size}: semua teks punya terjemahan`);
  await at("exm-make").click();
  await page.getByText("berhenti di sini").waitFor();
  ok(sent.avatar_id === "a1" && sent.mode === "avatar-6" && sent.track && !sent.base_id, `${size}: avatar dan mesin yang dipilih terkirim`);
  await ctx.close();
}
ok(!errors.length, `tidak ada error halaman ${errors.join(" ")}`);
await browser.close();
