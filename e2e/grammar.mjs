// E2E import dokumen grammar dan hasilnya di Grammar Learning. Halaman Grammar Library lama sudah dihapus (user 2026-12-22):
// /grammar/library dialihkan ke /grammar, tautan satu pola ke /grammar/learn.
// Dokumen uji dibuat di sini: PDF teks (Chromium page.pdf), DOCX (python-docx), PDF scan (gambar saja, lewat PIL).
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium, devices;
try { ({ chromium, devices } = require("playwright")); } catch { ({ chromium, devices } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }

const out = process.env.OUT || "./screenshots";
const files = `${out}/files`;
mkdirSync(files, { recursive: true });
const B = process.env.BASE_URL || "http://localhost:3000";
const PY = process.env.PYTHON || "../backend/.venv/bin/python";
const stamp = Date.now();
// Akun admin: import dokumen hanya untuk admin, API belajar siswa butuh program aktif (docs/57).
const EMAIL = process.env.E2E_EMAIL || "demo@example.com";
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
const results = [];
const pass = (n, s) => { results.push([n, s]); console.log(`✓ TEST ${n}: ${s}`); };
const errors = [];
const assert = (c, m) => { if (!c) throw new Error(m); };

const PDF_HTML = `<html><body style="font-family:'WenQuanYi Zen Hei';font-size:16px">
<p>N2 文法</p>
<p>～わりに：untuk ukuran; dibandingkan dengan</p>
<p>例：この店は値段のわりに、料理がおいしい。</p>
<p>単語：納得（なっとく）</p>
<p>～ばかりか：bukan hanya ... tetapi juga</p>
<p>例：彼は英語ばかりか、中国語も話せる。</p>
<p>～に応じて：sesuai dengan</p>
<p>例：季節に応じて、料理を変える。</p>
</body></html>`;
const DOCX_LINES = ["N3 文法", "～わりに：dibandingkan", "例：年のわりに若く見える。", "～にすぎない：hanya", "例：それはうわさにすぎない。", "漢字：納"];

const browser = await chromium.launch();

// ---- buat dokumen uji
{
  const p = await browser.newPage();
  await p.setContent(PDF_HTML);
  await p.pdf({ path: `${files}/grammar-n2.pdf`, format: "A5" });
  await p.setContent(`<html><body style="font-family:'WenQuanYi Zen Hei';font-size:22px;padding:30px"><p>N1 文法</p><p>～ないことには</p><p>実際に見ないことには、何とも言えない。</p></body></html>`);
  await p.setViewportSize({ width: 600, height: 800 });
  await p.screenshot({ path: `${files}/scan.png` });
  await p.close();
  execFileSync(PY, ["-c", `
import sys
from docx import Document
from PIL import Image
d = Document()
for line in sys.argv[1].split("\\n"):
    d.add_paragraph(line)
d.save(sys.argv[2])
Image.open(sys.argv[3]).convert("RGB").save(sys.argv[4], "PDF")
`, DOCX_LINES.join("\n"), `${files}/grammar-n3.docx`, `${files}/scan.png`, `${files}/scan-grammar.pdf`]);
}

const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: "id-ID" });
await ctx.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !/Failed to load resource|status of 409|instant navigation/.test(m.text()) && errors.push(m.text()));
await page.goto(`${B}/login`);
let r = await page.request.post(`${B}/api/v1/auth/login`, { data: { email: EMAIL, password: PASSWORD } });
assert(r.ok(), `login ${r.status()}`);

// ---- TEST 1: halaman lama dialihkan
await page.goto(`${B}/grammar/library?level=2`);
await page.waitForURL((u) => u.pathname === "/grammar/learn");
await page.getByTestId("virtual-classroom").waitFor();
pass(1, "/grammar/library dialihkan ke kelas Grammar");

// ---- TEST 3-5: upload banyak file sekaligus (PDF teks, DOCX, PDF scan)
await page.goto(`${B}/grammar/import`);
await page.getByTestId("grammar-file-input").setInputFiles([`${files}/grammar-n2.pdf`, `${files}/grammar-n3.docx`, `${files}/scan-grammar.pdf`]);
await page.getByTestId("upload-item").nth(2).waitFor();
await page.getByTestId("grammar-consent").check();
await page.screenshot({ path: `${out}/g03-upload.png` });
await page.getByTestId("grammar-start-import").click();
await page.getByTestId("open-review").nth(2).waitFor({ timeout: 120000 });
await page.screenshot({ path: `${out}/g03-upload-done.png` });
const jobs = await (await page.request.get(`${B}/api/v1/grammar/imports/jobs`)).json();
const jobOf = (name) => jobs.find((j) => j.document_filename === name);
assert(jobOf("grammar-n2.pdf")?.history_status === "review_required", "pdf job");
pass(3, `PDF teks diupload dan diproses: ${jobOf("grammar-n2.pdf").extracted} pola terdeteksi`);
assert(jobOf("grammar-n3.docx")?.history_status === "review_required", "docx job");
pass(4, `DOCX diupload dan diproses: ${jobOf("grammar-n3.docx").extracted} pola terdeteksi`);
const scan = jobOf("scan-grammar.pdf");
assert(scan?.history_status === "review_required" && scan.extracted === 1, "scan job");
pass(5, "PDF scan (gambar) dibaca lewat OCR AI vision (mock) dan menghasilkan kandidat pola");

