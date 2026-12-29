// E2E docs/153: コツ di papan setiap pola. Akun official menulis draf dengan AI, siswa belum melihatnya, draf diubah lalu disetujui, dan
// bagian コツ tampil di papan 形, papan bersuara, papan video, dan papan video yang susunannya diatur admin. Komputer dan ponsel sampai 360 px.
// ONLY=board melewati bagian meja, WIDTH=360 hanya satu ukuran layar. Backend: AI_PROVIDER=mock, STUDENT_PORTAL_GATE=false, data scripts.seed. E2E_EMAIL = akun admin. Video dan naskahnya contoh buatan tes.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS;
const SCALE = Number(process.env.SCALE || 1);
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const clip = readFileSync(new URL("./fixtures/sensei.webm", import.meta.url));
const TIP = { id: "Lihat kata sebelum pola ini. Bentuk て langsung menunjuk ke izin, bukan larangan.", en: "Look at the word before the pattern. The て form points to permission, not a ban.", ja: "前の言葉が「て形」かどうかを見ましょう。" };

const cap = (start, text, role = null, extra = {}) => ({ start, end: start + 2, text, tokens: [], big: false, note: false, role, n: null, ai: null, look: null, art: null, ...extra });
const captions = [
  cap(0, "Bolehkah saya ...?", "meaning", { note: true }),
  cap(1, "Pola ini dipakai saat kamu meminta izin.", "text"),
  cap(2, "動詞て形 ＋ もいいですか", "form", { note: true }),
  cap(3, "ここで写真を撮ってもいいですか。", "example"),
  cap(4, "この椅子に座ってもいいですか。", "example"),
];
/** Papan yang susunannya sudah diatur admin memakai kanvas tetap 780 x 320. */
const staged = captions.map((c, i) => (i === 3 ? { ...c, look: { x: 430, y: 200, size: 1, color: null, marks: [] } } : c));
const scene = (kind, extra = {}) => ({ kind, ref: null, focus_option: null, order: [], points: [], say: { id: "Contoh ucapan.", ja: "例です。", en: "An example." }, say_tokens: [], ...extra });
const source = { kind: "grammar", title: "〜てもいいですか", level: "N4", heading: "〜てもいいですか", heading_tokens: [{ s: "〜てもいいですか" }], reading: null, meaning: { id: "Bolehkah saya ...?", en: "May I ...?" }, formation: "動詞て形 + もいいですか", facts: [], text: "", examples: [{ ja: "ここで写真を撮ってもいいですか。", tokens: [], id: "Bolehkah saya memotret di sini?", en: "May I take a photo here?" }], similar: [], questions: [], tip: TIP };
const video = (key, list) => ({ id: "11111111-1111-4111-8111-111111111111", key, title: source.title, lang: "id", source, scenes: [scene("pattern", { start: 0 })], captions: list, width: 470, height: 480, duration: 30, keyed: true, voice: null });
const script = (key) => ({ id: "22222222-2222-4222-8222-222222222222", key, title: source.title, mode: "quick", source, scenes: [scene("pattern"), scene("summary", { points: [{ id: "Dipakai untuk meminta izin.", en: "Used to ask for permission.", ja: "許可をお願いします。" }] })] });

