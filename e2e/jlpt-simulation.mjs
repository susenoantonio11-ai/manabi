// E2E Simulasi JLPT (docs/76): persiapan, mulai, jawab, putus koneksi, tanda, laporan, peserta, catatan, huruf, layar penuh,
// audio sekali putar, pindah bagian, lanjut setelah muat ulang, kumpulkan, hasil, tata letak.
// Butuh akun admin lokal, storage lokal, dan AI_PROVIDER=mock. BASE_URL, E2E_EMAIL, E2E_PASSWORD, OUT opsional.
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
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID" });
await ctx.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
const page = await ctx.newPage();
page.setDefaultTimeout(15000);
page.on("pageerror", (e) => errors.push(String(e)));
const id = (x) => page.getByTestId(x);
const shot = async (n) => OUT && page.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });
const api = async (m, p, opts) => {
  const r = await page.request[m](`${B}/api/v1${p}`, opts);
  if (!r.ok()) throw new Error(`${m} ${p}: ${r.status()} ${await r.text()}`);
  return r.status() === 204 ? null : r.json();
};
const closePanel = async () => { await page.keyboard.press("Escape"); await page.getByRole("dialog").waitFor({ state: "detached" }); };
const session = () => api("get", `/practice/sessions/${new URL(page.url()).pathname.split("/").pop()}`);

await api("post", "/auth/login", { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });

