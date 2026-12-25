// E2E Grammar Master Class (docs/113): halaman /grammar (panel masuk, satu bentuk banyak kalimat, satu maksud lima cara bicara,
// contoh belajar dan latihan, pola yang perlu diulang, hitungan tanggal selesai) dan empat jenis latihan di tab Latihan
// (pengganti /grammar/practice), di komputer dan ponsel, dalam tiga bahasa.
// Mengubah data: jalankan di lingkungan lokal, bukan produksi. Butuh akun admin dan seed baru. OUT=folder menyimpan tangkapan layar.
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
const setState = async (id, body) => { const r = await page.request.put(`${B}/api/v1/grammar/${id}/state`, { data: body }); if (!r.ok()) throw new Error(`state ${r.status()}`); };

// Data uji: dua soal grammar N3 dipublikasikan ke Learning Materials
const N3 = async () => (await get("learning-materials/catalog?level=3")).materials.filter((m) => m.category_counts.grammar);
if (!(await N3()).length) {
  let rid;
  for (const [stem_ja, a, b] of [["電車が遅れた（　）、会議に間に合わなかった。", "せいで", "おかげで"], ["会う（　）、元気をもらう。", "たびに", "とおりに"]]) {
    const q = await post("questions", { category: "grammar", stem_ja, options: [{ text_ja: b }, { text_ja: a }], correct_position: 2, explanation: `Jawabannya ${a}.`, verification_status: "verified" });
    rid = (await get(`question-bank/questions/${q.id}/record`)).record_id;
  }
  await page.request.patch(`${B}/api/v1/question-bank/records/${rid}`, { data: { name: "Grammar uji N3", jlpt_level: 3 } });
  await post("question-bank/transfers", { record_ids: [rid], destination: "learning_material", idempotency_key: `grammar-${Date.now()}` });
}
ok((await N3()).length > 0, "ada materi grammar N3");

// Keadaan siswa: satu pola N5 dipahami, dua pola N1 yang belum pernah dipelajari menjadi "perlu diulang"
const all = await get("grammar");
const n5 = all.filter((g) => g.jlpt_level === 5);
for (const g of all) await setState(g.id, { status: "new" });
await setState(n5[0].id, { status: "mastered" });
const due = all.filter((g) => g.jlpt_level === 1 && !g.state.last_studied_at).slice(0, 2);
ok(due.length === 2, "data uji punya dua pola N1 yang belum dipelajari");
for (const g of due) await setState(g.id, { status: "learning" });
await page.evaluate(() => Object.keys(localStorage).filter((k) => /grammar/i.test(k)).forEach((k) => localStorage.removeItem(k)));

// Panel masuk dan pelajaran berikutnya
await page.goto(`${B}/grammar`);
await page.waitForSelector($("grammar-next-tile"));
ok((await page.title()).startsWith("Grammar Master Class"), "judul halaman Grammar Master Class");
ok((await page.locator(".avr-chalk").count()) === 1, "hanya satu papan hijau di halaman ini");
ok((await page.locator(`a[href^="/grammar/practice"], ${$("grammar-card-practice")}`).count()) === 0, "kartu Grammar Practice tidak ada lagi");
const next = (await page.locator($("grammar-next-tile")).first().innerText()).trim();
ok(n5.slice(1).some((g) => g.pattern === next), "pelajaran berikutnya pola N5 yang belum dipahami");
ok((await page.locator($("grammar-pair")).count()) === 2, "dua pola yang perlu diulang tampil");
const pairs = await page.innerText($("grammar-due"));
ok(due.every((g) => pairs.includes(g.pattern)), "pola yang perlu diulang sesuai data siswa");

// Satu bentuk, banyak kalimat
const detail = () => page.innerText($("grammar-form-detail"));
for (const [verb, form, pattern, sentence] of [[0, "te", 0, "手紙を書いてください。"], [1, "nai", 1, "お茶を飲まなければなりません。"], [2, "ta", 4, "写真を撮ったら、休みます。"], [4, "dict", 2, "ゲームをする前に、手を洗います。"], [3, "masu", 0, "すしを食べたいです。"]]) {
  await page.click($(`grammar-verb-${verb}`)); await page.click($(`grammar-form-${form}`)); await page.click($(`grammar-pattern-${pattern}`));
  ok((await detail()).replace(/\s/g, "").includes(sentence), `kalimat ${sentence}`);
}
for (const [n, p] of [[5, "から"], [4, "ので"], [3, "せいで"], [2, "につき"], [1, "ゆえに"]]) {
  await page.click($(`grammar-reason-${n}`));
  ok((await page.innerText(`${$("grammar-reason-detail")} mark`)) === p && (await page.locator($("grammar-reason-enter")).getAttribute("href")).includes(`level=${n}`), `N${n} memakai ${p}`);
}

