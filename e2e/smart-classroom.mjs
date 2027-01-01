// E2E halaman Smart Classroom untuk tamu dan siswa, dan Sensei yang bertanya lebih dulu di chat kelas (docs/225, docs/154).
// Butuh backend AI_PROVIDER=mock STUDENT_PORTAL_GATE=false.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID" });
const p = await ctx.newPage();
const errors = [];
p.on("pageerror", (e) => errors.push(String(e)));
const open = async (path, lang = "id") => {
  await p.goto(B + path);
  await p.evaluate((l) => localStorage.setItem("manabi.locale", l), lang);
  await p.reload();
  await p.getByTestId("smart-room").waitFor();
};
const see = (id) => p.locator(`[data-testid="${id}"], [data-testid="${id}-m"]`).filter({ visible: true });

// Tamu: pintu masuk dengan pilihan kelas (docs/225)
await open("/smart-classroom");
ok(new URL(p.url()).pathname === "/smart-classroom", "tamu bisa membuka halamannya tanpa login");
ok((await p.locator(".smr-top, .smr-lang, .smr-steps, .smr-cur").count()) === 0, "halaman promosi lama tidak ada lagi");
ok((await see("smart-room-enter").getAttribute("href")) === "/grammar/learn?level=3", "pilihan awal Grammar N3");
// Pintunya tampil tanpa menunggu skrip dan status akun, sudah selebar layar sejak HTML-nya (docs/239)
for (const width of [1440, 390, 360]) {
  const still = await browser.newContext({ viewport: { width, height: 900 } });
  const s = await still.newPage();
  await s.route("**/_next/static/chunks/*.js", () => undefined);
  await s.goto(`${B}/smart-classroom`, { waitUntil: "commit" });
  await s.locator(".sdr-room").waitFor({ timeout: 5000 });
  const box = await s.locator(".sdr-room").boundingBox();
  ok(box && Math.round(box.width) === width && box.x === 0, `ruangnya sudah ada di HTML di ${width}px`);
  await still.close();
}
{
  const slow = await browser.newPage();
  await slow.route("**/api/v1/users/me", () => undefined);
  await slow.goto(`${B}/smart-classroom`);
  await slow.locator('[data-testid="smart-room-enter"]:visible').waitFor({ timeout: 5000 });
  ok(true, "pintunya tetap tampil selama status akun belum dijawab");
  await slow.close();
}
for (const width of [1440, 390]) {
  await p.setViewportSize({ width, height: 900 });
  await see("smart-room-pick").click();
  ok((await p.locator('[data-testid^="smart-room-class-"]').filter({ visible: true }).count()) === 31, `enam kelas dan levelnya di ${width}px`);
  await p.keyboard.press("Escape");
  ok((await see("smart-room-list").count()) === 0, "Esc menutup pilihan");
  await see("smart-room-pick").click();
  await see("smart-room-class-kanji-2").click();
  ok((await see("smart-room-enter").getAttribute("href")) === "/kanji/learn?level=2", "level yang dipilih dipakai tombol masuk");
  await see("smart-room-pick").click();
  await see("smart-room-class-intro").click();
  ok((await see("smart-room-enter").getAttribute("href")) === "/course/introduce-to-japanese/class", "Introduce to Japanese tanpa level");
}
await p.setViewportSize({ width: 1440, height: 900 });
await see("smart-room-pick").focus();
await p.keyboard.press("Enter");
await see("smart-room-class-reading-4").focus();
await p.keyboard.press("Space");
await p.reload();
await p.getByTestId("smart-room").waitFor();
await p.waitForFunction(() => document.querySelector('[data-testid="smart-room-enter"]')?.getAttribute("href") === "/practice/reading/class?level=4");
ok(true, "pilihan lewat papan ketik dan diingat setelah dimuat ulang");
await see("smart-room-enter").click();
await p.waitForURL(/\/practice\/reading\/class\?.*level=4/);
await p.getByTestId("virtual-classroom").waitFor();
ok(true, "tombol masuk membuka ruang kelasnya, juga untuk tamu");

