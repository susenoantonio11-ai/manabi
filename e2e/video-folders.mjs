// E2E docs/96: tanda video di pemilih materi dan folder video per level lalu jenis materi. Daftar video ditiru di browser, sisanya sungguhan.
// Akun demo harus admin. SHOTS=<folder> menyimpan tangkapan layar.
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
  const page = await (await browser.newContext({ viewport, locale: "id-ID", deviceScaleFactor: 2 })).newPage();
  page.setDefaultTimeout(20000);
  page.on("pageerror", (e) => errors.push(String(e)));
  const at = (id) => page.locator(`[data-testid=${id}]`);
  const folder = (path) => page.locator(`[data-testid=exv-folder][data-path="${path}"]`);
  await page.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  await page.goto(`${B}/login`);
  await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
  await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
  await page.click("[data-testid=auth-submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));

  const g = (await (await page.request.get(`${B}/api/v1/grammar`)).json()).filter((x) => x.jlpt_level === 1);
  ok(g.length >= 4, `${size}: pola N1 tersedia`);
  const row = (n, key, kind, title, level, status) => ({ id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, key, kind, title, level, lang: "id", status, progress: status === "processing" ? 88 : 0, maker: null, fixed: 0, repair: false, created_at: "2026-12-24T01:00:00Z" });
  const rows = [
    row(1, `grammar:${g[1].id}`, "grammar", g[1].pattern, "N1", "processing"),
    row(2, `grammar:${g[2].id}`, "grammar", g[2].pattern, "N1", "draft"),
    row(3, `grammar:${g[0].id}`, "grammar", g[0].pattern, "N1", "approved"),
    row(4, "grammar:00000000-0000-4000-8000-0000000000a1", "grammar", "～間", "N4", "approved"),
    row(5, "grammar:00000000-0000-4000-8000-0000000000a2", "grammar", "～ことができる", "N4", "approved"),
    row(6, "choukai:00000000-0000-4000-8000-0000000000a3", "question", "聴解 もんだい1", "N4", "approved"),
    row(7, "passage:00000000-0000-4000-8000-0000000000a4", "reading", "図書館のお知らせ", null, "approved"),
    row(8, "lesson:intro-hiragana-1", "lesson", "あ・い・う・え・お", "JFT", "approved"),
  ];
  await page.route(/\/api\/v1\/admin\/explainer-videos(\?|$)/, (r) => r.fulfill({ json: rows }));

  await page.goto(`${B}/course/add-material?section=explainer`);
  await at("exs-program").selectOption("jlpt");
  await at("exs-kind").selectOption("grammar");
  await at("exs-level").selectOption("1");
  for (const id of ["exs", "exv"]) {
    await page.waitForFunction(([s, k]) => [...document.querySelector(s).options].some((o) => o.value === k && o.text.startsWith("▶")), [`[data-testid=${id}-grammar]`, rows[2].key]);
    const names = Object.fromEntries(await at(`${id}-grammar`).locator("option").evaluateAll((o) => o.map((x) => [x.value, x.text])));
    ok(names[rows[2].key].includes("video tayang"), `${size} ${id}: ${names[rows[2].key]}`);
    ok(names[rows[0].key].includes("video diproses") && !names[rows[0].key].includes("▶"), `${size} ${id}: yang diproses tidak diberi ikon play`);
    ok(!/▶|video/.test(names[rows[1].key]) && !/▶|video/.test(names[`grammar:${g[3].id}`]), `${size} ${id}: naskah dan pola tanpa video tidak ditandai`);
  }
  await at("exv-grammar").selectOption(rows[2].key);

  const top = await page.locator("[data-testid=exv-items] > .exs-items").first().innerText();
  ok(top.includes(g[1].pattern) && top.includes(g[2].pattern) && !top.includes("～間"), `${size}: yang belum tayang di atas`);
  const paths = () => at("exv-folder").evaluateAll((o) => o.map((x) => x.dataset.path));
  ok((await paths()).filter((p) => !p.includes("/")).join() === "N5,N4,N3,N2,N1,kana,other", `${size}: folder level berurutan`);
  ok((await folder("N1/grammar").getAttribute("aria-expanded")) === "true", `${size}: folder video terbaru terbuka`);
  await folder("N4").click();
  ok((await paths()).filter((p) => p.startsWith("N4/")).join() === "N4/grammar,N4/kanji,N4/vocabulary,N4/reading,N4/listening,N4/conversation", `${size}: folder jenis materi lengkap`);
  ok((await folder("N4").innerText()).includes("3 video") && (await folder("N4/grammar").innerText()).includes("2 video"), `${size}: jumlah video per folder`);
  await folder("N4/grammar").click();
  await folder("N4/listening").click();
  await folder("N4/reading").click();
  ok((await folder("N4/listening").locator("xpath=..").innerText()).includes("もんだい1"), `${size}: video choukai di folder Choukai`);
  ok((await folder("N4/reading").locator("xpath=..").innerText()).includes("Belum ada video tayang"), `${size}: folder kosong ditulis jujur`);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${size}: tanpa geser samping`);
  ok(await at("exv-items").evaluate((e) => e.scrollWidth <= e.clientWidth + 1), `${size}: isi folder tidak terpotong ke samping`);
  if (SHOTS) {
    const card = page.locator(size === "390" ? "[aria-labelledby=exv-list-title]" : "[data-testid=exv-make]");
    await card.evaluate((e) => { e.style.scrollMarginTop = "90px"; e.scrollIntoView({ block: "start" }); });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/folder-video-${size}.png` });
  }
  await folder("N4").click();
  ok(!(await paths()).some((p) => p.startsWith("N4/")), `${size}: folder bisa ditutup`);
  await page.close();
}
ok(!errors.length, `tanpa galat halaman ${errors.join(" | ")}`);
await browser.close();
