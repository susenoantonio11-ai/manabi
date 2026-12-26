// e2e Login Siswa / Daftar Akun Baru sebagai kertas formulir (docs/137). Butuh backend + frontend lokal.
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
for (const width of [1440, 1024, 390, 360]) {
  for (const locale of ["id", "en", "ja"]) {
    const p = await open(width, locale);
    for (const path of ["/login", "/register"]) {
      await go(p, path);
      const at = `${path} ${width} ${locale}`;
      const m = await p.evaluate(() => {
        const box = (s) => document.querySelector(s)?.getBoundingClientRect();
        const clipped = [...document.querySelectorAll(".gk *")].filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 1 && !e.matches("input")).map((e) => e.className || e.tagName);
        const head = box(".gk-paper-head h2 span"), stamp = box(".gk-stamp"), date = box(".gk-paper-head p");
        const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        return { over: document.documentElement.scrollWidth - innerWidth, clipped, hit: hit(date, stamp) || hit(head, stamp), dots: getComputedStyle(document.querySelector(".gk form")).backgroundImage.includes("radial-gradient"), date: document.querySelector(".gk-paper-head p").textContent };
      });
      ok(m.over <= 0 && !m.clipped.length && !m.hit, `${at}: rapi tanpa geser samping atau bertumpuk`, JSON.stringify(m));
      ok(m.dots && /^\d{4}年\d+月\d+日/.test(m.date), `${at}: kertas titik timbul dan tanggal hari ini`, m.date);
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/${path.slice(1)}-${width}-${locale}.png`, clip: { x: 0, y: 0, width, height: await p.locator("main.gk").evaluate((e) => e.getBoundingClientRect().bottom + scrollY) }, fullPage: true });
    }
    await p.context().close();
  }
}

// Daftar: katakana mengikuti nama, isian salah ditolak, akun dibuat, tujuan tautan tetap
const p = await open(1440);
await go(p, "/register?next=%2Fprogram%3Fpick%3Dkanji");
ok((await p.getByTestId("tab-login").getAttribute("href")) === "/login?next=%2Fprogram%3Fpick%3Dkanji", "tab membawa tujuan yang sama");
ok((await p.getByTestId("auth-kana").textContent()) === "", "フリガナ kosong sebelum nama ditulis");
await p.fill("#display_name", "Antonio Suseno");
ok((await p.getByTestId("auth-kana").textContent()) === "アントニオ", "フリガナ terisi dari nama depan");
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
ok(await p.locator(".gk-note[role=status]").isVisible(), "keterangan lupa password tampil");
await p.fill("#identifier", email);
await p.fill("#password", "SalahSekali99");
await p.getByRole("button", { name: "Tampilkan password" }).click();
ok((await p.getAttribute("#password", "type")) === "text", "password bisa ditampilkan");
await p.getByTestId("auth-submit").click();
await p.locator(".gk-note[role=alert]").waitFor();
ok(p.url().includes("/login"), "password salah tetap di halaman login");
await p.fill("#password", "Password1234");
await p.getByTestId("auth-submit").click();
await p.waitForURL((u) => !u.pathname.startsWith("/login"));
ok((await p.evaluate(() => fetch("/api/v1/users/me").then((r) => r.status))) === 200, "login dengan email berhasil");

await browser.close();
console.log(failed ? `${failed} gagal` : "Semua lulus");
process.exit(failed ? 1 : 0);