const size = () => p.evaluate(async () => {
  for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); }
  const seen = [...document.querySelectorAll(".sdr img, .scr-front img")].filter((i) => i.getClientRects().length);
  await Promise.all(seen.map((i) => i.decode().catch(() => undefined)));
  return {
    over: document.documentElement.scrollWidth - innerWidth,
    out: [...document.querySelectorAll(".sdr :is(h2, p, li, button, a, b, small, text), .scr-go *")].filter((n) => { const r = n.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length,
    // Tulisan di layar melengkung tidak saling menimpa
    hit: (() => {
      const box = [...document.querySelectorAll(".sdr-wide text")].map((n) => n.getBoundingClientRect()).filter((r) => r.width);
      return box.filter((a, i) => box.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - b.height * 0.4 && b.top < a.bottom - a.height * 0.4)).length;
    })(),
    broken: seen.filter((i) => !i.naturalWidth).map((i) => i.src),
  };
});
const tidy = (r) => r.over <= 0 && !r.out && !r.hit && !r.broken.length;
for (const lang of ["id", "en", "ja"]) {
  await open("/smart-classroom", lang);
  for (const width of [1920, 1440, 1280, 1100, 1024, 821, 390, 360]) {
    await p.setViewportSize({ width, height: 900 });
    const r = await size();
    ok(tidy(r), `rapi di ${width}px (${lang}) ${tidy(r) ? "" : JSON.stringify(r)}`);
  }
}

// Siswa: halaman depan kelas JFT dimulai dari pelajaran berikutnya, tanpa bagian promosi
const mail = `promo-${Date.now()}@example.com`;
ok((await ctx.request.post(`${B}/api/v1/auth/register`, { data: { email: mail, password: "Password123", display_name: "Rizki" } })).ok(), "akun baru dibuat");
await p.setViewportSize({ width: 1440, height: 900 });
await p.goto(`${B}/course/jft/kanji?view=dashboard`);
await p.waitForURL(/course\/jft\/kanji\?view=dashboard/);
await p.getByTestId("class-dashboard").waitFor();
ok((await p.getByTestId("dash-strip").boundingBox()).y < 300, "pelajaran berikutnya di paling atas");
for (const id of ["dash-lessons", "dash-notes", "dash-goal"]) ok((await p.getByTestId(id).filter({ visible: true }).count()) === 1, `${id} ada di halaman kelas`);
ok((await p.locator(".scr-front .smr-top, .scr-front .smr-seat").count()) === 0, "tanpa bagian promosi lama");
for (const width of [1440, 360]) {
  await p.setViewportSize({ width, height: 800 });
  const r = await size();
  ok(tidy(r), `halaman kelas rapi di ${width}px ${JSON.stringify(r)}`);
}

// Sensei bertanya lebih dulu
await p.setViewportSize({ width: 1440, height: 900 });
await p.goto(`${B}/course/introduce-to-japanese/class`); // langsung ke ruangnya (docs/163)
await p.getByTestId("virtual-classroom").waitFor();
await p.getByTestId("class-tool-chat").click();
const sent = [];
p.on("request", (r) => r.url().endsWith("/ai/tutor/messages") && sent.push(r.postDataJSON()));
ok((await p.getByTestId("sensei-turn-you").getAttribute("aria-pressed")) === "true" && !sent.length, "awalnya siswa yang bertanya, AI belum dipanggil");
const said = async (act, n) => {
  await act();
  await p.waitForFunction((k) => document.querySelectorAll(".mss-messages > li:not(.is-typing)").length === k, n);
};
await said(() => p.getByTestId("sensei-turn-ask").click(), 2);
ok(sent[0].mode === "ask" && /\n\[Papan: [^\]]*あ[^\]]*\]$/.test(sent[0].content), "Sensei diminta bertanya, dengan isi papan yang terbuka");
ok(!/Konteks|Papan:/.test(await p.locator(".mss-messages .is-user").first().innerText()), "baris konteks tidak tampil di chat");
await p.locator(".mss-input textarea").fill("あお");
await said(() => p.getByTestId("sensei-send").click(), 4);
ok(sent[1].mode === "ask" && sent[1].content === "あお", "jawaban siswa dinilai di mode yang sama, tanpa mengulang konteks");
await p.getByTestId("sensei-turn-you").click();
await p.locator(".mss-input textarea").fill("例文?");
await said(() => p.getByTestId("sensei-send").click(), 6);
ok(!sent[2].mode, "kembali ke Kamu bertanya");
await p.setViewportSize({ width: 360, height: 740 });
const turn = await p.locator(".mss-turn").boundingBox();
ok(turn.x >= 0 && turn.x + turn.width <= 360, "pilihan giliran muat di 360px");
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
