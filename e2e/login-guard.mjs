// Pengaman login (docs/235): centang bukan robot, lupa kata sandi, dan kode kedua akun official. Komputer, ponsel 390 dan 360, tiga bahasa.
// Siapkan dulu: cd backend && python -m scripts.e2e_login_guard. BASE_URL dan OUT opsional.
import { createRequire } from "node:module";
import { createHmac } from "node:crypto";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const B = process.env.BASE_URL || "http://localhost:3000", OUT = process.env.OUT || "";
if (OUT) mkdirSync(OUT, { recursive: true });
const ADMIN = "lg-official@example.com", SISWA = "lg-siswa@example.com", PW = "DemoPass123!", NEW = "KataBaru456";
let failed = 0;
const ok = (c, m, extra = "") => { console.log(`${c ? "✓" : "✗"} ${m} ${c ? "" : extra}`); if (!c) failed++; };
// Tiruan Cloudflare: kotak 300 x 65 yang memberi tanda setelah ditekan
const FAKE = `window.turnstile={n:0,render(b,o){const e=document.createElement("button");e.type="button";e.textContent="Verify you are human";e.dataset.testid="robot";e.style.cssText="display:block;width:100%;min-width:300px;height:65px;border:1px solid #ccc";e.onclick=()=>{e.textContent="Success";o.callback("manusia")};b.append(e);this.e=e;return "w"},reset(){this.n++;if(this.e)this.e.textContent="Verify you are human"},remove(){this.e?.remove()}}`;
const browser = await chromium.launch();
async function open(W, lang = "id", cloudflare = true) {
  const c = await browser.newContext({ viewport: { width: W, height: 900 }, reducedMotion: "reduce" });
  c.setDefaultTimeout(15000);
  await c.addInitScript((l) => localStorage.setItem("manabi.locale", l), lang);
  await c.route("https://challenges.cloudflare.com/**", (r) => (cloudflare ? r.fulfill({ contentType: "text/javascript", body: FAKE }) : r.abort()));
  const p = await c.newPage();
  p.on("pageerror", (e) => ok(false, "tanpa galat halaman", e.message));
  const t = (x) => p.getByTestId(x);
  const tidy = async (n) => {
    const m = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, clipped: [...document.querySelectorAll(".lg *, .rk-form *, #captcha *")].filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 1 && !e.matches("input, .sr-only, form:has(.lg-captcha)")).map((e) => e.className || e.tagName), out: [...document.querySelectorAll(".lg-captcha *")].some((e) => e.getBoundingClientRect().right > document.querySelector(".lg-card").getBoundingClientRect().right - 8), high: document.querySelector(".lg-card")?.offsetHeight }));
    ok(m.over <= 0 && !m.clipped.length && !m.out, `${n} ${W} ${lang}: rapi`, JSON.stringify(m));
    if (OUT) await p.screenshot({ path: `${OUT}/${n}-${W}-${lang}.png` });
  };
  const login = async (who, pw) => { await p.goto(`${B}/login`, { waitUntil: "networkidle" }); await p.fill("#identifier", who); await p.fill("#password", pw); if (await t("robot").count()) await t("robot").click(); await t("auth-submit").click(); };
  return { c, p, t, tidy, login };
}
const totp = (secret, shift = 0) => {
  const bits = [...secret].map((x) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(x).toString(2).padStart(5, "0")).join("");
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + shift));
  const h = createHmac("sha1", Buffer.from(bits.match(/.{8}/g).map((x) => parseInt(x, 2)))).update(msg).digest(), at = h[19] & 15;
  return String((h.readUInt32BE(at) & 0x7fffffff) % 1e6).padStart(6, "0");
};

// Akun official memasang centang di Setting
const a = await open(1440);
await a.login(ADMIN, PW);
await a.p.waitForURL((u) => u.pathname === "/" );
await a.p.goto(`${B}/settings#captcha`);
await a.p.fill("#captcha-site", "0x4AAAAAAAuji"); await a.p.fill("#captcha-secret", "rahasia-salah");
await a.t("captcha-save").click(); await a.t("robot").waitFor();
ok(await a.t("captcha-save").isDisabled(), "kunci dicoba dulu sebelum bisa disimpan");
await a.t("robot").click(); await a.t("captcha-save").click();
await a.p.getByText("Cloudflare menolak pasangan kunci ini").waitFor(); ok(true, "kunci yang salah ditolak");
await a.p.fill("#captcha-secret", "rahasia-uji-123"); await a.t("robot").click(); await a.t("captcha-save").click();
await a.t("captcha-settings").getByText("menyala").first().waitFor(); ok(true, "kunci yang benar tersimpan dan centang menyala");
if (OUT) await a.t("captcha-settings").screenshot({ path: `${OUT}/setting.png` });

