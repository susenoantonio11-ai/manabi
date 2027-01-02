// E2E docs/149: tulisan papan muat satu layar dan bisa diperbesar, tombol pemutar Pembahasan di dalam layar yang hilang saat Sensei
// berbicara, dan edit papan dari Smart Classroom khusus akun official. Video dan naskahnya contoh buatan tes (route), papan pelajaran
// yang disimpan benar-benar lewat server lalu dikembalikan. Butuh backend STUDENT_PORTAL_GATE=false.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS;
const SCALE = Number(process.env.SCALE || 1);
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const whole = readFileSync(new URL("./fixtures/sensei.webm", import.meta.url));
/** Rekaman yang gambarnya kosong 1,76 detik pertama padahal suaranya sudah berbunyi (docs/247). */
const blankLead = readFileSync(new URL("./fixtures/sensei-blank.webm", import.meta.url));

const FORM = "動詞: bentuk biasa + んです い形容詞: bentuk biasa + んです な形容詞: 〜な + んです 名詞: 〜な + んです";
const cap = (start, text, role = null, extra = {}) => ({ start, end: start + 2, text, tokens: [], big: false, note: false, role, n: null, ai: null, look: null, art: null, ...extra });
const captions = [
  cap(0, "Halo semuanya, hari ini kita belajar pola untuk meminta izin."),
  cap(2, "Bolehkah saya ...?", "meaning", { note: true }),
  cap(3, "Pola ini dipakai saat kamu meminta izin.", "text"),
  cap(5, "動詞て形 ＋ もいいですか", "form", { note: true }),
  cap(7, "1グループ：使う → 使って", "group", { note: true }),
  cap(8, "2グループ：食べる → 食べて", "group", { note: true }),
  cap(10, "ここで写真を撮ってもいいですか。", "example"),
  cap(13, "この椅子に座ってもいいですか。", "example"),
];
const scene = (kind, start) => ({ kind, start, ref: null, focus_option: null, order: [], points: [], say: { id: "", ja: "", en: "" }, say_tokens: [] });
const source = { kind: "grammar", title: "〜てもいいですか", level: "N4", heading: "〜てもいいですか", heading_tokens: [{ s: "〜てもいいですか" }], reading: null, meaning: { id: "Bolehkah saya ...?", en: "May I ...?" }, formation: null, facts: [], text: "", examples: [{ ja: "ここで写真を撮ってもいいですか。", tokens: [], id: "Bolehkah saya memotret di sini?", en: "May I take a photo here?" }], similar: [], questions: [] };
const now = new Date().toISOString();

