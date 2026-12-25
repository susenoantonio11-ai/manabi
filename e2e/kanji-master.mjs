// E2E Kanji Master Class (docs/112): halaman /kanji (panel masuk, akar kanji, berita per level, contoh belajar dan latihan,
// kanji yang perlu diulang, hitungan tanggal selesai) dan Soal JLPT dan JFT di tab Latihan (pengganti /kanji/practice).
// Mengubah data: jalankan di lingkungan lokal, bukan produksi. Butuh akun admin dan seed. OUT=folder menyimpan tangkapan layar.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const $ = (id) => `[data-testid=${id}]`;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID" });
await ctx.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
const page = await ctx.newPage();
page.setDefaultTimeout(15000);
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`${B}/login`);
await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
await page.click("button[type=submit]");
await page.waitForURL((u) => u.pathname !== "/login");
const get = async (p) => (await page.request.get(`${B}/api/v1/${p}`)).json();
const post = async (p, data) => {
  const r = await page.request.post(`${B}/api/v1/${p}`, { data });
  if (!r.ok()) throw new Error(`${p} ${r.status()} ${await r.text()}`);
  return r.json();
};
const setStatus = (c, status) => post(`kanji-library/kanji/${encodeURIComponent(c)}/status`, { status });

// Data uji: dua soal kanji N3 dipublikasikan ke Learning Materials
const N3 = async () => (await get("learning-materials/catalog?level=3")).materials.filter((m) => m.category_counts.kanji);
if (!(await N3()).length) {
  const soal = [["約束を守る。", "守る", "まもる", "かわる"], ["海で泳ぐ。", "泳ぐ", "およぐ", "いそぐ"]];
  let rid;
  for (const [stem_ja, target_text, a, b] of soal) {
    const q = await post("questions", { category: "kanji", stem_ja, target_text, options: [{ text_ja: b }, { text_ja: a }], correct_position: 2, explanation: `Dibaca ${a}.`, verification_status: "verified" });
    rid = (await get(`question-bank/questions/${q.id}/record`)).record_id;
  }
  await page.request.patch(`${B}/api/v1/question-bank/records/${rid}`, { data: { name: "Kanji uji N3", jlpt_level: 3 } });
  await post("question-bank/transfers", { record_ids: [rid], destination: "learning_material", idempotency_key: `kanji-${Date.now()}` });
}
ok((await N3()).length > 0, "ada materi kanji N3");

// Keadaan siswa: dua kanji pertama dikuasai, dua kanji perlu diulang
const { modules } = await get("kanji-library/modules");
const first = [...modules[0].chars];
for (const c of first.slice(0, 10)) await setStatus(c, "not_started");
for (const c of first.slice(0, 2)) await setStatus(c, "mastered");
for (const c of first.slice(20, 22)) await setStatus(c, "review");
await page.evaluate(() => localStorage.removeItem("manabi.kanji.module"));

// Panel masuk dan pelajaran berikutnya
await page.goto(`${B}/kanji`);
await page.waitForSelector(`${$("kanji-next-lesson")} a`);
ok((await page.title()).startsWith("Kanji Master Class"), "judul halaman Kanji Master Class");
ok((await page.locator(".avr-chalk").count()) === 1, "hanya satu papan hijau di halaman ini");
ok((await page.locator(`a[href^="/kanji/practice"], ${$("kanji-card-practice")}`).count()) === 0, "kartu Kanji Practice tidak ada lagi");
ok((await page.locator(`${$("kanji-next-lesson")} a`).allInnerTexts()).join("") === first.slice(2, 6).join(""), "pelajaran berikutnya dimulai dari kanji yang belum dikuasai");
ok(/2 dari 10/.test(await page.innerText($("kanji-current"))), "pertemuan ini: 2 dari 10 selesai");
const due = await page.innerText($("kanji-due"));
ok(first.slice(20, 22).every((c) => due.includes(c)), "kanji yang perlu diulang tampil");

// Satu akar, banyak kanji
for (const [c, word] of [["水", "池"], ["日", "明"], ["心", "忘"], ["言", "計"], ["木", "夏休み"]]) {
  await page.click($(`kanji-root-${c}`));
  await page.waitForFunction((w) => document.querySelector("[data-testid=kanji-root-detail]").textContent.includes(w), word);
  await page.waitForFunction(() => document.querySelectorAll(".km-family svg").length === 5 && [...document.querySelectorAll(".km-family svg")].every((s) => s.querySelector("path")));
}
ok(true, "lima akar, masing-masing lima kanji dengan goresannya");

