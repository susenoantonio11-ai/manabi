// E2E buku soal dan Simulasi JFT (docs/104): unggah paket, periksa soal, tayangkan, mulai simulasi, 4 bagian, satu waktu bersama,
// gambar pilihan, bahasa perintah, audio dua kali, menyimak tanpa mundur, hasil persentase, kunci tidak bocor, hapus.
// Butuh akun admin lokal, storage lokal, dan CONTENT_ENCRYPTION_KEY. BASE_URL, E2E_EMAIL, E2E_PASSWORD, OUT, PACK (ZIP sendiri) opsional.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { crc32 } from "node:zlib";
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
const session = () => api("get", `/practice/sessions/${new URL(page.url()).pathname.split("/").pop()}`);
const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

/** ZIP tanpa kompresi, cukup untuk paket uji. */
function zip(files) {
  const local = [], central = [];
  let at = 0;
  for (const [name, data] of files) {
    const n = Buffer.from(name), h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(crc32(data), 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); h.copy(c, 16, 14, 26); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    local.push(h, n, data); central.push(c, n); at += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...local, dir, end]);
}
async function samplePack() {
  const wav = Buffer.alloc(44 + 16000);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + 16000, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(16000, 40);
  for (let i = 0; i < 8000; i++) wav.writeInt16LE(Math.round(3000 * Math.sin(i / 3)), 44 + i * 2);
  const p = await ctx.newPage();
  await p.setViewportSize({ width: 320, height: 240 });
  const art = [];
  for (const [i, css] of ["border-radius:50%", "border-radius:0", "clip-path:polygon(50% 0,100% 100%,0 100%)"].entries()) {
    await p.setContent(`<body style="margin:0;display:grid;place-items:center;height:240px"><div style="width:160px;height:160px;background:#2563eb;${css}">`);
    art.push([`images/${i + 1}.png`, await p.screenshot()]);
  }
  await p.close();
  const questions = [];
  for (const section of ["script_vocabulary", "conversation_expression", "listening", "reading"])
    for (let i = 0; i < 3; i++)
      questions.push({
        number: questions.length + 1, section, question_type: "uji", answer: 2,
        ...(section === "script_vocabulary" ? { category: "kanji" } : {}),
        instruction: { en: `Choose the best answer. ${questions.length + 1}`, id: `Pilih jawaban yang tepat. ${questions.length + 1}` },
        stem_ja: section === "listening" || section === "reading" ? null : `<u>薬局</u>へ行きます。${i}`,
        passage_ja: section === "conversation_expression" ? "Ａ：すみません。\nＢ：はい、［　　　］。" : section === "reading" ? "きょうは　休みです。\nあした　来てください。" : null,
        ...(section === "listening" ? { audio: "audio/a.wav", script_ja: "naskah rahasia" } : {}),
        options: [1, 2, 3].map((n) => (section === "listening" ? { image: `images/${n}.png` } : { text: `選択${n}` })),
        explanation_id: "Pembahasan contoh.",
      });
  return zip([["pack.json", Buffer.from(JSON.stringify({ format: "manabi-exam-pack/1", program: "jft", title: "Paket uji", credits: ["VOICEVOX:玄野武宏"], questions }))], ["audio/a.wav", wav], ...art]);
}

await api("post", "/auth/login", { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });
const pack = process.env.PACK ? readFileSync(process.env.PACK) : await samplePack();

// Berkas yang sama hanya diterima sekali: sisa uji sebelumnya dihapus
for (const b of (await api("get", "/exam-books")).items) if (b.title.startsWith("Paket e2e")) await api("delete", `/exam-books/${b.id}`);

// Admin: unggah, periksa, tayangkan
const name = `Paket e2e ${Date.now()}`;
await page.goto(`${B}/resources/exam-books`);
await id("book-file").setInputFiles({ name: "paket.zip", mimeType: "application/zip", buffer: pack });
await id("book-title").fill(name);
ok(await id("book-send").isDisabled(), "tanpa pernyataan hak, tombol unggah tertutup");
await id("book-rights").check();
await id("book-send").click();
const card = id("book-card").filter({ hasText: name });
await card.getByTestId("book-state").waitFor({ timeout: 40000 });
ok((await card.getByTestId("book-state").innerText()).includes("Draf"), "paket baru berstatus draf");
await card.getByTestId("book-preview").click();
await card.locator(".is-key").first().waitFor();
ok(true, "admin melihat soal beserta kuncinya");
await shot("1-buku-soal");
await page.setViewportSize({ width: 390, height: 844 });
ok(await noOverflow(), "halaman buku soal tidak bergeser ke samping di ponsel");
await shot("1-buku-soal-390");
await page.setViewportSize({ width: 1440, height: 900 });
const book = (await api("get", "/exam-books")).items.find((b) => b.title === name);
const total = Object.values(book.by_section).reduce((a, n) => a + n, 0);
await card.getByTestId("book-publish").click();
await card.getByText("Tayang di Smart Exam Room").waitFor();
ok(true, "paket ditayangkan");