const browser = await chromium.launch();
const errors = [];
const official = { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" };
const student = { email: `papan-${Date.now()}@example.com`, password: "Password123", display_name: "Rizki" };
/** with: video, script, atau keduanya. Semua halaman berbagi isi papan video yang sama, seperti di server. */
let live = structuredClone(captions);
let stamp = 1;
/** Ukuran dan badan yang terekam, diganti per halaman lewat x di open(). */
const video = (key, shape = {}) => ({ id: "11111111-1111-4111-8111-111111111111", key, title: source.title, lang: "id", source, scenes: [scene("pattern", 0), scene("example", 9)], captions: live, width: 470, height: 480, duration: 30, keyed: true, voice: null, framing: "bust", ...shape });
const script = (key) => ({ id: "22222222-2222-4222-8222-222222222222", key, title: source.title, mode: "quick", source, scenes: [scene("pattern"), scene("example")].map((s, i) => ({ ...s, start: undefined, ref: i ? 1 : null, say: { id: i ? "Contohnya, bolehkah saya memotret di sini?" : "Pola ini dipakai untuk meminta izin.", ja: i ? "ここで写真を撮ってもいいですか。" : "許可をお願いするときに使います。", en: "This pattern asks for permission." } })) });
const open = async (width, height, account, has = "none", { shape = {}, slow = 0, clip = whole } = {}) => {
  const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: SCALE, locale: "id-ID", reducedMotion: "reduce", hasTouch: width < 700, extraHTTPHeaders: { origin: B } });
  await c.addInitScript(() => { if (!localStorage.getItem("manabi.locale")) localStorage.setItem("manabi.locale", "id"); });
  const auth = await c.request.post(`${B}/api/v1/auth/${account.display_name && !account.made ? "register" : "login"}`, { data: account });
  if (!auth.ok()) throw new Error(`masuk gagal ${auth.status()}`);
  account.made = true;
  const p = await c.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  const json = (body) => ({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  await p.route(/\/api\/v1\/grammar\/[0-9a-f-]{36}$/, async (r) => {
    const res = await r.fetch();
    await r.fulfill({ response: res, json: { ...(await res.json()), formation: FORM } });
  });
  if (has !== "none") {
    const key = (r) => new URL(r.request().url()).searchParams.getAll("key").at(-1);
    await p.route(/\/study\/explainers\?/, (r) => r.fulfill(json(has === "video" ? [] : [script(key(r))])));
    await p.route(/\/study\/explainers\/videos\?/, (r) => r.fulfill(json(has === "script" ? [] : [video(key(r), shape)])));
    await p.route(/\/study\/explainers\/version\?/, (r) => r.fulfill(json({ version: `v${stamp}` })));
    await p.route(/\/study\/explainers\/videos\/[^/]+\/url/, (r) => r.fulfill(json({ url: `${B}/e2e-sensei.webm`, expires_in: 3600 })));
    await p.route("**/e2e-sensei.webm", async (r) => {
      if (slow) await new Promise((d) => setTimeout(d, slow));
      const range = /bytes=(\d+)-(\d*)/.exec(r.request().headers().range ?? "");
      const from = range ? Number(range[1]) : 0;
      const to = range?.[2] ? Number(range[2]) : clip.length - 1;
      return r.fulfill({ status: range ? 206 : 200, headers: { "content-type": "video/webm", "accept-ranges": "bytes", "access-control-allow-origin": "*", ...(range ? { "content-range": `bytes ${from}-${to}/${clip.length}` } : {}) }, body: clip.subarray(from, to + 1) });
    });
    await p.route(/\/admin\/explainer-videos\/1111/, async (r) => {
      if (r.request().method() === "PATCH") {
        const body = r.request().postDataJSON();
        if (body.publish !== false) throw new Error("video tidak boleh ditayangkan dari sini");
        live = body.captions.map((x) => ({ tokens: [], big: false, ...x }));
        stamp++;
      }
      await r.fulfill(json({ ...video("grammar:x"), maker: null, gestures: null, board: null, assistant: null, spoken: { origin: null, exact: false, title: "", score: null, waiting: false, changed: [], lines: [] }, status: "approved", filename: "a.mp4", size_bytes: 1, progress: 100, ahead: null, error: null, issues: [], stale: false, script: [], heard: [], match: [], parent_id: null, refreshing: false, version: stamp, material: null, material_program: "jlpt", fixes: [], created_at: now }));
    });
  }
  const at = (id) => p.getByTestId(id).filter({ visible: true });
  const go = async (path) => { await p.goto(B + path); await at("virtual-classroom").waitFor(); await p.waitForTimeout(700); };
  const shot = async (name) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png` }); };
  const flat = async (what) => ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${what}: tanpa geser samping (${width}px)`);
  return { p, at, go, shot, flat, width };
};
const BOARD = `/grammar/learn?view=class&tab=board&step=form`;
const EXPLAIN = `/grammar/learn?view=class&tab=explain`;
// Klik pertama bisa jatuh sebelum halamannya siap, jadi diulang sampai rumusnya tampil
const toForm = async ({ at }) => {
  for (let i = 0; ; i++) {
    await at("board-step-form").click();
    try { return await at("board-formula").first().waitFor({ timeout: 4000 }); } catch (e) { if (i === 4) throw e; }
  }
};
const text = (l) => l.evaluate((e) => { const c = e.cloneNode(true); c.querySelectorAll("rt, rp").forEach((x) => x.remove()); return c.textContent; });