// Contoh belajar dan latihan
for (const a of ["meaning", "form", "examples", "difference", "build", "exam", "quiz", "drill", "card"]) { await page.click($(`grammar-act-${a}`)); ok(await page.locator($(`grammar-work-${a}`)).isVisible(), `contoh ${a}`); }
await page.click($("grammar-act-build"));
for (const i of [3, 1, 2, 4, 0]) await page.click($(`grammar-tile-${i}`));
ok(/Benar/.test(await page.innerText($("grammar-build-result"))), "kalimat tersusun benar");
await page.click($("grammar-act-exam"));
for (const [lv, i] of [["5", 1], ["4", 1], ["3", 2], ["2", 0], ["1", 2], ["jft", 2]]) {
  await page.click($(`grammar-sample-level-${lv}`)); await page.click($(`grammar-sample-${i}`));
  ok(/^Benar\./.test(await page.innerText($("grammar-sample-why"))), `contoh soal ${lv} punya pembahasan`);
}

// Hitungan tanggal selesai mengisi Study Planner
await page.locator($("grammar-goal")).getByRole("button", { name: "N5", exact: true }).click();
ok(/42 pola sampai N5/.test(await page.innerText($("grammar-goal"))), "sisa pola dikurangi pola yang sudah dipahami");
const plan = new URL(await page.locator($("grammar-plan")).getAttribute("href"), B);
ok(plan.searchParams.get("level") === "5" && /^\d{4}-\d\d-\d\d$/.test(plan.searchParams.get("exam")), "level dan tanggal diteruskan ke Study Planner");

// Tampilan rapi di komputer dan ponsel, tiga bahasa
const views = [["/grammar", "grammar-next-tile", "hub"], ["/grammar/learn?tab=practice&drill=exam&level=3", "dokkai-option", "soal"], ["/grammar/learn?tab=practice&drill=form&level=5", "grammar-form-option", "bentuk"], ["/grammar/learn?tab=practice&drill=flashcard&level=5", "grammar-flashcard", "kartu"], ["/grammar/learn?level=5", "grammar-center", "dashboard"]];
for (const lang of ["id", "en", "ja"]) {
  const c = await browser.newContext({ storageState: await ctx.storageState() });
  await c.addInitScript((l) => localStorage.setItem("manabi.locale", l), lang);
  const p = await c.newPage();
  p.on("pageerror", (e) => errors.push(`${lang} ${e}`));
  for (const w of [1440, 390]) {
    await p.setViewportSize({ width: w, height: 900 });
    for (const [path, ready, name] of views) {
      await p.goto(`${B}${path}`);
      await p.waitForSelector($(ready));
      await p.waitForTimeout(600);
      const r = await p.evaluate(() => ({
        over: document.documentElement.scrollWidth - innerWidth,
        raw: (document.body.innerText.match(/grammarEco\.\w+|\{\w+\}/g) ?? []).join(),
        red: [...document.querySelectorAll("main *")].filter((n) => [...n.childNodes].some((c) => c.nodeType === 3 && c.data.trim())).filter((n) => { const [a, b, c] = getComputedStyle(n).color.match(/\d+/g).map(Number); return a > 150 && b < 110 && c < 110; }).length,
      }));
      ok(r.over <= 0 && r.red === 0 && !r.raw, `${lang} ${path} (${w}px) rapi ${JSON.stringify(r)}`);
      if (OUT) await p.screenshot({ path: `${OUT}/${name}-${lang}-${w}.png`, fullPage: true });
    }
  }
  await c.close();
}

