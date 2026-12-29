// E2E materi berikutnya yang perlu dicek (docs/202): satu kuis terbit, yang berikutnya dibuka dari halaman yang sama. 1440, 390, 360 px.
// E2E_EMAIL = akun admin. Kuis uji dibuat lewat API dan dibersihkan di akhir.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const EMAIL = process.env.E2E_EMAIL || "demo@example.com";
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
const OUT = process.env.SHOTS_DIR || "";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch();
const tag = String(Date.now() % 100000);
async function open(width, height, locale) {
  const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 });
  await c.addInitScript((l) => localStorage.setItem("manabi.locale", l), locale);
  const r = await c.request.post(`${B}/api/v1/auth/login`, { data: { email: EMAIL, password: PASSWORD } });
  if (!r.ok()) throw new Error(`gagal masuk: ${r.status()}`);
  const p = await c.newPage();
  p.on("pageerror", (e) => { throw e; });
  return { c, p, t: (x) => p.getByTestId(x) };
}
const call = async (c, method, path, data) => {
  const r = await c.request[method](`${B}/api/v1/admin/quizzes${path}`, { data });
  if (!r.ok()) throw new Error(`${method} ${path}: ${r.status()} ${await r.text()}`);
  return r.status() === 204 ? null : r.json();
};
/** Kuis satu soal yang isinya sudah lengkap, tinggal dicek. */
async function make(c, title, level = 1) {
  const q = await call(c, "post", "", { title: `${title} ${tag}`, exam: "jlpt", jlpt_level: level, category: "grammar", kinds: ["fill_blank"], count: 0 });
  await call(c, "put", `/${q.id}/items/${q.items[0].id}`, { kind: "fill_blank", stem_ja: `${title}${tag}は（　　）です。`, options: ["いわば", "ないし", "しかるに", "さもないと"], answer: 1, explanation_id: "Contoh uji.", option_notes: ["", "", "", ""] });
  return q.id;
}
const made = [];
const desk = await open(1440, 900, "id");
try {
  const [w2, w10, w1, other] = [await make(desk.c, "Uji minggu 2"), await make(desk.c, "Uji minggu 10"), await make(desk.c, "Uji minggu 1"), await make(desk.c, "Uji lain", 3)];
  made.push(w2, w10, w1, other);
  const { p, t } = desk;
  await p.goto(`${B}/course/add-material?section=quiz&quiz=${w2}`);
  await t("next-up").waitFor();
  ok(!(await t("next-list").isVisible()), "belum selesai: daftar lain masih tertutup, satu baris saja");
  await t("quiz-q-1-checked").click();
  await p.locator("[data-testid=quiz-publish]:not([disabled])").click();
  await t("next-go").waitFor();
  const near = await p.locator(".t-nx.is-done > p").textContent();
  ok(near.startsWith("Uji minggu 10 "), "sesudah minggu 2 yang ditawarkan minggu 10, bukan minggu 1 atau level lain");
  ok(await t("next-go").evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), "tombol Cek berikutnya terlihat tanpa menggulung");
  ok(!(await t(`next-open-${w2}`).count()), "yang baru terbit tidak ditawarkan lagi");
  if (OUT) await p.screenshot({ path: `${OUT}/next-1440.png` });
  await p.mouse.wheel(0, 400);
  await t("next-go").click();
  await p.waitForURL((u) => u.searchParams.get("quiz") === w10);
  await p.locator("[data-testid=quiz-room][data-status=draft]").waitFor();
  await p.waitForFunction(() => scrollY < 5);
  ok(true, "kuis berikutnya terbuka dari paling atas, tanpa kembali ke Tambah Materi");
  await t("quiz-q-1-checked").click();
  await p.locator("[data-testid=quiz-publish]:not([disabled])").click();
  await t("next-go").waitFor();
  ok((await p.locator(".t-nx.is-done > p").textContent()).startsWith("Uji minggu 1 "), "yang terlewat ditawarkan sesudahnya");
  await t(`next-open-${other}`).click();
  await p.waitForURL((u) => u.searchParams.get("quiz") === other);
  ok(true, "materi lain bisa dipilih bebas dari daftar");
  await t("quiz-back").click();
  await t("quiz-list").waitFor();
  ok(await t(`quiz-open-${w1}`).count(), "daftar kuis memuat semua, yang perlu dicek di atas");

  for (const [w, h, lang, id] of [[390, 844, "en", w1], [360, 740, "id", other]]) {
    const m = await open(w, h, lang);
    await m.p.goto(`${B}/course/add-material?section=quiz&quiz=${id}`);
    await m.t("quiz-q-1-checked").click();
    await m.p.locator("[data-testid=quiz-bar-publish]:not([disabled])").click();
    const rest = (await call(m.c, "get", "")).some((x) => x.id !== id && x.status === "draft");
    if (rest) await m.t("next-bar").waitFor(); else await m.t("next-up").waitFor();
    const wide = await m.p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(wide <= 0, `${w}: tanpa geser samping`);
    if (OUT) { await m.p.screenshot({ path: `${OUT}/next-${w}.png` }); await m.t("next-up").scrollIntoViewIfNeeded(); await m.p.screenshot({ path: `${OUT}/next-${w}-kartu.png` }); }
    if (rest) { await m.t("next-bar").click(); await m.p.waitForURL((u) => u.searchParams.get("quiz") !== id); ok(true, `${w}: tombol di bar bawah membuka yang berikutnya`); }
    await m.c.close();
  }
} finally {
  for (const id of made) {
    await call(desk.c, "post", `/${id}/withdraw`).catch(() => undefined);
    await call(desk.c, "delete", `/${id}`).catch(() => undefined);
  }
  await browser.close();
}
console.log("Selesai");
