// E2E ruang Smart Classroom selebar layar (docs/148): baris atas, panel kategori, papan tanpa kotak luar dan kayu hanya di bawah,
// chat mengambang (geser, kecilkan, layar penuh), di enam kelas, sampai 360 px. Butuh backend STUDENT_PORTAL_GATE=false.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch();
const errors = [];
const open = async (width, height, account) => {
  const c = await browser.newContext({ viewport: { width, height }, locale: "id-ID", reducedMotion: "reduce", hasTouch: width < 700, extraHTTPHeaders: { origin: B } });
  await c.addInitScript(() => { if (!localStorage.getItem("manabi.locale")) localStorage.setItem("manabi.locale", "id"); });
  ok((await c.request.post(`${B}/api/v1/auth/${account.display_name ? "register" : "login"}`, { data: account })).ok(), `akun ${account.display_name ? "siswa" : "official"} masuk (${width}px)`);
  const p = await c.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  const at = (id) => p.getByTestId(id).filter({ visible: true });
  const go = async (path) => { await p.goto(B + path); await at("virtual-classroom").waitFor(); await p.waitForTimeout(600); };
  return { p, at, go };
};
const official = { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" };
const student = { email: `ruang-${Date.now()}@example.com`, password: "Password123", display_name: "Rizki" };
const ROOMS = [["grammar", "/grammar/learn"], ["vocabulary", "/vocabulary/learn"], ["kanji", "/kanji/learn"], ["reading", "/practice/reading/class"], ["choukai", "/practice/choukai/learning/class"], ["intro", "/course/introduce-to-japanese/class"]];
const room = (path) => `${path}?view=class&tab=board`;

/* ---------- Komputer ---------- */
{
  const { p, at, go } = await open(1440, 900, official);
  await go(room("/grammar/learn"));
  await at("board-heading").waitFor();
  const look = await p.evaluate(() => {
    const cs = (s) => getComputedStyle(document.querySelector(s));
    const r = (s) => document.querySelector(s).getBoundingClientRect();
    const board = cs(".scr-room .avr-chalk");
    return {
      box: cs(".scr-room").borderTopWidth, left: r(".scr-room").left, right: innerWidth - r(".scr-room .avr-chalk").right,
      wood: [board.borderTopWidth, board.borderLeftWidth, board.borderRightWidth, board.borderBottomWidth].join(),
      title: cs("[data-testid=board-heading]").color, mean: cs(".scr-mean").color,
      steps: [...document.querySelectorAll(".scr-steps button:not(.scr-go)")].map((b) => b.innerText.trim()).join(),
      row: { board: r(".scr-boards").toJSON(), h: r(".scr-steps").height, bg: cs(".scr-steps").backgroundColor, x: r(".scr-steps").x, w: r(".scr-steps").width, go: cs(".scr-steps .scr-go").backgroundColor, goRight: r(".scr-steps .scr-go").right, next: document.querySelectorAll(".scr-boardbar [data-testid=board-next]").length, on: cs(".scr-steps [aria-pressed=true]").backgroundColor }, scroll: document.documentElement.scrollHeight - innerHeight,
    };
  });
  ok(look.box === "0px" && look.left === 0 && look.right === 0, "ruang dan papan sampai tepi layar, tanpa kotak luar");
  ok(look.wood === "0px,0px,0px,14px", "kayu hanya di bawah papan");
  ok(look.title === "rgb(255, 226, 122)" && look.mean === "rgb(251, 250, 244)", "judul pola kuning, artinya putih");
  ok(look.steps === "めあて,形,場面,練習,まとめ", "lima langkah hanya bahasa Jepang");
  // Baris langkah kuning beranda dari ujung ke ujung, sekitar 1 cm, satu tombol lanjut merah di kanan (docs/175)
  ok(look.row.h >= 38 && look.row.h <= 44, `baris langkah sekitar 1 cm (${look.row.h}px)`);
  ok(look.row.bg === "rgb(255, 212, 94)" && look.row.on === "rgba(0, 0, 0, 0)", "baris langkah kuning beranda, langkah yang dibuka tidak berkotak");
  ok(Math.abs(look.row.x - look.row.board.x) <= 1 && Math.abs(look.row.w - look.row.board.width) <= 1 && Math.abs(look.row.goRight - 1440) <= 1, "baris langkah dari tepi kiri papan sampai tepi kanan layar");
  ok(look.row.go === "rgb(199, 25, 37)" && look.row.next === 0, "tombol lanjut merah ada di baris langkah, tidak lagi di papan");
  ok(look.scroll <= 0, "ruang tepat satu layar");
  ok((await p.locator(".scr-boardbar > button:not([data-testid=board-edit])").count()) === 0 && (await at("board-zoom").isVisible()), "papan tanpa tombol Dengar, dengan tombol + dan −");
  ok((await p.locator(".scr-side button").count()) === 4 && (await p.locator(".scr-side [data-testid=class-tool-note]").count()) === 1 && (await p.locator(".scr-side [data-testid=class-tool-chat]").count()) === 0, "baris atas berisi Peserta, Kamus, Tugas, Catat, tanpa ikon Chat");
  ok(await at("class-add-material").isVisible(), "Tambah Materi tampil untuk akun official");
  await at("board-step-form").click();
  await p.waitForTimeout(300);
  ok((await p.evaluate(() => document.documentElement.scrollHeight - innerHeight)) <= 0, "langkah 形 tetap satu layar");
  // Hijau papan sampai ke atas dan coret bebas ada di Catatan (docs/155)
  const gap = () => p.evaluate(() => document.querySelector(".scr-room .avr-chalk").getBoundingClientRect().top - document.querySelector(".scr-bar").getBoundingClientRect().bottom);
  ok(Math.abs(await gap()) < 1 && (await p.locator(".scr-modes").count()) === 0, "papan 形 tepat di bawah baris atas, tanpa pita hijau polos");
  await at("virtual-tab-notes").click();
  await at("note-drawing").waitFor();
  const inked = (id = "note-drawing") => p.getByTestId(id).evaluate((c) => c.getContext("2d").getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 0));
  const put = () => p.waitForResponse((r) => r.url().includes("/study/notes") && r.request().method() === "PUT");
  if (await inked()) await Promise.all([put(), at("note-drawing-clear").click()]);
  await at("note-drawing").scrollIntoViewIfNeeded();
  const area = await at("note-drawing").boundingBox();
  let sent = put();
  await p.mouse.move(area.x + 80, area.y + 60);
  await p.mouse.down();
  await p.mouse.move(area.x + 240, area.y + 120, { steps: 8 });
  await p.mouse.up();
  ok((await sent).ok(), "coretan tersimpan di catatan");
  await p.reload();
  await at("virtual-tab-notes").click();
  await at("note-drawing").waitFor();
  await p.waitForTimeout(800);
  ok(await inked(), "coretan muncul lagi setelah halaman dimuat ulang");
  sent = put();
  await at("note-drawing-clear").click();
  ok((await sent).ok() && !(await inked()), "Bersihkan menghapus coretan, juga di server");
  await at("virtual-tab-board").click();
  await at("class-board").waitFor();
  await p.waitForTimeout(300);

  // Panel kategori
  await at("roadmap-hide").click();
  ok((await p.getByTestId("class-roadmap").count()) === 0 && (await at("category-edge").isVisible()), "panel kategori disembunyikan, tab kecil di tepi papan");
  await at("category-edge").click();
  await at("class-roadmap").waitFor();
  const levels = await p.locator("[data-testid^=grammar-level-]").evaluateAll((els) => els.map((e) => e.dataset.testid));
  ok(levels.length > 1, `level yang punya materi: ${levels.join()}`);
  const other = p.locator(".scr-cat-level[aria-pressed=false]").first();
  const name = (await other.innerText()).trim();
  await other.click();
  await p.waitForFunction((x) => document.querySelector("[data-testid=room-category]")?.textContent.includes(x), name);
  ok(true, `pindah level dari panel: ${name}`);

  // Chat mengambang
  const width = async () => (await p.locator(".scr-room .avr-chalk").first().boundingBox()).width;
  const before = await width();
  ok((await p.getByTestId("class-chat-panel").count()) === 0, "chat tidak tampil sebelum diklik");
  await at("class-tool-chat").click();
  await at("class-chat-panel").waitFor();
  ok((await width()) === before, "papan tidak menyempit saat chat dibuka");
  await p.getByTestId("class-chat-panel").evaluate((e) => { e.dataset.mark = "1"; });
  const a = await at("class-chat-panel").boundingBox();
  await p.mouse.move(a.x + 160, a.y + 30);
  await p.mouse.down();
  await p.mouse.move(a.x - 100, a.y - 40, { steps: 5 });
  await p.mouse.up();
  const b = await at("class-chat-panel").boundingBox();
  ok(Math.abs(b.x - a.x + 260) < 2 && Math.abs(b.y - a.y + 70) < 2, "chat digeser lewat kepalanya");
  await p.mouse.move(b.x + 160, b.y + 30);
  await p.mouse.down();
  await p.mouse.move(-900, -900, { steps: 5 });
  await p.mouse.up();
  const edge = await at("class-chat-panel").boundingBox();
  ok(edge.x >= 0 && edge.y >= 0, "chat tidak bisa keluar dari layar");
  await at("sensei-small").click();
  ok(await at("class-tool-chat").isVisible() && !(await p.getByTestId("class-chat-panel").isVisible()), "dikecilkan jadi foto bulat Sensei");
  await at("class-tool-chat").click();
  ok((await p.getByTestId("class-chat-panel").getAttribute("data-mark")) === "1", "percakapannya tetap saat dibuka lagi");
  await at("sensei-fullscreen").click();
  const full = await at("class-chat-panel").boundingBox();
  ok(full.x === 0 && full.y === 0 && full.width >= 1425, "chat layar penuh");
  await p.keyboard.press("Escape");
  ok((await at("class-chat-panel").boundingBox()).width === 400, "Esc keluar dari layar penuh");
  await at("sensei-close").click();
  ok((await p.getByTestId("class-chat-panel").count()) === 0, "chat ditutup");

  // Keluar ruang: lebar halaman lain tidak ikut berubah
  await at("virtual-class-exit").click();
  await p.waitForURL(`${B}/#program`); // tanpa halaman depan (docs/160)
  ok(await p.evaluate(() => !("classRoom" in document.documentElement.dataset)), "Keluar kembali ke daftar program, lebar ruang dilepas");
  await p.goto(`${B}/settings`);
  await p.waitForFunction(() => !("classFront" in document.documentElement.dataset) && getComputedStyle(document.querySelector(".manabi-main")).paddingLeft === "24px");
  ok(true, "halaman lain kembali ke lebar bersama");
}