// Tampilan login dan daftar dengan centang
await Promise.all([[1440, "id"], [390, "en"], [360, "id"], [360, "ja"]].map(async ([w, l]) => {
  const x = await open(w, l);
  for (const path of ["login", "register"]) { await x.p.goto(`${B}/${path}`); await x.t("robot").waitFor(); await x.tidy(path); }
  await x.p.goto(`${B}/reset-password#contoh-tautan-yang-sudah-lama`); await x.t("reset-submit").waitFor(); await x.tidy("reset");
  await x.c.close();
}));

// Tanpa centang tidak terkirim, dan browser yang memblokir Cloudflare tetap bisa masuk
const s = await open(390);
await s.p.goto(`${B}/login`); await s.t("robot").waitFor();
await s.p.fill("#identifier", SISWA); await s.p.fill("#password", PW); await s.t("auth-submit").click();
ok(/bukan robot/.test(await s.p.locator(".lg-note[role=alert]").innerText()), "diminta mencentang dulu");
await s.p.fill("#password", "SalahSekali9"); await s.t("robot").click(); await s.t("auth-submit").click();
await s.p.getByText("Email atau kata sandi salah").waitFor();
ok((await s.t("robot").innerText()) === "Verify you are human", "centang diulang setelah dipakai");
const block = await open(390, "id", false);
await block.login(SISWA, PW); await block.p.waitForURL((u) => !u.pathname.startsWith("/login")); ok(true, "Cloudflare diblokir, tetap bisa masuk");
await block.c.close();

// Lupa kata sandi
await s.p.getByRole("button", { name: "Lupa password?" }).click(); await s.t("robot").click(); await s.t("send-reset").click();
await s.p.getByText("tautannya sudah dikirim").waitFor(); await s.tidy("lupa");
const mail = async () => (await (await s.c.request.get(`${B}/api/v1/uji/email`)).json()).text;
for (let i = 0; i < 20 && !(await mail()); i++) await s.p.waitForTimeout(200);
const link = (await mail()).match(/\/reset-password#\S+/)[0];
await s.p.goto(`${B}${link}`); await s.p.fill("#new-password", "pendek"); await s.t("reset-submit").click();
ok(await s.p.locator("#new-password-msg.is-err").isVisible(), "kata sandi lemah ditolak");
await s.p.fill("#new-password", NEW); await s.t("reset-submit").click(); await s.p.getByText("Kata sandi baru tersimpan").waitFor(); await s.tidy("reset-selesai");
await s.p.goto(`${B}/login`); await s.p.goto(`${B}${link}`); await s.p.fill("#new-password", NEW); await s.t("reset-submit").click();
await s.p.getByText("sudah dipakai atau kedaluwarsa").waitFor(); ok(true, "tautan hanya berlaku sekali");
await s.login(SISWA, NEW); await s.p.waitForURL((u) => !u.pathname.startsWith("/login")); ok(true, "masuk dengan kata sandi baru");

// Kode kedua: pasang di Ruang kendali, lalu dipakai saat masuk
await a.p.goto(`${B}/ruang-kendali`); await a.t("rk-from-captcha").waitFor();
await a.t("rk-open-second").click(); await a.t("rk-2-password").fill(PW); await a.t("rk-2-begin").click(); await a.t("rk-2-scan").waitFor();
const secret = (await a.p.locator(".rk-form code").innerText()).replaceAll(" ", "");
if (OUT) await a.t("rk-account").screenshot({ path: `${OUT}/kode-pindai.png` });
await a.t("rk-2-code").fill("000000"); await a.t("rk-2-confirm").click(); await a.p.getByText("Kodenya salah").waitFor();
await a.t("rk-2-code").fill(totp(secret, -1)); await a.t("rk-2-confirm").click(); await a.t("rk-2-backup").waitFor();
ok((await a.p.locator(".rk-codes li").count()) === 8, "delapan kode cadangan tampil"); await a.tidy("kode-cadangan");
const backup = await a.p.locator(".rk-codes li").first().innerText();
await a.t("rk-2-kept").click(); await a.t("rk-2-on").waitFor();
const k = await open(360);
await k.login(ADMIN, PW); await k.t("second-step").waitFor(); await k.tidy("kode-kedua");
ok((await k.p.evaluate(() => fetch("/api/v1/users/me").then((r) => r.status))) === 401, "belum masuk sebelum kodenya ditulis");
await k.p.fill("#code", "123"); await k.t("second-submit").click(); await k.p.getByText("Kodenya salah").waitFor();
await k.p.fill("#code", totp(secret)); await k.t("second-submit").click(); await k.p.waitForURL((u) => !u.pathname.startsWith("/login"));
ok((await k.p.evaluate(() => fetch("/api/v1/users/me").then((r) => r.status))) === 200, "masuk setelah kode dari ponsel");
await a.t("rk-2-password").fill(PW); await a.t("rk-2-code").fill(backup); await a.t("rk-2-on").locator("button").click(); await a.t("rk-2-begin").waitFor();
ok(true, "dimatikan dengan kata sandi dan kode cadangan");
await browser.close();
console.log(failed ? `${failed} gagal` : "Semua lulus");
process.exit(failed ? 1 : 0);