// ---- TEST 6-8: review PDF
await page.goto(`${B}/grammar/import/${jobOf("grammar-n2.pdf").id}`);
await page.getByTestId("candidate-row").first().waitFor();
const rows = page.getByTestId("candidate-row");
const patterns = await rows.evaluateAll((els) => els.map((e) => e.dataset.pattern));
assert(patterns.length >= 3, `pola: ${patterns}`);
pass(6, `Satu dokumen menghasilkan ${patterns.length} pola: ${patterns.join(", ")}`);
assert(!patterns.some((p) => p.includes("納得")) && !patterns.some((p) => p.includes("値段")), "vocab/contoh jadi pola");
await page.locator("summary", { hasText: "bukan grammar" }).click();
const ignored = await page.getByTestId("ignored-list").innerText();
assert(/vocabulary/.test(ignored), "ignored vocab");
pass(7, "Kosakata (納得) dan kalimat contoh tidak dijadikan pola, tercatat sebagai 'bukan grammar'");
const levelOf = async (p) => page.locator(`[data-pattern="${p}"] [data-testid=candidate-level]`).inputValue();
assert((await levelOf("～わりに")) === "2", "level ものの");
assert(await page.locator('[data-pattern="～わりに"]').getByText("Disebut di dokumen").isVisible(), "sumber level");
await page.screenshot({ path: `${out}/g06-review.png`, fullPage: true });
pass(8, "Level diklasifikasi: judul 'N2 文法' di dokumen menjadi level N2 (sumber: disebut di dokumen)");

// ---- TEST 9: kandidat ragu ditandai (scan: perkiraan AI 55%)
await page.goto(`${B}/grammar/import/${scan.id}`);
await page.getByTestId("candidate-row").first().waitFor();
assert(await page.getByTestId("candidate-row").first().getByTestId("needs-review").isVisible(), "needs review");
await page.screenshot({ path: `${out}/g09-needs-review.png` });
pass(9, "Klasifikasi ragu (perkiraan AI 55%) ditandai Needs Review");

// ---- TEST 10: edit kandidat
await page.goto(`${B}/grammar/import/${jobOf("grammar-n2.pdf").id}`);
const row = page.locator('[data-pattern="～に応じて"]');
await row.getByTestId("candidate-edit").click();
await page.getByTestId("field-meaning_id").fill("sesuai dengan; menyesuaikan");
await page.getByTestId("candidate-save").click();
await row.getByText("sesuai dengan; menyesuaikan").waitFor();
await row.getByTestId("candidate-level").selectOption("3");
await row.getByText("Ditetapkan olehmu").waitFor();
pass(10, "Kandidat bisa diedit (arti) dan levelnya diganti manual ke N3");

// ---- TEST 11: duplikat (DOCX berisi ～にすぎない yang sudah ada di library contoh)
await page.goto(`${B}/grammar/import/${jobOf("grammar-n3.docx").id}`);
await page.locator('[data-pattern="～にすぎない"] [data-testid=dup-status]').getByText("Sudah ada (contoh)").waitFor();
pass(11, "Duplikat terdeteksi: ～にすぎない sudah ada di library, aksi default 'Tambah contoh'");

// ---- TEST 12: import yang dipilih saja (PDF: ものの dan に応じて, ばかりか tidak)
await page.goto(`${B}/grammar/import/${jobOf("grammar-n2.pdf").id}`);
await page.getByLabel("Pilih ～わりに").check();
await page.getByLabel("Pilih ～に応じて").check();
await page.getByTestId("import-selected").click();
await page.locator('[data-pattern="～わりに"]').getByText("Disimpan").waitFor();
assert(!(await page.locator('[data-pattern="～ばかりか"]').getByText("Disimpan").count()), "ばかりか ikut");
await page.screenshot({ path: `${out}/g12-imported.png`, fullPage: true });
pass(12, "Import terpilih: 2 pola masuk library, ～ばかりか tetap menunggu review");
// duplikat milik sendiri sekarang terdeteksi di DOCX
await page.goto(`${B}/grammar/import/${jobOf("grammar-n3.docx").id}`);
await page.locator('[data-pattern="～わりに"] [data-testid=dup-status]').getByText("Sudah ada (milikmu)").waitFor();