// Masuk Smart Classroom langsung dari panel
await page.goto(`${B}/grammar`);
await page.locator($("grammar-next-tile")).first().click();
await page.waitForSelector($("virtual-classroom"));
await page.waitForFunction((x) => document.querySelector("[data-testid=virtual-classroom] .scr-head h1")?.textContent.includes(x), next.replace(/^[〜～]/, ""));
ok(true, "ruang dibuka di pola yang dipilih");
if (OUT) await page.screenshot({ path: `${OUT}/ruang.png`, fullPage: true });
await page.locator($("virtual-class-exit")).first().click();
await page.waitForFunction(() => !new URLSearchParams(location.search).has("room"));
ok((await page.locator($("virtual-classroom")).count()) === 0, "keluar ruang menutup ruang dan tidak terbuka lagi");

// Ulangi pola: ruang dibuka di tab Latihan, flashcard berisi pola yang perlu diulang, nilainya tersimpan
await page.goto(`${B}/grammar`);
await page.waitForSelector($("grammar-pair"));
await page.click($("grammar-due-go"));
await page.waitForSelector($("grammar-flashcard"));
ok(await page.locator($("virtual-classroom")).isVisible(), "Ulangi membuka panel latihan di ruang Smart Classroom");
const card = (await page.innerText(`${$("grammar-flashcard")} span[lang=ja]`)).trim();
const graded = due.find((g) => g.pattern === card);
ok(!!graded, "flashcard berisi pola yang perlu diulang");
await page.click($("grammar-flashcard"));
await page.click($("grammar-grade-2"));
await page.waitForFunction((c) => document.querySelector("[data-testid=grammar-flashcard] span[lang=ja]")?.textContent.trim() !== c, card);
ok((await get(`grammar/${graded.id}`)).state.status === "familiar", "nilai Ingat tersimpan sebagai dipahami");

// Kuis bentuk sampai selesai: semua jawaban benar
await page.click($("grammar-drill-form"));
await page.click($("grammar-form-quiz-ta"));
for (let i = 0; i < 10; i++) {
  await page.locator(`${$("grammar-form-option")}[data-right]`).click();
  ok(/^Benar\./.test(await page.innerText($("grammar-form-why"))), `kuis bentuk soal ${i + 1}`);
  await page.click($("grammar-form-next"));
}
ok(/10 dari 10/.test(await page.innerText($("grammar-form-result"))), "hasil kuis bentuk 10 dari 10");

// Soal JLPT dan JFT di panel latihan ruang
await page.click($("grammar-drill-exam"));
await page.click($("grammar-exam-level-3"));
await page.waitForSelector($("dokkai-option"));
ok(await page.locator($("virtual-classroom")).isVisible(), "memilih level soal tidak menutup ruang");
const restart = page.locator($("grammar-exam-restart"));
if (await restart.count()) { await restart.click(); await page.waitForFunction(() => /^0 dari/.test(document.querySelector("[data-testid=grammar-exam-progress]")?.textContent ?? "")); }
ok((await page.locator($("dokkai-feedback")).count()) === 0, "kunci dan pembahasan belum tampil");
await page.locator($("dokkai-option")).nth(1).click();
await page.waitForSelector($("dokkai-feedback"));
ok(/Jawabannya/.test(await page.innerText($("dokkai-feedback"))), "pembahasan tampil setelah menjawab");
if (OUT) await page.screenshot({ path: `${OUT}/ruang-latihan.png`, fullPage: true });
await page.reload();
await page.waitForSelector($("dokkai-feedback"));
ok(/^1 dari/.test(await page.innerText($("grammar-exam-progress"))), "jawaban tersimpan dan sesi dilanjutkan");
await page.click($("grammar-exam-level-jft"));
await page.waitForSelector($("grammar-exam-empty"));
ok(true, "JFT tanpa materi: status kosong yang jujur");

// Alamat lama
await page.goto(`${B}/grammar/practice?level=3`);
await page.waitForSelector($("dokkai-option"));
const u = new URL(page.url());
ok(u.pathname === "/grammar/learn" && u.searchParams.get("drill") === "exam", "/grammar/practice?level=3 dialihkan ke Soal JLPT dan JFT");
ok((await page.locator($("grammar-exam-level-3")).getAttribute("aria-pressed")) === "true", "level dari alamat lama dipakai");
await page.goto(`${B}/grammar/practice?level=jft`);
await page.waitForSelector($("grammar-exam-empty"));
ok((await page.locator($("grammar-exam-level-jft")).getAttribute("aria-pressed")) === "true", "JFT dari alamat lama dipakai");
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