// Berita per level
const hidden = () => page.locator(".km-article .is-hidden").count();
await page.click($("kanji-news-5"));
const n5 = await hidden();
await page.click($("kanji-news-1"));
ok(n5 > 30 && (await hidden()) === 1, `berita makin terbaca (${n5} kanji tertutup di N5, 1 di N1)`);
ok(/98%/.test(await page.innerText($("kanji-news-1"))), "persentase N1 sama dengan data kanji");

// Contoh belajar: menulis 休, arah terbalik ditolak
await page.locator($("kanji-room-demo")).scrollIntoViewIfNeeded();
const strokes = (await (await page.request.get(`${B}/kanjivg/04f11.json`)).json()).d;
const draw = async (i, back = false) => {
  const pts = await page.evaluate(([d, r]) => {
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", d);
    const all = Array.from({ length: 9 }, (_, n) => p.getPointAtLength((p.getTotalLength() * n) / 8)).map((q) => [q.x, q.y]);
    return r ? all.reverse() : all;
  }, [strokes[i], back]);
  const box = await page.locator($("kanji-paper")).boundingBox();
  const at = ([x, y]) => [box.x + (x / 109) * box.width, box.y + (y / 109) * box.height];
  await page.mouse.move(...at(pts[0]));
  await page.mouse.down();
  for (const p of pts.slice(1)) await page.mouse.move(...at(p));
  await page.mouse.up();
};
await page.click($("kanji-act-write"));
await page.locator($("kanji-paper")).scrollIntoViewIfNeeded();
await draw(0, true);
ok(/terbalik/.test(await page.innerText($("kanji-stroke-hint"))), "goresan terbalik dikenali");
for (let i = 0; i < strokes.length; i++) await draw(i);
ok(/Selesai/.test(await page.innerText($("kanji-stroke-step"))), "enam goresan 休 selesai ditulis");
await page.click($("kanji-act-match"));
for (let i = 0; i < 5; i++) { await page.click($(`kanji-match-kanji-${i}`)); await page.click($(`kanji-match-meaning-${i}`)); }
ok(/Semua cocok, salah 0/.test(await page.innerText($("kanji-match-score"))), "lima pasangan cocok");
await page.click($("kanji-act-exam"));
for (const [lv, i] of [["5", 0], ["4", 2], ["3", 1], ["2", 3], ["1", 0], ["jft", 1]]) {
  await page.click($(`kanji-sample-level-${lv}`));
  await page.click($(`kanji-sample-${i}`));
  ok(/^Benar\./.test(await page.innerText($("kanji-sample-why"))), `contoh soal ${lv} punya pembahasan`);
}
await page.click($("kanji-act-card"));
await page.click($("kanji-card"));
ok(/hutan lebat/.test(await page.innerText($("kanji-card"))), "flashcard terbalik");
for (const a of ["look", "origin", "words", "quiz", "hand"]) { await page.click($(`kanji-act-${a}`)); ok(await page.locator($(`kanji-work-${a}`)).isVisible(), `contoh ${a}`); }

// Hitungan tanggal selesai mengikuti sisa kanji dan mengisi Study Planner
await page.locator($("kanji-goal")).getByRole("button", { name: "N5", exact: true }).click();
await page.locator($("kanji-goal")).getByRole("button", { name: "20 sehari" }).click();
const lv5 = (await get("kanji-library/overview")).levels.find((x) => x.level === 5);
ok((await page.innerText($("kanji-goal"))).includes(`${lv5.total - lv5.mastered} kanji sampai N5`), "sisa kanji dari data siswa");
const plan = new URL(await page.locator($("kanji-plan")).getAttribute("href"), B);
ok(plan.searchParams.get("level") === "5" && /^\d{4}-\d\d-\d\d$/.test(plan.searchParams.get("exam")), "level dan tanggal diteruskan ke Study Planner");