/* ---------- 1. Tulisan papan ---------- */
const boards = async () => {
  for (const [w, h] of [[1440, 900], [1280, 720], [390, 844], [360, 800]]) {
    const s = await open(w, h, w === 1440 ? official : { ...student, email: `p${w}-${student.email}` });
    const { p, at, go, shot, flat } = s;
    await go(BOARD);
    await toForm(s);
    await p.waitForTimeout(500);
    ok((await at("board-formula").count()) === 4, `rumus empat jenis kata menjadi empat baris (${w}px)`);
    const fit = () => at("board-fit").evaluate((e) => ({ h: e.scrollHeight - e.clientHeight, w: e.scrollWidth - e.clientWidth, size: e.querySelector(".scr-big").getBoundingClientRect().height }));
    const first = await fit();
    ok(first.h <= 1 && first.w <= 1, `tulisan papan muat satu layar, tidak ada yang hilang (${w}px)`);
    await flat("papan");
    await shot(`papan-${w}`);
    for (let i = 0; i < 3; i++) await at("board-zoom-in").click();
    const big = await fit();
    ok(big.size > first.size * 1.2 && (await text(at("board-zoom-value"))) === "130%", `tombol + membesarkan tulisan (${w}px)`);
    await flat("papan 130%");
    await shot(`papan-${w}-130`);
    await go(BOARD);
    await toForm(s);
    ok((await text(at("board-zoom-value"))) === "130%", `ukuran tulisan diingat (${w}px)`);
    for (let i = 0; i < 5; i++) await at("board-zoom-out").click();
    ok((await fit()).size < first.size, `tombol − mengecilkan tulisan (${w}px)`);
    await at("board-zoom-value").click();
    ok((await text(at("board-zoom-value"))) === "100%", `ketuk angkanya untuk kembali ke 100% (${w}px)`);
    if (w > 820)
      for (const path of ["/kanji/learn", "/vocabulary/learn", "/practice/reading/class", "/practice/choukai/learning/class", "/course/introduce-to-japanese/class"]) {
        await go(`${path}?view=class&tab=board`);
        await at("board-step-form").click();
        await at("board-zoom").waitFor();
        await p.waitForTimeout(900);
        const over = await p.evaluate(() => [document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth]);
        ok(over[0] <= 1 && over[1] <= 0, `papan interaktif ${path} tetap satu layar (${w}px)`);
      }
    await p.context().close();
  }
};