const browser = await chromium.launch();
const errors = [];
const official = { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" };
const student = (n) => ({ email: `kotsu-${n}-${Date.now()}@example.com`, password: "Password123", display_name: "Rizki" });
const open = async (width, height, account, has = null) => {
  const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: SCALE, locale: "id-ID", reducedMotion: "reduce", hasTouch: width < 700, extraHTTPHeaders: { origin: B } });
  await c.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  const auth = await c.request.post(`${B}/api/v1/auth/${account.display_name ? "register" : "login"}`, { data: account });
  if (!auth.ok()) throw new Error(`masuk gagal ${auth.status()}`);
  const p = await c.newPage();
  p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => errors.push(String(e)));
  if (has) {
    const json = (body) => ({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
    const key = (r) => new URL(r.request().url()).searchParams.getAll("key").at(-1);
    await p.route(/\/study\/explainers\?/, (r) => r.fulfill(json(has === "script" ? [script(key(r))] : [])));
    await p.route(/\/study\/explainers\/videos\?/, (r) => r.fulfill(json(has === "script" ? [] : [video(key(r), has === "staged" ? staged : captions)])));
    await p.route(/\/study\/explainers\/version\?/, (r) => r.fulfill(json({ version: "v1" })));
    await p.route(/\/study\/explainers\/videos\/[^/]+\/url/, (r) => r.fulfill(json({ url: `${B}/e2e-sensei.webm`, expires_in: 3600 })));
    await p.route("**/e2e-sensei.webm", (r) => r.fulfill({ status: 200, headers: { "content-type": "video/webm" }, body: clip }));
  }
  const at = (id) => p.getByTestId(id).filter({ visible: true });
  const shot = async (name, fullPage = false) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage }); };
  const flat = async (what) => ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${what}: tanpa geser samping (${width}px)`);
  return { c, p, at, shot, flat };
};
/** Papan kembali ke めあて begitu isi pelajarannya selesai dimuat, jadi langkahnya ditekan lagi sampai isinya tampil. */
const toForm = async (x, want) => {
  for (let i = 0; i < 20; i++) {
    await x.at("board-step-form").click();
    if (await x.at(want).first().waitFor({ timeout: 1500 }).then(() => true, () => false)) return;
  }
  throw new Error(`papan 形 tidak menampilkan ${want}`);
};
/** Bagian コツ terbaca utuh: tidak terpotong tepi papan dan tidak menimpa tulisan lain. */
const clear = (tip) => tip.evaluate((el) => {
  const board = el.closest(".avr-chalk") ?? el.closest(".scr-board");
  const [t, b] = [el.getBoundingClientRect(), board.getBoundingClientRect()];
  const pad = parseFloat(getComputedStyle(board).borderBottomWidth);
  const hits = [...board.querySelectorAll(".exb-show:not(.exb-tip, .is-ghost), .scr-formula, h3")].filter((x) => !el.contains(x) && !x.contains(el)).filter((x) => {
    const r = x.getBoundingClientRect();
    return r.width && r.left < t.right - 1 && r.right > t.left + 1 && r.top < t.bottom - 1 && r.bottom > t.top + 1;
  });
  return { hits: hits.map((x) => `${x.textContent} ${Math.round(x.getBoundingClientRect().bottom - t.top)}px, kanvas ${Math.round((board.querySelector(".exb-frame")?.getBoundingClientRect().bottom ?? 0) - t.top)}px`), inside: t.left >= b.left && t.right <= b.right + 1 && t.top >= b.top && t.bottom <= b.bottom - pad + 1 };
});
const good = async (tip, what) => {
  await tip.waitFor();
  await tip.scrollIntoViewIfNeeded();
  const c = await clear(tip);
  ok(c.inside && !c.hits.length, `${what}: コツ terbaca utuh dan tidak menimpa tulisan lain${c.hits.length ? ` (${c.hits})` : ""}`);
};

/* ---------- 1. Meja コツ ---------- */
let key = "";
if (process.env.ONLY !== "board") {
const admin = await open(1440, 1000, official);
const { p, at, shot, flat } = admin;
const api = (path) => p.evaluate(async (u) => (await fetch(`/api/v1${u}`, { credentials: "same-origin" })).json(), path);
await p.goto(`${B}/course/add-material?section=all`);
await at("tip-open").waitFor();
await shot("1-semua-materi", true);
await at("tip-open").click();
await at("tip-table").waitFor();
const missing = async () => Number(await at("tip-missing").innerText());
const all = await missing();
ok(all > 2, `${all} pola belum punya コツ`);
const pick = p.locator("[data-testid=tip-table] button.is-few").first();
await pick.click();
ok((await missing()) <= all && (await pick.getAttribute("aria-pressed")) === "true", "satu level bisa dipilih");
await pick.click();
await at("tip-count-25").click();
await at("tip-write").click();
await p.waitForSelector("[data-testid=tip-desk][data-working='0'] [data-testid=tip-1]", { timeout: 60000 });
ok((await missing()) === all, "draf belum dihitung tampil ke siswa");
await shot("2-tinjau", true);
const drafts = await api("/admin/pattern-tips/drafts?limit=600");
const first = drafts.items[0];
const shown = (key) => api(`/study/explainers/tips?key=${encodeURIComponent(key)}`);
ok((await shown(first.key)).length === 0, "siswa belum menerima draf");
await at("tip-1-edit").click();
for (const l of ["id", "en", "ja"]) await at(`tip-1-${l}`).fill(TIP[l]);
await at("tip-1-save").click();
await at("tip-1-approve").waitFor();
await at("tip-1-approve").click();
await at("tip-note").waitFor();
ok((await shown(first.key))[0]?.id === TIP.id, "setelah disetujui, コツ yang diubah guru sampai ke siswa");
await p.waitForFunction((n) => Number(document.querySelector("[data-testid=tip-missing]").textContent) === n, all - (first.level ? 1 : 0), { timeout: 10000 });
ok(true, "hitungannya berkurang satu");
await at("tip-show-look").click();
await p.waitForTimeout(500);
ok((await api("/admin/pattern-tips/drafts?show=look&limit=600")).items.every((x) => x.review.state !== "match"), "yang diragukan punya saringannya sendiri");
await at("tip-show-draft").click();
if (drafts.good.length > 1) {
  await at("tip-approve-good").click();
  await at("tip-approve-good-yes").click();
  await p.waitForFunction((n) => Number(document.querySelector("[data-testid=tip-missing]").textContent) < n, all - 1);
  ok(true, "yang lolos pemeriksaan disetujui sekaligus setelah ditanya");
}
// "Pilih semua" (docs/204): sekali centang, satu yang tidak jadi bisa dilepas, lalu disetujui sekaligus. Yang diragukan disebut jumlahnya
const tip = (method, key, id) => p.evaluate(async ([m, k, t]) => (await fetch(`/api/v1/admin/pattern-tips/one${m === "DELETE" ? `?key=${encodeURIComponent(k)}` : ""}`, { method: m, credentials: "same-origin", headers: { "content-type": "application/json" }, body: m === "PUT" ? JSON.stringify({ key: k, content: { id: t, en: t, ja: "" } }) : undefined })).ok, [method, key, id]);
const four = (await api("/admin/pattern-tips/drafts?show=live&limit=600")).items.filter((x) => x.key !== first.key).slice(0, 4);
for (const [i, x] of four.entries()) ok((await tip("DELETE", x.key)) && (await tip("PUT", x.key, i < 3 ? "Lihat bentuk kata sebelum pola ini." : "")), `draf ${x.pattern} disiapkan`);
const three = four.slice(0, 3);
await p.route(/pattern-tips\/drafts/, async (r) => {
  const res = await r.fetch();
  const d = await res.json();
  for (const x of d.items) if (x.key === three[0].key) Object.assign(x, { by_ai: true, review: { state: "differ", problem: "Contoh keraguan." } });
  await r.fulfill({ response: res, json: d });
});
await p.goto(`${B}/course/add-material?section=all&tips=1`);
await at("tip-pick-all").waitFor();
ok(await at("tip-approve-picked").isDisabled(), "belum ada yang dipilih, tombolnya mati");
await at("tip-pick-all").check();
const able = Number((await at("tip-approve-picked").innerText()).match(/\d+/)[0]);
ok(able >= 3 && (await at("tip-pick-all").isChecked()), "sekali centang memilih semua yang bisa disetujui");
await shot("8-pilih-semua-1440");
for (const [w, h] of [[390, 844], [360, 800]]) {
  await p.setViewportSize({ width: w, height: h });
  await at("tip-pick-bar").scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  await flat("Pilih semua");
  await shot(`8-pilih-semua-${w}`);
}
await p.setViewportSize({ width: 1440, height: 1000 });
const now = (await api("/admin/pattern-tips/drafts?limit=600")).items;
const place = (x) => now.findIndex((y) => y.key === x.key) + 1;
const nth = place(three[1]);
ok(await at(`tip-${place(four[3])}-pick`).isDisabled(), "draf yang masih kosong tidak bisa dipilih");
await at(`tip-${nth}-pick`).uncheck();
ok((await at("tip-approve-picked").innerText()).includes(String(able - 1)) && !(await at("tip-pick-all").isChecked()), "satu yang tidak jadi bisa dilepas");
await at("tip-approve-picked").click();
await shot("8-pilih-tanya-1440");
await at("tip-approve-picked-yes").click();
await at("tip-note").waitFor();
ok((await Promise.all(three.map((x) => shown(x.key)))).map((x) => x.length).join() === "1,0,1", "hanya yang dipilih yang sampai ke siswa");
await flat("meja コツ");
for (const [w, h] of [[390, 844], [360, 800]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(400);
  await flat("meja コツ");
  await shot(`3-meja-${w}`, true);
}
await admin.c.close();
key = first.key;
}

/* ---------- 2. Papan yang dilihat siswa ---------- */
if (!key) {
  // ONLY=board: memakai コツ yang sudah disetujui di jalannya tes sebelumnya
  const a = await open(1440, 900, official);
  key = (await (await a.c.request.get(`${B}/api/v1/admin/pattern-tips/drafts?show=live&limit=600`)).json()).items.find((x) => x.level).key;
  await a.c.close();
}
const id = key.split(":")[1];
const sizes = [[1440, 900], [1280, 720], [390, 844], [360, 800]].filter(([w]) => !process.env.WIDTH || w === Number(process.env.WIDTH));
for (const [w, h] of sizes) {
  const s = await open(w, h, student(w));
  await s.p.goto(`${B}/grammar/learn?view=class&tab=board&step=form&point=${id}`);
  await s.at("virtual-classroom").waitFor();
  await toForm(s, "board-tip");
  // Pola yang terbuka bisa bukan pola pertama, tetapi コツ-nya harus sama dengan yang disetujui untuk pola itu
  await s.at("board-tip").first().waitFor();
  await s.p.waitForTimeout(500);
  await good(s.at("board-tip").first(), `papan 形 ${w}px`);
  await s.flat("papan 形");
  await s.shot(`4-papan-${w}`);
  await s.c.close();
  for (const has of ["script", "video", "staged"]) {
    const v = await open(w, h, student(`${has}${w}`), has);
    await v.p.goto(`${B}/grammar/learn?view=class&tab=board&step=form&point=${id}`);
    await v.at("virtual-classroom").waitFor();
    await toForm(v, has === "script" ? "smart-board-part-2" : "board-tip");
    if (has === "script") await v.at("smart-board-part-2").click();
    await v.at("board-tip").first().waitFor();
    await v.p.waitForTimeout(600);
    await good(v.at("board-tip").first(), `Smartboard ${has} ${w}px`);
    if (w !== 1280) await v.shot(`5-smartboard-${has}-${w}`);
    await v.p.goto(`${B}/grammar/learn?view=class&tab=explain&point=${id}`);
    await v.at(has === "script" ? "explainer-player" : "explainer-video-player").waitFor();
    await v.p.waitForTimeout(700);
    if (has !== "script") {
      await good(v.at("board-tip").first(), `Pembahasan ${has} ${w}px`);
      await v.shot(`6-pembahasan-${has}-${w}`);
    } else ok((await v.at("board-tip").count()) === 0, `papan bersuara ${w}px: コツ menunggu bagian まとめ`);
    await v.flat(`Pembahasan ${has}`);
    await v.c.close();
  }
}
ok(!errors.length, `tanpa galat halaman ${errors.join(" | ")}`);
await browser.close();
console.log("SELESAI");