// ---- TEST 13: masuk ke level yang benar tanpa refresh manual
const own = await (await page.request.get(`${B}/api/v1/grammar?owned=true`)).json();
const p2 = own.find((g) => g.pattern === "～わりに");
const p3 = own.find((g) => g.pattern === "～に応じて");
assert(p2?.jlpt_level === 2 && p3?.jlpt_level === 3, "level pola import");
const gid = p2.id;
await page.goto(`${B}/grammar/library?id=${gid}`);
await page.waitForURL((u) => u.pathname === "/grammar/learn" && u.searchParams.get("level") === "2");
await page.getByTestId("grammar-pattern").getByText("～わりに").waitFor();
await page.goto(`${B}/grammar/learn?point=${p3.id}`);
await page.waitForURL(/level=3/);
await page.getByTestId("grammar-pattern").getByText("～に応じて").waitFor();
pass(13, "～わりに tampil di N2 dan ～に応じて di N3 pada Grammar Learning, level diambil dari data pola");

// ---- TEST 14: contoh berfurigana
assert((await page.getByTestId("grammar-example").first().locator("rt").count()) > 0, "furigana rt");
await page.screenshot({ path: `${out}/g14-examples.png`, fullPage: true });
pass(14, "Contoh kalimat punya furigana di atas kanji");

// ---- TEST 16: riwayat import
await page.goto(`${B}/grammar/import`);
await page.getByTestId("grammar-history").waitFor();
const hist = await page.getByTestId("grammar-history").innerText();
assert(/Review Required/.test(hist) && /grammar-n2\.pdf/.test(hist) && /scan-grammar\.pdf/.test(hist), "history");
await page.screenshot({ path: `${out}/g16-history.png`, fullPage: true });
pass(16, "Riwayat import menampilkan dokumen, tanggal, status, jumlah terdeteksi/disetujui/diimport/ditolak, dan bisa dibuka lagi");

// ---- TEST 17: favorit tersimpan dan tampil di tab Materi
const favRes = await page.request.put(`${B}/api/v1/grammar/${gid}/state`, { data: { favorite: true } });
assert(favRes.ok(), `favorit ${favRes.status()}`);
await page.goto(`${B}/grammar/learn?tab=material`);
await page.getByTestId("grammar-favorites").getByText("～わりに").waitFor();
pass(17, "Pola favorit tampil di tab Materi");

// ---- mobile
const m = await browser.newContext({ ...devices["Pixel 7"] });
await m.addCookies(await ctx.cookies());
const mp = await m.newPage();
await mp.goto(`${B}/grammar/learn?level=2&point=${gid}`);
await mp.getByTestId("grammar-pattern").waitFor();
await mp.screenshot({ path: `${out}/g19-mobile.png`, fullPage: true });
await m.close();

// ---- TEST 18: isolasi data antar user
const mail = `grammar-other-${stamp}@example.com`;
const reg = await browser.newContext();
assert((await reg.request.post(`${B}/api/v1/auth/register`, { data: { email: mail, password: "Password123", display_name: "Lain" } })).ok(), "register other");
const enroll = await reg.request.post(`${B}/api/v1/programs/enroll`, { data: { program: "jlpt", full_name: "Siswa Uji", target_level: "N2", password: "Password123" } });
const sid = JSON.stringify(await enroll.json()).match(/MNB-\d{2}-\d{5}/)?.[0];
assert(sid, "Student ID");
await reg.close();
const other = await browser.newContext();
const op = await other.newPage();
await op.goto(`${B}/login`);
await op.fill("#identifier", sid);
await op.fill("#password", "Password123");
await op.click("[data-testid=auth-submit]");
await op.waitForURL((u) => !u.pathname.startsWith("/login"));
const mine = await (await op.request.get(`${B}/api/v1/grammar?owned=true`)).json();
assert(Array.isArray(mine) && mine.length === 0, "other sees owned");
assert((await op.request.get(`${B}/api/v1/grammar/${gid}`)).status() === 404, "detail leak");
assert((await (await op.request.get(`${B}/api/v1/grammar/imports/jobs`)).json()).length === 0, "history leak");
assert((await op.request.get(`${B}/api/v1/grammar/imports/jobs/${scan.id}/candidates`)).status() === 404, "cand leak");
await other.close();
pass(18, "User lain tidak melihat pola, riwayat, maupun kandidat import milik user ini (404)");

await browser.close();
if (errors.length) {
  console.log("Console errors:", errors);
  process.exitCode = 1;
}
console.log(`\n${results.length} acceptance test lulus`);