// Tampilan rapi di komputer dan ponsel
for (const [w, h] of [[1440, 900], [390, 844]]) {
  await page.setViewportSize({ width: w, height: h });
  for (const path of ["/kanji", "/kanji/learn?tab=practice&drill=exam&level=3"]) {
    await page.goto(`${B}${path}`);
    await page.waitForSelector(path === "/kanji" ? `${$("kanji-next-lesson")} a` : $("dokkai-option"));
    await page.waitForTimeout(700);
    const r = await page.evaluate(() => ({
      over: document.documentElement.scrollWidth - innerWidth,
      red: [...document.querySelectorAll("main *")].filter((n) => [...n.childNodes].some((c) => c.nodeType === 3 && c.data.trim())).filter((n) => { const [a, b, c] = getComputedStyle(n).color.match(/\d+/g).map(Number); return a > 150 && b < 110 && c < 110; }).length,
    }));
    ok(r.over <= 0 && r.red === 0, `${path} (${w}px) tanpa geser samping dan teks merah ${JSON.stringify(r)}`);
    if (OUT) await page.screenshot({ path: `${OUT}/${path === "/kanji" ? "kanji" : "soal"}-${w}.png`, fullPage: true });
  }
}
await page.setViewportSize({ width: 1440, height: 900 });

// Masuk Smart Classroom langsung dari panel
await page.goto(`${B}/kanji`);
await page.locator(`${$("kanji-next-lesson")} a`).first().click();
await page.click($("board-step-form")); // papan interaktif ada di langkah Bentuk (docs/121)
await page.waitForSelector($("vk-stroke-svg"));
ok(await page.locator($("virtual-classroom")).isVisible(), "kanji di panel langsung membuka ruang Smart Classroom");
ok((await page.innerText("[data-testid=virtual-classroom] .scr-head h1")).includes(first[2]), "ruang dibuka di kanji yang dipilih");
if (OUT) await page.screenshot({ path: `${OUT}/ruang.png`, fullPage: true });
await page.locator($("virtual-class-exit")).first().click();
await page.waitForFunction(() => !new URLSearchParams(location.search).has("room"));
ok((await page.locator($("virtual-classroom")).count()) === 0, "keluar ruang menutup ruang dan tidak terbuka lagi");

// Ulangi kanji: ruang dibuka di tab Latihan, flashcard berisi kanji yang perlu diulang
await page.goto(`${B}/kanji`);
await page.waitForSelector(`${$("kanji-due")} .km-ten a`);
await page.click($("kanji-due-go"));
await page.waitForSelector($("flashcard"));
ok(await page.locator($("virtual-classroom")).isVisible(), "Ulangi membuka panel latihan di ruang Smart Classroom");
ok(first.slice(20, 22).includes((await page.innerText(`${$("flashcard")} span[lang=ja]`)).trim()), "flashcard dimulai dari kanji yang perlu diulang");

// Soal JLPT dan JFT di panel latihan ruang
await page.click($("kanji-drill-exam"));
await page.click($("kanji-exam-level-3"));
await page.waitForSelector($("dokkai-option"));
const restart = page.locator($("kanji-exam-restart"));
if (await restart.count()) { await restart.click(); await page.waitForFunction(() => /^0 dari/.test(document.querySelector("[data-testid=kanji-exam-progress]")?.textContent ?? "")); }
ok((await page.locator($("dokkai-feedback")).count()) === 0 && (await page.locator($("kanji-exam-reader")).count()) === 0, "kunci dan pembahasan belum tampil");
await page.locator($("dokkai-option")).nth(1).click();
await page.waitForSelector($("dokkai-feedback"));
ok(/Dibaca/.test(await page.innerText($("dokkai-feedback"))), "pembahasan tampil setelah menjawab");
if (OUT) await page.screenshot({ path: `${OUT}/ruang-latihan.png`, fullPage: true });
await page.reload();
await page.waitForSelector($("dokkai-feedback"));
ok(/^1 dari/.test(await page.innerText($("kanji-exam-progress"))), "jawaban tersimpan dan sesi dilanjutkan");
ok(await page.locator($("virtual-classroom")).isVisible(), "muat ulang tetap di ruang yang sama");
await page.click($("kanji-exam-level-jft"));
await page.waitForSelector($("kanji-exam-empty"));
ok(true, "JFT tanpa materi: status kosong yang jujur");

// Alamat lama dan tautan dari halaman lain
await page.goto(`${B}/kanji/practice?level=3`);
await page.waitForSelector($("dokkai-option"));
const u = new URL(page.url());
ok(u.pathname === "/kanji/learn" && u.searchParams.get("drill") === "exam" && u.searchParams.get("level") === "3", "/kanji/practice?level=3 dialihkan ke Soal JLPT dan JFT N3");
ok((await page.locator($("kanji-exam-level-3")).getAttribute("aria-pressed")) === "true", "level dari alamat lama dipakai");
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
