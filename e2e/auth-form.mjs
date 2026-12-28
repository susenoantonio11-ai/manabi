// e2e Login Siswa / Daftar Akun Baru dengan panel sapaan (docs/173). Butuh backend + frontend lokal.
// E2E_SHOTS=folder menyimpan tangkapan layar.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const B = process.env.BASE ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SHOTS;
let failed = 0;
const ok = (value, name, extra = "") => { if (!value) failed++; console.log(`${value ? "PASS" : "FAIL"} ${name} ${value ? "" : extra}`); };
const browser = await chromium.launch();
const open = async (width, locale = "id") => {
  const c = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  await c.addInitScript((l) => localStorage.setItem("manabi.locale", l), locale);
  const p = await c.newPage();
  p.on("pageerror", (e) => ok(false, `tanpa galat halaman ${width} ${locale}`, e.message));
  return p;
};
const go = (p, path) => p.goto(`${B}${path}`, { waitUntil: "networkidle" });

// Tampilan di semua ukuran dan bahasa
await Promise.all([1440, 1024, 390, 360].map(async (width) => {
  for (const locale of ["id", "en", "ja"]) {
    const p = await open(width, locale);
    for (const path of ["/login", "/register"]) {
      await go(p, path);
      const at = `${path} ${width} ${locale}`;
      const m = await p.evaluate(() => {
        const header = document.querySelector(".lg header"), box = header.getBoundingClientRect(), center = box.left + box.width / 2;
        const clipped = [...document.querySelectorAll(".lg *")].filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 1 && !e.matches("input")).map((e) => e.className || e.tagName);
        const range = document.createRange();
        const words = [...header.querySelectorAll("h1, .lg-turn span")].map((e) => { range.selectNodeContents(e); const r = range.getBoundingClientRect(); return { lang: e.lang, off: Math.abs(r.left + r.width / 2 - center), out: r.left < box.left || r.right > box.right }; });
        const button = document.querySelector(".lg-pause").getBoundingClientRect();
        const covered = [...header.querySelectorAll("h1, li")].some((e) => { range.selectNodeContents(e); const r = range.getBoundingClientRect(); return r.left < box.left + 8 || r.right > box.right - 8 || (r.right > button.left && r.left < button.right && r.top < button.bottom && r.bottom > button.top); });
        return { over: document.documentElement.scrollWidth - innerWidth, clipped, words, covered, height: document.querySelector(".lg-card").offsetHeight, title: header.querySelector("h1").textContent };
      });
      ok(m.over <= 0 && !m.clipped.length && !m.covered, `${at}: rapi tanpa geser samping atau bertumpuk`, JSON.stringify(m));
      ok(m.words.length === 7 && m.words.every((w) => w.off < 2 && !w.out), `${at}: sapaan tujuh bahasa tepat di tengah`, JSON.stringify(m.words));
      ok(m.height <= (width > 760 ? 480 : 720), `${at}: ringkas`, String(m.height));
      ok(m.title === "ようこそ", `${at}: ようこそ selalu di atas`, m.title);
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/${path.slice(1)}-${width}-${locale}.png`, clip: { x: 0, y: 0, width, height: await p.locator("main.lg").evaluate((e) => e.getBoundingClientRect().bottom + scrollY) }, fullPage: true });
    }
    await p.context().close();
  }
}));

// Sapaan berganti sendiri, bisa dijeda, dan diam bila gerakan dikurangi
{
  const g = await open(1440);
  await go(g, "/login");
  const on = () => g.locator(".lg-turn span.is-on").getAttribute("lang");
  const before = await on();
  await g.waitForTimeout(2600);
  ok((await on()) !== before && (await g.locator(".lg h1").textContent()) === "ようこそ", "ようこそ diam, sapaan di bawahnya berganti bahasa sendiri");
  ok((await g.locator(".lg li.is-on").getAttribute("lang")) === (await on()), "daftar menandai bahasa yang sedang tampil");
  await g.getByTestId("auth-pause").click();
  const held = await on();
  await g.waitForTimeout(2800);
  ok((await on()) === held, "sapaan bisa dijeda");
  await g.emulateMedia({ reducedMotion: "reduce" });
  await go(g, "/login");
  await g.waitForTimeout(2800);
  ok((await on()) === "id", "sapaan diam bila gerakan dikurangi");
  await g.context().close();
}

// Daftar: katakana mengikuti nama, isian salah ditolak, akun dibuat, tujuan tautan tetap
const p = await open(1440);
await go(p, "/register?next=%2Fprogram%3Fpick%3Dkanji");
ok((await p.getByTestId("tab-login").getAttribute("href")) === "/login?next=%2Fprogram%3Fpick%3Dkanji", "tab membawa tujuan yang sama");
ok((await p.getByTestId("auth-kana").count()) === 0, "katakana kosong sebelum nama ditulis");
await p.fill("#display_name", "Antonio Suseno");
ok((await p.getByTestId("auth-kana").textContent()) === "Perkiraan アントニオ", "katakana terisi dari nama depan dan disebut perkiraan");
await p.fill("#email", "bukan-email");
await p.fill("#password", "pendek");
await p.getByTestId("auth-submit").click();
ok((await p.locator("#email[aria-invalid=true], #password[aria-invalid=true]").count()) === 2, "isian salah ditandai");
ok((await p.inputValue("#display_name")) === "Antonio Suseno", "nama tidak hilang setelah ditolak");
const email = `form-${Date.now()}@example.com`;
await p.fill("#email", email);
await p.fill("#password", "Password1234");
await p.getByTestId("auth-submit").click();
await p.waitForURL((u) => !u.pathname.startsWith("/register"));
ok((await p.evaluate(() => fetch("/api/v1/users/me").then((r) => r.status))) === 200, "akun baru langsung masuk");

// Login: password salah, lupa password, lalu berhasil
await p.context().clearCookies();
await go(p, "/login?student=1");
ok(await p.getByTestId("student-login-hint").isVisible(), "petunjuk ID Siswa tampil");
await p.getByRole("button", { name: "Lupa password?" }).click();
ok(await p.locator(".lg-note[role=status]").isVisible(), "keterangan lupa password tampil");
await p.fill("#identifier", email);
await p.fill("#password", "SalahSekali99");
await p.getByRole("button", { name: "Tampilkan password" }).click();
ok((await p.getAttribute("#password", "type")) === "text", "password bisa ditampilkan");
await p.getByTestId("auth-submit").click();
await p.locator(".lg-note[role=alert]").waitFor();
ok(p.url().includes("/login"), "password salah tetap di halaman login");
await p.fill("#password", "Password1234");
await p.getByTestId("auth-submit").click();
await p.waitForURL((u) => !u.pathname.startsWith("/login"));
ok((await p.evaluate(() => fetch("/api/v1/users/me").then((r) => r.status))) === 200, "login dengan email berhasil");

// ID Siswa dikirim ke pintu Student ID
await p.context().clearCookies();
await go(p, "/login");
await p.fill("#identifier", "MNB-26-00000");
ok(await p.locator("#identifier-msg").isVisible(), "petunjuk password Student ID tampil saat ID Siswa ditulis");
await p.fill("#password", "SalahSekali99");
const [sent] = await Promise.all([p.waitForRequest((r) => r.method() === "POST" && r.url().endsWith("/student-portal/login")), p.getByTestId("auth-submit").click()]);
ok(sent.postDataJSON().student_id === "MNB-26-00000", "ID Siswa dikirim ke login Student ID");
await p.locator(".lg-note[role=alert]").waitFor();

await browser.close();
console.log(failed ? `${failed} gagal` : "Semua lulus");
process.exit(failed ? 1 : 0);
