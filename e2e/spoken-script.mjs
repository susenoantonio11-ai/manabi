// E2E naskah acuan (docs/104): teks yang salah didengar mesin dibetulkan dari naskah di akun HeyGen, dan pola naskah di editor.
//   python -m tests.fake_heygen 8099 naskah.txt (baris pertama judul video), backend dengan HEYGEN_BASE_URL=http://127.0.0.1:8099.
//   VIDEO_KEY=grammar:<id> dengan satu video tayang yang nama berkasnya sama dengan judul itu, dan DB kembali seperti semula tiap jalan.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS, VIDEO_KEY } = process.env;
if (!VIDEO_KEY) throw new Error("VIDEO_KEY wajib diisi");
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const errors = [];
const visit = async (size, viewport) => {
  const page = await (await browser.newContext({ viewport, deviceScaleFactor: 2 })).newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  await page.goto(`${B}/login`);
  await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
  await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
  await page.click("[data-testid=auth-submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  const at = (id) => page.locator(`[data-testid=${id}]`);
  const shot = async (name, id) => {
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${size}: ${name} tanpa geser samping`);
    if (!SHOTS) return;
    await at(id).evaluate((e) => { e.style.scrollMarginTop = "90px"; e.scrollIntoView({ block: "start" }); });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${name}-${size}.png` });
  };
  return { page, at, shot, size };
};
const list = `${B}/api/v1/admin/explainer-videos`;
const wide = await visit("1440", { width: 1440, height: 900 });
const narrow = await visit("390", { width: 390, height: 844 });
ok((await wide.page.request.put(`${B}/api/v1/admin/ai-keys/heygen`, { headers: { Origin: B }, data: { api_key: "NmQ4ZTc0Y2QtZmFrZS1rZXk=-1700000000" } })).ok(), "kunci HeyGen tiruan diterima");
let live;
for (let i = 0; i < 20 && live?.spoken !== "fix"; i++) {
  live = (await (await wide.page.request.get(`${list}?key=${VIDEO_KEY}`)).json()).find((x) => x.status === "approved");
  await wide.page.waitForTimeout(500);
}
ok(live.spoken === "fix", "naskah video lama ditemukan sendiri di HeyGen");
for (const { page, at, shot, size } of [wide, narrow]) {
  await page.goto(`${B}/course/add-material?section=explainer&explain=${encodeURIComponent(VIDEO_KEY)}`);
  await at("spk-all").waitFor();
  await shot("naskah-semua", "spk-all");
  for (const d of await page.locator("details:not([open]) > summary").all()) await d.click().catch(() => undefined);
  await page.locator(".exs-list button[aria-current]").first().click();
  await at("spk-changes").waitFor();
  ok((await at("spk-card").getAttribute("data-origin")) === "heygen" && (await at("spk-changes").locator("li").count()) >= 3, `${size}: kalimat yang salah dengar ditunjukkan`);
  ok(await at("spk-apply").isEnabled(), `${size}: tombol betulkan bisa ditekan walau papan AI masih diusulkan`);
  await shot("naskah-beda", "spk-card");
}
await wide.at("spk-apply-all").click();
await wide.page.waitForSelector("[data-testid=spk-card][data-waiting=false]");
const d = await (await wide.page.request.get(`${list}/${live.id}`)).json();
const said = d.captions.filter((c) => !c.note).map((c) => c.text).join(" ");
ok(d.status === "approved" && said.includes("tambah ない") && said.includes("触る jadi 触らない") && !/たんばない|じゃり|ブッド/.test(said), "teks video tayang dibetulkan, salah dengar hilang");
await wide.shot("naskah-tepat", "spk-card");
// Pola naskah sebelum videonya dibuat
const draft = await (await wide.page.request.post(`${list}/draft`, { headers: { Origin: B }, data: { key: VIDEO_KEY, lang: "id" } })).json();
await wide.page.request.put(`${list}/${draft.id}/script`, { headers: { Origin: B }, data: { parts: [{ kind: "intro", text: "Hari ini kita belajar melarang. Tambahkan nai di belakangnya" }, { kind: "example", text: "触らないでください。 Tolong jangan disentuh." }] } });
for (const { page, at, shot, size } of [wide, narrow]) {
  await page.reload();
  await at("exv-write").waitFor();
  await page.locator("[data-testid=exv-lang]").selectOption("id");
  await at("exv-write").click();
  await at("spk-pattern").waitFor();
  ok((await at("spk-pattern").getAttribute("data-bad")) === "1" && (await at("spk-pattern").innerText()).includes("02 ID"), `${size}: romaji diperingatkan sebelum video dibuat`);
  await shot("naskah-pola", "spk-pattern");
}
await wide.page.request.delete(`${list}/${draft.id}`, { headers: { Origin: B } });
await wide.page.request.delete(`${B}/api/v1/admin/ai-keys/heygen`, { headers: { Origin: B } });
ok(!errors.length, `tidak ada error halaman ${errors.join(" | ")}`);
await browser.close();