/* ---------- 2. Pemutar ---------- */
const player = async (w, h, has) => {
  const s = await open(w, h, { ...student, email: `v${w}${has}-${student.email}` }, has);
  const { p, at, go, shot, flat } = s;
  const phone = w < 700;
  // Papan bersuara memakai ruang terang (docs/240): di komputer tombolnya di dinding layar dan tidak pernah hilang
  const wall = has === "script" && !phone;
  const name = `${has} ${w}px`;
  const id = has === "video" ? "explainer-video-player" : "explainer-player";
  await go(EXPLAIN);
  await at(id).waitFor();
  await p.waitForTimeout(700);
  const box = await p.evaluate(() => {
    const r = (q) => document.querySelector(q).getBoundingClientRect();
    const s = r("[data-testid=explainer-screen]"), c = r("[data-testid=explainer-controls]");
    return { left: s.left, right: innerWidth - s.right, inside: c.top >= s.top && c.bottom <= s.bottom + 1, foot: document.querySelectorAll(".scr-foot").length };
  });
  ok(box.right === 0 && (!phone || box.left === 0) && box.inside, `${name}: papan sampai tepi, tombol di dalam layar`);
  ok(box.foot === 1 && /AI/.test(await p.locator(".pls-foot").innerText()), `${name}: keterangan AI dan sumber suara di garis bawah`);
  ok((await at("board-edit").count()) === 0, `${name}: siswa tidak melihat tombol edit papan`);
  await flat(name);
  if (has === "script") {
    const look = await p.evaluate(() => {
      const s = document.querySelector("[data-testid=explainer-screen]");
      const bg = (x) => getComputedStyle(s, x).backgroundImage;
      const paper = getComputedStyle(s.querySelector(".exb"));
      return { room: /room-4/.test(bg("::before")), desk: /desk-4/.test(bg("::after")), sensei: s.querySelectorAll(".exp-figure, .exp-sensei, video").length, green: paper.backgroundImage !== "none" };
    });
    ok(look.room && look.desk && look.sensei === 0 && !look.green, `${name}: ruang terang yang sama dengan video, tanpa Sensei dan tanpa papan hijau ${JSON.stringify(look)}`);
    ok((await p.locator("[data-testid^=wall-part-]").count()) === 2, `${name}: bagian pembahasan ada di Alur`);
  }
  await shot(`${has}-${w}-awal`);
  ok((await p.locator(`[data-testid=${id}] svg.lucide-play`).count()) === 1 && (await at("explainer-play").evaluate((e) => !!e.closest(".pls-bar"))), `${name}: hanya ada satu tombol putar, di baris bawah (docs/218)`);
  await at("explainer-play").click();
  await p.waitForFunction((x) => document.querySelector(`[data-testid=${x}]`).dataset.playing === "true", id);
  const state = () => p.locator("[data-testid=explainer-screen]").getAttribute("data-controls");
  if (wall) ok((await at("wall-live").getAttribute("data-on")) === "true" && (await state()) === "on", `${name}: LIVE menyala selama dibacakan, tombol tetap di dinding`);
  else {
    await p.waitForFunction(() => document.querySelector("[data-testid=explainer-screen]").dataset.controls === "off", null, { timeout: 6000 });
    ok((await p.locator(".pls-bar").evaluate((e) => new Promise((d) => setTimeout(() => d(getComputedStyle(e).opacity), 300)))) === "0" && (await p.locator(".scr-room").getAttribute("data-quiet")) !== null, `${name}: tombol dan foto chat hilang selama Sensei berbicara`);
  }
  await shot(`${has}-${w}-berjalan`);
  // Sapaan Sensei (docs/199) menunggu videonya selesai. Naskah contoh terlalu pendek untuk diperiksa.
  if (has === "video") {
    await p.waitForTimeout(6000);
    ok((await at(id).getAttribute("data-playing")) === "true" && (await p.getByTestId("sensei-greeting").count()) === 0, `${name}: Sensei tidak menyapa selama pembahasan diputar`);
  }
  const scr = await at("explainer-screen").boundingBox();
  const spot = [scr.x + scr.width * 0.4, scr.y + 60];
  if (phone) await p.touchscreen.tap(...spot);
  else { await p.mouse.move(...spot); await p.mouse.move(spot[0] + 5, spot[1] + 5); }
  await p.waitForTimeout(100);
  ok((await state()) === "on", `${name}: tombol muncul lagi saat ${phone ? "layar diketuk" : "kursor digerakkan"}`);
  await at("explainer-play").click();
  await p.waitForTimeout(3200);
  ok((await state()) === "on", `${name}: tombol tetap tampil saat dijeda`);
  if ((await at("explainer-caption").count()) === 0) await at("explainer-cc").click();
  await p.waitForTimeout(300);
  const clear = await p.evaluate(() => {
    const r = (q) => document.querySelector(q)?.getBoundingClientRect();
    const c = r("[data-testid=explainer-caption]"), t = r("[data-testid=explainer-track]"), bar = r("[data-testid=explainer-controls]"), f = r(".exp-figure");
    const items = [...document.querySelectorAll(".exp-screen .exb-sheet span.exb-show")].map((e) => e.getBoundingClientRect());
    const hit = (a, b) => a.left < b.right - 2 && a.right > b.left + 2 && a.top < b.bottom - 2 && a.bottom > b.top + 2;
    return { caption: (c.bottom <= t.top + 2 || c.top >= bar.bottom - 2) && c.left >= 0 && c.right <= innerWidth, figure: !f || !items.some((i) => hit(i, f)), under: !items.some((i) => i.bottom > t.top + 2) };
  });
  ok(clear.caption && clear.figure && clear.under, `${name}: teks ucapan, tulisan papan, Sensei, dan tombol tidak bertumpuk ${JSON.stringify(clear)}`);
  await shot(`${has}-${w}-jeda`);
  await at("explainer-gear").click();
  const menu = await at("explainer-menu").boundingBox();
  const frame = await at("explainer-screen").boundingBox();
  ok(menu.y >= frame.y && menu.x >= 0 && menu.x + menu.width <= w, `${name}: menu roda gigi muat di layar`);
  for (const row of ["lang", "subtitle", "speed", ...(has === "video" ? ["voice"] : [])]) ok(await at(`explainer-menu-${row}`).isVisible(), `${name}: menu berisi ${row}`);
  await shot(`${has}-${w}-menu`);
  await at("explainer-menu-speed").click();
  await at("explainer-speed-1.2").click();
  ok((await at("explainer-speed-1.2").getAttribute("aria-checked")) === "true", `${name}: kecepatan dipilih dari menu`);
  await p.keyboard.press("Escape");
  ok((await at("explainer-menu").count()) === 0, `${name}: Esc menutup menu`);
  await at("explainer-full").click();
  await p.waitForTimeout(500);
  const full = await at("explainer-screen").boundingBox();
  ok(full.x === 0 && full.y === 0 && full.width >= w, `${name}: layar penuh`);
  await at("explainer-full").click();
  await flat(name);
  await p.context().close();
};