// Soal N3 berkunci dan satu audio WAV 1 detik
const wav = Buffer.alloc(44 + 16000);
wav.write("RIFF", 0); wav.writeUInt32LE(36 + 16000, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(16000, 40);
for (let i = 0; i < 8000; i++) wav.writeInt16LE(Math.round(3000 * Math.sin(i / 3) + (Date.now() % 97)), 44 + i * 2);
const audio = await api("post", "/media/assets/upload", { multipart: { file: { name: `sim-${Date.now()}.wav`, mimeType: "audio/wav", buffer: wav } } });
const folder = await api("post", "/media/folders", { data: { name: `N3 simulasi ${Date.now()}`, jlpt_level: 3 } });
for (const category of ["kanji", "vocabulary", "grammar", "reading", "listening"])
  await Promise.all([0, 1, 2, 3].map((i) =>
    api("post", "/questions", { data: { category, stem_ja: `問題${category}${i}（　　）です。`, options: [1, 2, 3, 4].map((j) => ({ text_ja: `選択${i}-${j}` })), correct_position: 1, difficulty: 3, folder_id: folder.id, ...(category === "listening" ? { audio_asset_id: audio.id } : {}) } })));

// Alur: Smart Exam Room -> persiapan
await page.goto(`${B}/exam?type=jlpt&level=1`);
await id("exam-options").click();
const at = page.url();
// Susunan per kertas hanya bisa diatur di campuran acak, paket bernomor dikerjakan utuh (docs/250)
await id("rules-source").click();
await id("setup-source-auto").click();
await id("rules-exam").click();
const rows = page.locator("[data-testid^=setup-row-]");
for (const [level, papers, total] of [[1, 2, 165], [2, 2, 155], [3, 3, 140], [4, 3, 115], [5, 3, 90]]) {
  await id(`pick-level-${level}`).click();
  await page.waitForFunction((n) => document.querySelectorAll("[data-testid^=setup-row-]").length === n, papers);
  ok((await rows.count()) === papers, `N${level}: ${papers} kertas (waktu resmi ${total} menit)`);
}
ok(page.url() === at, "Pengaturan ujian terbuka di halaman yang sama");
await page.goto(`${B}/exam/jlpt?level=3`);
await id("rules-exam").click();
ok(new URL(page.url()).pathname === "/exam" && (await id("pick-level-3").getAttribute("aria-pressed")) === "true", "alamat lama membuka panelnya di level yang sama");
await page.waitForFunction(() => Number(document.querySelector("[data-testid^=setup-row-]")?.dataset.got) > 0);
ok(true, "ringkasan memakai jumlah soal nyata");
await id("room-back").click();

// Mulai: layar penuh lalu ruang simulasi. Penjaga ujian dites di exam-setup.mjs, di sini dimatikan supaya layar penuh bisa ditutup
if ((await id("guard-switch").getAttribute("aria-checked")) === "true") await id("guard-switch").click();
await page.locator("[data-testid=setup-start]:not([disabled])").click();
await page.waitForURL(/\/mock-exam\/session\//);
await id("section-timer").waitFor();
const full = () => page.evaluate(() => !!document.fullscreenElement);
ok(await full(), "simulasi dibuka dalam layar penuh");
await id("tool-fullscreen").click();
await page.waitForFunction(() => !document.fullscreenElement);
ok(true, "tombol layar penuh bisa keluar");
ok(!(await page.getByText(/calculator|kalkulator/i).count()), "tidak ada kalkulator");
const navs = id("question-nav").locator("button");
const sizes = async () => { const { items, timer } = await session(); return timer.sections.map((x) => items.filter((i) => x.categories.includes(i.category)).length); };
const [first] = await sizes();
ok(first >= 8 && (await navs.count()) === first, `lembar bagian 1 berisi ${first} soal`);
const radios = id("sim-question").locator("input[type=radio]");

// Jawab dengan keyboard, tersimpan di server, kunci tidak bocor
await radios.first().focus();
await page.keyboard.press("ArrowDown");
await id("save-saved").waitFor();
let s = await session();
ok(s.answered === 1 && s.items.every((x) => !x.revealed && !x.answer?.correct_option_id), "jawaban lewat keyboard tersimpan dan kunci tidak dikirim");

// Koneksi putus: pilihan tetap tampil, dikirim ulang saat tersambung
await id("sim-next").click();
await ctx.setOffline(true);
await radios.nth(2).click();
await id("save-retry").waitFor();
ok(await radios.nth(2).isChecked(), "pilihan tetap tampil saat koneksi putus");
await ctx.setOffline(false);
await id("save-saved").waitFor();
ok((await session()).answered === 2, "jawaban terkirim setelah tersambung lagi");

// Klik cepat: yang tersimpan adalah pilihan terakhir
await id("sim-next").click();
for (const n of [0, 1, 3]) await radios.nth(n).click({ noWaitAfter: true });
await page.waitForTimeout(800);
s = await session();
const third = s.items[2];
ok(third.answer?.selected_option_id === third.options[3].id, "klik cepat menyimpan pilihan terakhir");

await id("sim-later").click();
await page.waitForFunction(() => document.querySelectorAll("[data-testid=question-nav] .is-marked").length === 1);
ok((await navs.nth(3).getAttribute("aria-current")) === "true", "Tinjau Nanti menandai lalu maju");

await id("sim-report").click();
await page.getByRole("dialog").getByRole("textbox").fill("teks soal terpotong");
await id("report-send").click();
await page.getByText("Laporan terkirim").waitFor();
await id("tool-participants").click();
await id("participants-others").waitFor();
ok(/siswa lain/.test(await id("participants").innerText()), "peserta dari server, tanpa nama siswa lain");
await closePanel();
await id("tool-notes").click();
await page.getByRole("dialog").getByRole("textbox").fill("cek nomor 3");
await closePanel();
await id("tool-font").click();
await page.getByRole("menuitemradio", { name: "Besar" }).click();
await page.keyboard.press("Escape");
ok((await id("jlpt-simulation").getAttribute("data-size")) === "l", "ukuran huruf berubah");

// Muat ulang: lanjut dari soal pertama yang belum dijawab
await page.reload();
await id("section-timer").waitFor();
ok((await navs.nth(3).getAttribute("aria-current")) === "true" && (await id("jlpt-simulation").getAttribute("data-size")) === "l", "muat ulang melanjutkan simulasi");
await id("tool-notes").click();
ok((await page.getByRole("dialog").getByRole("textbox").inputValue()) === "cek nomor 3", "catatan tersimpan");
await closePanel();

// Pindah bagian sampai 聴解, audio sekali putar
for (const n of [2, 3]) {
  await page.locator(".rx-papers button").nth(n - 1).click();
  await id("hand-in").getByText(/nomor masih kosong/).waitFor();
  await id("hand-in-go").click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  await page.waitForFunction((x) => document.querySelectorAll(".rx-papers button")[x - 1]?.getAttribute("aria-current") === "step", n);
}
ok(await page.locator(".rx-papers button").first().isDisabled(), "bagian yang sudah lewat terkunci");
await id("once-play").click();
await page.waitForFunction(() => document.querySelector("[data-testid=once-audio]")?.dataset.state === "used");
await page.reload();
await id("once-audio").waitFor();
ok(await id("once-play").isDisabled(), "audio hanya sekali putar, juga setelah muat ulang");

// Waktu habis: server mengumpulkan sendiri diuji di backend. Di sini dikumpulkan manual.
await navs.last().click();
await id("sim-next").click();
await id("hand-in-go").click();
await id("verdict").waitFor();
ok(/bukan skor atau sertifikat JLPT resmi/.test(await id("mock-result").innerText()), "hasil berlabel latihan MANABI");
const all = (await sizes()).reduce((a, x) => a + x, 0);
ok((await navs.count()) === all && (await navs.last().click(), await id("result-question").waitFor(), true) && (await page.locator(".sim-answers .is-key").count()) === 1, "pembahasan semua soal terbuka");
await shot("hasil-1440");
await page.setViewportSize({ width: 390, height: 844 });
await shot("hasil-390");

// Laporan sampai ke admin di Tambah Materi > Semua materi (docs/179), alamat Question Bank lama dialihkan ke sana
await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(`${B}/resources/question-bank`);
await page.waitForURL(/add-material\?section=all/);
const row = id("question-reports").locator("li").filter({ hasText: "teks soal terpotong" }).first();
await row.waitFor();
const before = await id("question-reports").locator("li").count();
await row.getByTestId("report-resolve").click();
await page.waitForFunction((n) => document.querySelectorAll("[data-testid=question-reports] li").length === n - 1, before);
ok(true, "laporan soal terbaca dan bisa ditutup admin");

// Tata letak ruang di semua lebar (menunya di exam-setup.mjs): garis container bersama, tanpa geser samping, tanpa teks merah
const mock = await api("post", "/practice/mock", { data: { level: Number(process.env.SHOT_LEVEL || 3) } });
for (const [name, path, ready] of [["ruang", `/mock-exam/session/${mock.id}`, "sim-question"]])
  for (const w of [1728, 1440, 1280, 1024, 768, 390]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto(`${B}${path}`);
    await id(ready).waitFor();
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => {
      const root = document.querySelector(".sim"), box = root.getBoundingClientRect(), header = document.querySelector(".lp-chrome .lp-wrap, .lp-wrap")?.getBoundingClientRect();
      const css = header && getComputedStyle(document.querySelector(".lp-chrome .lp-wrap, .lp-wrap"));
      const red = [...root.querySelectorAll("*")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).filter((e) => { const [r, g, b] = getComputedStyle(e).color.match(/\d+/g).map(Number); return r > 150 && g < 90 && b < 90; }).map((e) => e.textContent);
      return { over: document.documentElement.scrollWidth - innerWidth, left: header ? box.left - header.left - parseFloat(css.paddingLeft) : 0, right: header ? header.right - parseFloat(css.paddingRight) - box.right : 0, red };
    });
    ok(r.over <= 0 && Math.abs(r.left) < 1 && Math.abs(r.right) < 1 && !r.red.length, `${name} ${w}px sejajar container ${JSON.stringify(r)}`);
    if ([1440, 1024, 390].includes(w)) await shot(`${name}-${w}`);
  }
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
console.log(failed ? `${failed} GAGAL` : "SEMUA OK");
process.exit(failed ? 1 : 0);
