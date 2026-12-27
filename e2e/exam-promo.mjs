// E2E halaman promosi Smart Exam Room (docs/156): isi untuk tamu dan siswa, setiap tombol menuju tempat yang benar, tiga bahasa,
// dan 1920 sampai 360 px tanpa geser samping. Butuh akun admin lokal. BASE_URL, E2E_EMAIL, E2E_PASSWORD, OUT opsional.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT || "";
if (OUT) mkdirSync(OUT, { recursive: true });
let failed = 0;
const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) failed++; };
const errors = [];
const browser = await chromium.launch();
const context = async (locale, more = {}) => {
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID", ...more });
  c.setDefaultTimeout(20000);
  await c.addInitScript((l) => { try { localStorage.setItem("manabi.locale", l); } catch { /* about:blank */ } }, locale);
  c.on("page", (p) => p.on("pageerror", (e) => errors.push(`${p.url()} ${e}`)));
  return c;
};
const open = async (c, path = "/exam") => { const p = await c.newPage(); await p.goto(`${B}${path}`); await p.getByTestId("exam-promo").or(p.getByTestId("exam-promo-guest")).first().waitFor(); return p; };
const shown = (p, id) => p.getByTestId(id).isVisible();
const pressed = (p, id) => p.waitForFunction((i) => document.querySelector(`[data-testid="${i}"]`)?.getAttribute("aria-pressed") === "true", id).then(() => true, () => false);

// Tamu yang membuka menu melihat promosinya, bukan kartu ujian
const guest = await context("id");
const g = await open(guest);
ok((await shown(g, "exam-promo-guest")) && !(await g.getByTestId("exam-ticket").count()), "tamu: halaman promosi, tanpa kartu ujian");
ok((await g.locator("h1").count()) === 1, "satu judul utama");
ok(/^\/register/.test(await g.getByTestId("exam-sign-up").first().getAttribute("href")), "tamu: tombol utama menuju pendaftaran");
const ticket = await g.getByTestId("exam-desk-ticket").innerText();
ok(ticket.includes("受験票") && ticket.includes("Manabi") && !/Namamu/.test(ticket), "受験票 bernama Manabi");
ok((await g.getByTestId("exam-to-studio").getAttribute("href")) === "/exam?tab=samples#choukai", "Studio Choukai dibuka dari bagian mendengar");
const pace = () => g.getByTestId("time-pace").innerText();
const seen = new Set([await pace()]);
for (const id of ["time-5-0", "time-1-0", "time-3-2", "time-jft-0"]) { await g.getByTestId(id).click(); seen.add(await pace()); }
ok(seen.size === 5, "jatah detik berganti di setiap batang, juga mendengar dan JFT");
for (const [card, act] of [["prep", "prep"], ["sim", "sim"], ["class", "class"], ["quiz", "quiz"]]) {
  const p = await open(guest);
  await p.getByTestId(`promo-card-${card}`).click();
  await p.getByTestId("exam-ticket").waitFor();
  ok(await pressed(p, `pick-act-${act}`), `kartu ${card} membuka pilihannya`);
  await p.close();
}
await g.getByTestId("time-4-1").click();
await g.getByTestId("time-train").click();
await g.getByTestId("exam-ticket").waitFor();
ok(await pressed(g, "pick-level-4"), "Latih bagian ini membuka kartu N4");

// Siswa: kartu ujian tetap di atas, promosinya di bawah tanpa layar pertama
const mine = await context("id");
const login = await mine.request.post(`${B}/api/v1/auth/login`, { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });
ok(login.ok(), "masuk");
const m = await open(mine);
const order = await m.evaluate(() => ["exam-ticket", "exam-sheet", "exam-promo"].map((i) => document.querySelector(`[data-testid="${i}"]`).getBoundingClientRect().top + scrollY));
ok(order[0] < order[1] && order[1] < order[2], "siswa: kartu ujian, lembar jawaban, lalu penjelasan ruangnya");
ok(!(await m.getByTestId("exam-sign-up").count()) && !(await m.getByTestId("exam-desk-ticket").count()), "siswa: tanpa ajakan daftar");
ok((await m.getByTestId("setup-start").count()) === 1, "hanya satu tombol masuk ruang ujian");
await m.getByTestId("time-2-0").click();
await m.getByTestId("time-train").click();
ok(await pressed(m, "pick-level-2"), "siswa: Latih bagian ini mengisi kartu di atas");
await m.getByTestId("exam-to-card").click();
await m.waitForTimeout(900);
ok(await m.getByTestId("exam-ticket").evaluate((e) => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }), "tombol bawah kembali ke kartu ujian");
await m.getByTestId("exam-tab-samples").click();
await m.getByTestId("studio-play").waitFor();
ok(true, "contoh soal dan Studio Choukai terbuka dari menu alat");

// Tiga bahasa dan lebar layar: tanpa geser samping, gambar utuh, tanpa teks merah
const measure = async (p) => {
  await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); });
  await p.waitForFunction(() => [...document.images].filter((i) => i.offsetParent).every((i) => i.complete)).catch(() => {});
  return p.evaluate(() => ({
    over: document.documentElement.scrollWidth - innerWidth,
    broken: [...document.images].filter((i) => i.offsetParent && !i.naturalWidth).map((i) => i.src),
    red: [...document.querySelectorAll(".exm *")].filter((e) => !e.closest("svg") && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).filter((e) => { const [r, g, b] = getComputedStyle(e).color.match(/\d+/g).map(Number); return r > 150 && g < 90 && b < 90; }).map((e) => e.textContent.slice(0, 20)),
    dash: [...document.querySelectorAll(".exm")].some((e) => /—/.test(e.innerText)),
  }));
};
const state = await mine.storageState();
for (const [who, more] of [["tamu", {}], ["siswa", { storageState: state }]])
  await Promise.all(["id", "en", "ja"].map(async (l) => {
    const c = await context(l, more);
    const p = await open(c);
    for (const w of [1920, 1440, 1024, 768, 390, 360]) {
      await p.setViewportSize({ width: w, height: w < 500 ? 780 : 900 });
      const r = await measure(p);
      ok(r.over <= 0 && !r.broken.length && !r.red.length && !r.dash, `${who} ${l} ${w}px ${JSON.stringify(r)}`);
      if (OUT) await p.screenshot({ path: `${OUT}/${who}-${l}-${w}.png`, fullPage: true });
    }
    await c.close();
  }));
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
console.log(failed ? `${failed} GAGAL` : "SEMUA OK");
process.exit(failed ? 1 : 0);