/* ---------- Ruang sebelum videonya dimuat (docs/238) ---------- */
const room = async (w, h) => {
  // Videonya sengaja lambat: yang diperiksa adalah setiap bingkai layar sejak halaman dibuka
  const cases = [
    ["seluruh badan", { width: 800, height: 958, framing: "full" }, "new"],
    ["belum terbaca server", { width: 800, height: 958, framing: null }, "new"],
    ["video lama setengah badan", { framing: "bust" }, "old"],
  ];
  await Promise.all(cases.map(async ([label, shape, want]) => {
    const s = await open(w, h, { ...student, email: `r${w}${want}${shape.framing}-${student.email}` }, "video", { shape, slow: 4000 });
    await s.p.addInitScript(() => {
      const seen = (window.__rooms = new Set());
      const look = () => {
        for (const e of document.querySelectorAll(".exp-screen.is-video")) {
          const board = e.querySelector(".exb");
          if (!board?.offsetWidth) continue;
          const sensei = e.querySelector(".exp-sensei");
          const old = getComputedStyle(board).backgroundImage.includes("surface") || (sensei && getComputedStyle(sensei).display !== "none");
          seen.add(old ? "old" : "new");
        }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await s.go(EXPLAIN);
    await s.at("explainer-video-player").waitFor();
    await s.p.waitForTimeout(800);
    await s.shot(`ruang-${w}-${shape.framing}-menunggu`);
    const before = await s.p.evaluate(() => [...window.__rooms]);
    ok(before.join() === want && !(await s.p.locator(".exp-figure").first().getAttribute("data-shown") === "true"), `${label} ${w}px: ${want === "new" ? "ruang terang" : "papan lama"} tampil sejak awal, sebelum videonya dimuat (${before})`);
    await s.p.locator('.exp-figure[data-shown="true"]').waitFor({ state: "attached", timeout: 15000 });
    await s.p.waitForTimeout(500);
    if (shape.framing) ok((await s.p.evaluate(() => [...window.__rooms].join())) === want, `${label} ${w}px: ruangnya tidak berganti setelah video dimuat`);
    else ok((await s.p.evaluate(() => document.querySelector("[data-testid=explainer-body]").dataset.full)) === undefined, `${label} ${w}px: yang terukur setengah badan kembali ke papan lama`);
    await s.shot(`ruang-${w}-${shape.framing}-siap`);
    await s.p.context().close();
  }));
};

/* ---------- 3. Edit papan ---------- */
const edit = async () => {
  const s = await open(1440, 900, official);
  const { p, at, go, shot } = s;
  const list = await (await p.request.get(`${B}/api/v1/grammar?level=5`)).json();
  const lesson = `${BOARD}&point=${list[0].id}`;
  await go(lesson);
  await toForm(s);
  const viewer = await open(390, 844, { ...student, email: `lihat-${student.email}` });
  await viewer.go(lesson);
  await toForm(viewer);
  ok((await viewer.at("board-edit").count()) === 0, "tombol edit papan tidak ada untuk siswa");
  const asked = p.waitForRequest((r) => r.method() === "PUT" && r.url().includes("/admin/explainers/boards"));
  await at("board-edit").click();
  await at("room-board-edit").waitFor();
  await at("exb-item").first().waitFor();
  await shot("edit-papan");
  await at("exb-item").first().click();
  const words = `Arti baru ${Date.now()}`;
  await at("exb-write").fill(words);
  await at("room-board-close").click();
  ok(await at("room-board-message").isVisible(), "perubahan yang belum disimpan tidak hilang diam-diam");
  await at("exw-save").click();
  const { key } = (await asked).postDataJSON();
  await at("room-board-edit").waitFor({ state: "detached" });
  await p.waitForFunction((x) => document.querySelector("[data-testid=class-board]").textContent.includes(x), words, { timeout: 3000 });
  ok(true, "papan di Smart Classroom langsung berubah setelah disimpan");
  await p.waitForTimeout(400);
  ok(await p.locator(".scr-framed .exb").evaluate((e) => e.scrollHeight <= e.clientHeight + 1 && e.getBoundingClientRect().bottom <= innerHeight), "papan yang disusun muat satu layar");
  await shot("edit-hasil");
  await viewer.p.waitForFunction((x) => document.querySelector("[data-testid=class-board]").textContent.includes(x), words, { timeout: 15000 });
  ok(true, "siswa yang sedang membuka kelas mendapat papan baru tanpa memuat ulang");
  await viewer.flat("papan yang disusun");
  await viewer.shot("edit-siswa-390");
  ok((await viewer.p.request.put(`${B}/api/v1/admin/explainers/boards`, { data: { key, captions: [cap(0, "x", "meaning")] } })).status() === 403, "server menolak siswa yang mencoba menyimpan papan");
  const before = await p.locator(".exb-sheet").first().evaluate((e) => e.getBoundingClientRect().height);
  await at("board-zoom-in").click(); await at("board-zoom-in").click();
  await p.waitForTimeout(200);
  ok((await p.locator(".exb-sheet").first().evaluate((e) => e.getBoundingClientRect().height)) > before * 1.05, "tombol + juga membesarkan papan yang disusun");
  await at("board-edit").click();
  await at("room-board-reset").click();
  await at("room-board-reset").click();
  await at("room-board-edit").waitFor({ state: "detached" });
  await at("board-formula").first().waitFor();
  ok(true, "papan awal bisa dikembalikan");
  await viewer.p.context().close();
  await p.context().close();

  const v = await open(1440, 900, official, "video");
  await v.go(EXPLAIN);
  await v.at("board-edit").click();
  await v.at("exb-item").first().waitFor();
  await v.p.waitForTimeout(600);
  await v.shot("edit-video");
  await v.at("exb-item").first().click();
  await v.at("exb-write").fill(words);
  await v.at("exw-save").click();
  await v.at("room-board-edit").waitFor({ state: "detached" });
  await v.p.waitForFunction((x) => document.querySelector("[data-testid=explainer-board]").textContent.includes(x), words, { timeout: 3000 });
  ok(true, "papan video diubah dari tab Pembahasan dan langsung terlihat");
  await v.p.context().close();

  const m = await open(390, 844, official);
  await m.go(lesson);
  await toForm(m);
  await m.at("board-edit").click();
  await m.at("exb-item").first().waitFor();
  await m.flat("edit papan");
  await m.shot("edit-390");
  await m.p.context().close();
};

/* ---------- Papan bersuara di Tambah Materi (docs/240): ruang dan tombol yang sama dengan ruang kelas ---------- */
const desk = async () => {
  for (const [w, h] of [[1440, 900], [390, 844], [360, 800]]) {
    const { p, at, flat } = await open(w, h, official);
    const list = await (await p.request.get(`${B}/api/v1/grammar`)).json();
    const key = `grammar:${list[0].id}`;
    const mine = async () => (await p.request.get(`${B}/api/v1/admin/explainers?key=${encodeURIComponent(key)}`)).json();
    if (!(await mine()).length) await p.request.post(`${B}/api/v1/admin/explainers`, { data: { key, modes: ["quick"] } });
    for (let i = 0; i < 40 && !(await mine()).some((x) => x.scenes); i++) await p.waitForTimeout(500);
    await p.goto(`${B}/course/add-material?section=explainer`);
    await at("exs-open").first().click();
    await at("explainer-player").waitFor();
    await at("explainer-screen").scrollIntoViewIfNeeded();
    await p.waitForTimeout(900);
    const parts = p.locator("[data-testid^=wall-part-]");
    const n = await parts.count();
    for (let i = 0; i < n; i++) {
      await parts.nth(i).click();
      await p.waitForTimeout(250);
      const r = await p.evaluate(() => {
        const s = document.querySelector("[data-testid=explainer-screen]"), b = s.querySelector(".exb"), a = s.getBoundingClientRect(), c = b.getBoundingClientRect(), q = s.querySelector("[data-testid=explainer-controls]").getBoundingClientRect();
        return { room: /room-4/.test(getComputedStyle(s, "::before").backgroundImage), sensei: s.querySelectorAll(".exp-figure, .exp-sensei, video").length, in: c.left >= a.left && c.right <= a.right && c.bottom <= a.bottom, bar: q.bottom <= a.bottom + 1 && q.right <= a.right + 1, over: Math.max(b.scrollWidth - b.clientWidth, b.scrollHeight - b.clientHeight), caption: s.querySelector("[data-testid=explainer-caption]")?.getBoundingClientRect().bottom <= a.bottom + 1 };
      });
      if (!(r.room && !r.sensei && r.in && r.bar && r.caption && r.over <= 1)) throw new Error(`Tambah Materi ${w}px bagian ${i + 1}: ${JSON.stringify(r)}`);
      if (SHOTS && i < 6) await at("explainer-player").screenshot({ path: `${SHOTS}/meja-${w}-${i + 1}.png` });
    }
    ok(n > 1, `Tambah Materi: papan bersuara di ruang terang tanpa Sensei, ${n} bagian muat (${w}px)`);
    await flat("Tambah Materi");
    await p.context().close();
  }
};

/* ---------- Rekaman yang awalnya kosong: Sensei tetap terlihat sebelum dan saat mulai diputar (docs/247) ---------- */
const blank = async () => {
  for (const [w, h] of [[1440, 900], [360, 800]]) {
    const { p, at, go } = await open(w, h, student, "video", { clip: blankLead, shape: { framing: "full" } });
    const list = await (await p.request.get(`${B}/api/v1/grammar?level=5`)).json();
    await go(`${BOARD}&point=${list[0].id}`);
    await at("virtual-tab-explain").filter({ visible: true }).first().click();
    await p.locator('.exp-figure[data-shown="true"]').waitFor({ timeout: 15000 });
    /** Gambar figur berubah bila kanvasnya disembunyikan = Senseinya memang terlihat. */
    const seen = async () => {
      const box = await at("explainer-video-canvas").boundingBox();
      const view = { x: Math.max(0, box.x + box.width * 0.35), y: Math.max(0, box.y + box.height * 0.1), width: box.width * 0.3, height: box.height * 0.3 };
      const on = await p.screenshot({ clip: view });
      await p.evaluate(() => { document.querySelector(".exp-body canvas").style.visibility = "hidden"; });
      const off = await p.screenshot({ clip: view });
      await p.evaluate(() => { document.querySelector(".exp-body canvas").style.visibility = ""; });
      return !on.equals(off);
    };
    ok((await at("explainer-video").evaluate((v) => v.currentTime)) === 0 && (await seen()), `rekaman yang awalnya kosong: Sensei terlihat sebelum diputar (${w}px)`);
    await at("explainer-video").evaluate(async (v) => { await v.play(); await new Promise((d) => setTimeout(d, 500)); v.pause(); });
    const t = await at("explainer-video").evaluate((v) => v.currentTime);
    ok(t > 0 && t < 1.76 && (await seen()), `rekaman yang awalnya kosong: Sensei tidak hilang saat mulai diputar (${w}px)`);
    await p.context().close();
  }
};

const jobs = { blank, desk, boards, room: () => room(1440, 900), roomPhone: () => room(360, 800), video: () => player(1440, 900, "video"), phone: async () => { await player(390, 844, "video"); await player(360, 800, "script"); }, laptop: () => player(1280, 720, "video"), script: () => player(1440, 900, "script"), edit };
const only = process.env.ONLY?.split(",");
await Promise.all(Object.entries(jobs).filter(([k]) => !only || only.includes(k)).map(([, f]) => f()));
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
console.log("Layar Pembahasan, ukuran tulisan, dan edit papan lolos");