// Siswa: persiapan
await page.goto(`${B}/exam?tab=mock&type=jft`);
await id("jft-setup").waitFor();
await id(`jft-book-${book.id}`).click();
ok((await id("setup-got").innerText()) === String(total), "jumlah soal dari paket yang dipilih");
await shot("2-persiapan");
await page.setViewportSize({ width: 390, height: 844 });
ok(await noOverflow(), "persiapan tidak bergeser ke samping di ponsel");
await shot("2-persiapan-390");
await page.setViewportSize({ width: 1440, height: 900 });
await id("setup-start").click();
await page.waitForURL(/\/mock-exam\/session\//);
await id("section-timer").waitFor();

// Ruang simulasi
let s = await session();
ok(s.config.exam_type === "jft" && s.items.length === total && s.items.every((x) => !x.answer?.correct_option_id && !x.revealed), "sesi JFT tanpa kunci jawaban");
ok(!JSON.stringify(s).includes("script_ja\":\"") && !JSON.stringify(s).includes("naskah rahasia"), "naskah audio tidak dikirim sebelum selesai");
const inst = id("jft-instruction").locator("p");
ok((await inst.count()) === 2 && (await inst.nth(1).innerText()).length > 0, "perintah Inggris dan bahasa siswa tampil");
await id("jft-instruction").locator("select").selectOption("en");
ok((await inst.count()) === 1, "bahasa kedua bisa dimatikan");
await id("jft-instruction").locator("select").selectOption("id");
await shot("3-ruang");
const radios = id("sim-question").locator("input[type=radio]");
const answerAll = async (label) => {
  const n = await id("question-nav").locator("button").count();
  for (let i = 0; i < n; i++) {
    await radios.nth(i % 2).click();
    await id("save-saved").waitFor();
    if (i === 0 && label) await shot(label);
    if (i < n - 1) await id("sim-next").click();
  }
  return n;
};
const nextSection = async (n) => {
  await page.getByRole("button", { name: "Selesai bagian ini" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: /Lanjut ke bagian/ }).click();
  await page.waitForFunction((x) => document.querySelectorAll(".sim-tabs button")[x]?.getAttribute("aria-current") === "step", n);
};
await answerAll();
await nextSection(1);
await answerAll("4-percakapan");
const before = (await session()).timer.remaining_seconds;
await nextSection(2);
ok(Math.abs((await session()).timer.remaining_seconds - before) < 20, "waktu tetap satu untuk semua bagian");

// Menyimak: dua kali putar, tidak bisa mundur
const nav = id("question-nav").locator("button");
await shot("5-menyimak");
const play = id("once-play");
if (!process.env.PACK) {
  await play.click();
  await page.getByText("Sisa: 1 kali").waitFor();
  ok(await play.isEnabled(), "setelah sekali putar masih bisa diputar sekali lagi");
  await play.click();
  await page.getByText("Sisa: 0 kali").waitFor();
  ok(await play.isDisabled(), "setelah dua kali audio tertutup");
}
ok((await id("sim-question").locator(".sim-option-image").count()) >= 2, "pilihan gambar tampil");
ok(await id("sim-question").locator(".sim-option-image").first().evaluate((el) => el.decode().then(() => el.naturalWidth > 0)), "gambar terenkripsi terbuka");
await radios.nth(1).click();
await id("save-saved").waitFor();
await id("sim-next").click();
const firstQ = (await session()).items.find((x) => x.section === "listening");
ok(await nav.first().isDisabled() && !(await id("sim-prev").count()) && !(await id("sim-later").count()), "soal menyimak yang lewat tertutup");
await page.reload();
await id("section-timer").waitFor();
ok((await nav.nth(1).getAttribute("aria-current")) === "true", "setelah muat ulang tetap di soal kedua");
await radios.nth(0).click();
await id("save-saved").waitFor();
const late = await page.request.post(`${B}/api/v1/practice/sessions/${s.id}/answers`, { data: { question_id: firstQ.question_id, selected_option_id: firstQ.options[0].id, response_ms: 10 } });
ok(late.status() >= 400, `server menolak perubahan soal menyimak yang lewat (${late.status()})`);
await nextSection(3);
await answerAll("6-membaca");
await page.setViewportSize({ width: 390, height: 844 });
ok(await noOverflow(), "ruang simulasi tidak bergeser ke samping di ponsel");
await shot("6-membaca-390");
await page.setViewportSize({ width: 1440, height: 900 });

// Hasil
await page.getByRole("button", { name: "Selesaikan ujian" }).first().click();
await page.getByRole("dialog").getByRole("button", { name: "Selesaikan ujian" }).click();
await id("jft-result").waitFor();
s = await session();
ok((await id("jft-percent").innerText()) === `${s.estimated_result.percent}%` && s.estimated_result.sections.length === 4, "hasil berupa persentase per bagian");
ok((await page.getByText("bukan skor resmi JFT-Basic").count()) > 0, "tertulis bukan skor resmi");
ok((await id("jft-notes").innerText()).includes("VOICEVOX"), "kredit suara tampil");
await shot("7-hasil");
await page.setViewportSize({ width: 390, height: 844 });
ok(await noOverflow(), "hasil tidak bergeser ke samping di ponsel");
await shot("7-hasil-390");
await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(`${B}/exam`);
await id("exam-type-jft").waitFor();

// Berhenti tayang: tidak bisa dimulai lagi
await api("post", `/exam-books/${book.id}/publish`, { data: { published: false } });
ok(!(await api("get", "/practice/mock/jft")).books.some((b) => b.id === book.id), "penayangan bisa dihentikan");
await page.goto(`${B}/resources/exam-books`);
await card.getByTestId("book-delete").click();
await page.getByRole("dialog").getByRole("button", { name: "Ya, hapus" }).click();
await card.waitFor({ state: "detached" });
ok(true, "buku soal bisa dihapus");
ok(errors.length === 0, `tanpa galat halaman ${errors.slice(0, 3).join(" | ")}`);
await browser.close();
console.log(failed ? `${failed} GAGAL` : "SEMUA LULUS");
process.exit(failed ? 1 : 0);
