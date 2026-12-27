// E2E halaman Smart Classroom untuk tamu dan siswa, dan Sensei yang bertanya lebih dulu di chat kelas (docs/154, docs/162).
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
  await p.locator(".smr-seat").waitFor();
};

// Tamu
await open("/smart-classroom");
ok(new URL(p.url()).pathname === "/smart-classroom", "tamu bisa membuka halamannya tanpa login");
ok((await p.getByTestId("smart-room-start").first().getAttribute("href")) === "/register", "tombol tamu menuju pendaftaran");
const says = await p.getByTestId("smart-room-say").allInnerTexts();
ok(says.length === 6, "percakapan enam bahasa di sekeliling Sensei");
for (const [i, x] of ["Kalau, setelah.", "If, after.", "Nếu, sau khi.", "បើ", "ရင်", "もし、"].entries()) ok(says[i].includes("〜たら") && says[i].includes(x), `percakapan 〜たら: ${x}`);
ok(/sensei-besar/.test(await p.locator(".smr-sun img").evaluate((i) => i.currentSrc)), "foto Sensei dari ikon chat");
ok((await p.getByTestId("smart-room-play").count()) === 0, "belum ada video = tombol tonton tidak tampil");
await p.getByTestId("smart-room-books").scrollIntoViewIfNeeded();
ok((await p.getByTestId("smart-room-books").locator("img").count()) === 5, "lima sampul buku");
ok(!/belum tersedia/i.test(await p.getByTestId("smart-room-books").innerText()), "sampul tanpa tanda belum tersedia");
await p.getByTestId("smart-room-step-form").click();
ok(/s1\.webp/.test(await p.getByTestId("smart-room-shot").getAttribute("src")), "langkah yang ditekan mengganti gambar papan");
ok((await p.locator("#kelas, .smr-doors").count()) === 0, "tanpa pilihan kelas, daftarnya ada di beranda");

const size = () => p.evaluate(async () => {
  for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); }
  await Promise.all([...document.querySelectorAll(".smr img")].map((i) => i.decode().catch(() => undefined)));
  return {
    over: document.documentElement.scrollWidth - innerWidth,
    out: [...document.querySelectorAll(".smr :is(h1, h2, h3, p, li, dd, button, a, b, small, .smr-say span), .scr-go *")].filter((n) => { const r = n.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length,
    // Percakapan tidak saling menimpa dan tidak menutupi wajah Sensei
    hit: (() => {
      const box = [...document.querySelectorAll(".smr-say")].map((n) => n.getBoundingClientRect());
      const sun = document.querySelector(".smr-sun").getBoundingClientRect();
      const face = { left: sun.left + sun.width * 0.2, right: sun.right - sun.width * 0.2, top: sun.top, bottom: sun.bottom };
      const over = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      return box.filter((a, i) => over(a, face) || box.some((b, j) => j > i && over(a, b))).length;
    })(),
    broken: [...document.querySelectorAll(".smr img")].filter((i) => !i.naturalWidth).map((i) => i.src),
  };
});
for (const lang of ["id", "en", "ja"])
  for (const width of [1920, 1440, 1280, 1024, 821, 390, 360]) {
    await p.setViewportSize({ width, height: 900 });
    await open("/smart-classroom", lang);
    const r = await size();
    ok(r.over <= 0 && !r.out && !r.hit && !r.broken.length, `rapi di ${width}px (${lang}) ${r.over > 0 || r.out || r.hit || r.broken.length ? JSON.stringify(r) : ""}`);
  }

// Siswa: halaman yang sama di kelasnya, dengan pelajaran berikutnya di paling atas
const mail = `promo-${Date.now()}@example.com`;
ok((await ctx.request.post(`${B}/api/v1/auth/register`, { data: { email: mail, password: "Password123", display_name: "Rizki" } })).ok(), "akun baru dibuat");
await p.setViewportSize({ width: 1440, height: 900 });
await open("/smart-classroom");
await p.getByTestId("smart-room-start").first().click();
await p.waitForURL(/\/#program$/);
await p.goto(`${B}/course/introduce-to-japanese/class?view=dashboard`);
await p.waitForURL(/introduce-to-japanese\/class\?view=dashboard/);
await p.getByTestId("class-dashboard").waitFor();
ok((await p.getByTestId("dash-strip").boundingBox()).y < 300, "pelajaran berikutnya di paling atas");
for (const id of ["dash-lessons", "dash-notes", "dash-goal", "smart-room-talk"]) ok((await p.getByTestId(id).filter({ visible: true }).count()) === 1, `${id} ada di halaman kelas`);
for (const width of [1440, 360]) {
  await p.setViewportSize({ width, height: 800 });
  const r = await size();
  ok(r.over <= 0 && !r.out && !r.hit && !r.broken.length, `halaman kelas rapi di ${width}px ${JSON.stringify(r)}`);
}

// Sensei bertanya lebih dulu
await p.setViewportSize({ width: 1440, height: 900 });
await p.evaluate(() => scrollTo(0, 0));
await p.getByTestId("virtual-class-enter").click();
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