/* ---------- Siswa ---------- */
{
  const { p, at, go } = await open(1440, 900, student);
  await go(room("/grammar/learn"));
  ok((await p.getByTestId("class-add-material").count()) === 0, "Tambah Materi tidak ada untuk siswa");
  for (const [id, path] of ROOMS) {
    await go(room(path));
    const current = await p.locator(".scr-map [aria-expanded=true]").first().innerText();
    ok((await p.locator(".scr-map [data-testid^=category-]").count()) === 6 && (await at("class-roadmap-lessons").isVisible()), `${id}: enam kelas dan roadmap di panel kategori (${current.replace(/\s+/g, " ").trim()})`);
  }
}

/* ---------- Ponsel ---------- */
for (const width of [390, 360]) {
  const { p, at, go } = await open(width, 800, official);
  for (const [id, path] of ROOMS) {
    await go(room(path));
    for (const tab of ["board", "practice", "materials", "notes"]) {
      await at(`virtual-tab-${tab}`).click();
      await p.waitForTimeout(250);
      const r = await p.evaluate(() => ({
        over: document.documentElement.scrollWidth - innerWidth,
        cut: [...document.querySelectorAll(".scr-bar :is(button, span)")].filter((n) => n.offsetParent && !n.closest(".sr-only, .scr-chip") && (n.getBoundingClientRect().right > innerWidth + 0.5 || n.getBoundingClientRect().left < -0.5)).map((n) => n.textContent),
      }));
      if (r.over > 0 || r.cut.length) throw new Error(`${id} ${tab} ${width}px: ${JSON.stringify(r)}`);
    }
    console.log("✓", `${id} ${width}px tanpa geser samping di empat tab`);
  }
  await go(room("/grammar/learn"));
  const row = await p.locator(".scr-tabs button").evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
  ok(row === 1, `lima tab satu baris (${width}px)`);
  await at("roadmap-show").click();
  const sheet = await at("class-roadmap").boundingBox();
  ok(sheet.width === width && sheet.y > 80, "panel kategori naik dari bawah");
  await p.keyboard.press("Escape");
  await at("roadmap-show").waitFor();
  await at("class-tool-chat").click();
  const chat = await at("class-chat-panel").boundingBox();
  ok(chat.width === width && chat.height <= 441 && Math.round(chat.y + chat.height) === 800, "chat setengah layar di ponsel");
  await at("sensei-small").click();
  await at("virtual-settings").click();
  ok((await at("virtual-class-exit").isVisible()) && (await at("class-add-material").isVisible()), "Keluar dan Tambah Materi ada di menu titik tiga");
}

ok(errors.length === 0, `tanpa error halaman ${errors[0] ?? ""}`);
await browser.close();
console.log("Ruang Smart Classroom lolos");
