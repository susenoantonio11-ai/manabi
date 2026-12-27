// E2E bahasa jawaban マナビ先生 (docs/122): chat kelas dan AI Tutor mengirim bahasa situs yang dipilih, ** tampil tebal
// dan tidak ikut ke papan. Butuh backend AI_PROVIDER=mock STUDENT_PORTAL_GATE=false.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const $ = (id) => `[data-testid=${id}]`;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const mail = `bahasa-${Date.now()}@example.com`;
ok((await page.request.post(`${B}/api/v1/auth/register`, { data: { email: mail, password: "Password123", display_name: "Rizki" } })).ok(), "akun baru dibuat");
await page.goto(`${B}/login`);
if (page.url().includes("/login")) {
  await page.fill("#identifier", mail);
  await page.fill("#password", "Password123");
  await page.click("button[type=submit]");
  await page.waitForURL((u) => u.pathname !== "/login");
}
const setLang = (l) => page.evaluate((x) => localStorage.setItem("manabi.locale", x), l);
const isPost = (r) => r.url().endsWith("/ai/tutor/messages") && r.method() === "POST";
const sent = async (act) => (await Promise.all([page.waitForRequest(isPost), act()]))[0].postDataJSON();

let conv = null;
for (const lang of ["en", "id", "ja"]) {
  await setLang(lang);
  await page.goto(`${B}/course/introduce-to-japanese/class`);
  await page.click($("class-tool-chat"));
  await page.locator(`${$("sensei-suggestion")}:not([disabled])`).first().waitFor();
  const body = await sent(() => page.locator($("sensei-suggestion")).first().click());
  ok(body.lang === lang, `chat kelas mengirim ${lang}`);
  await page.locator(".mss-messages .is-ai:not(.is-typing)").waitFor();
  conv = new URL(await page.locator(".mss-continue").getAttribute("href"), B).searchParams.get("c");
}

// Percakapan yang sama dilanjutkan di AI Tutor setelah bahasa diganti
await setLang("en");
await page.goto(`${B}/tutor?c=${conv}`);
await page.locator(".ai-md").nth(1).waitFor();
await page.fill(".ai-workspace textarea", "Beri contoh **秋** lagi");
ok((await sent(() => page.keyboard.press("Enter"))).lang === "en", "AI Tutor mengirim bahasa yang baru dipilih");

// Tebal di chat ruang kelas, dan papan tanpa tanda bintang (AI tiruan mengulang pesan siswa)
await page.goto(`${B}/course/introduce-to-japanese/class`);
await page.click($("virtual-class-enter"));
await page.waitForSelector($("virtual-classroom"));
await page.click($("class-tool-chat"));
await page.locator(".mss-input textarea:not([disabled])").fill("Example for **秋 (あき)** please");
await page.click($("sensei-send"));
const reply = page.locator(".mss-messages .is-ai:not(.is-typing)");
await reply.waitFor();
ok((await reply.locator("strong").innerText()) === "秋 (あき)" && !(await reply.innerText()).includes("**"), "tanda ** menjadi huruf tebal");
if (process.env.OUT) await page.screenshot({ path: `${process.env.OUT}/sensei-tebal.png` });
await reply.locator($("chat-to-board")).click();
await page.locator(".avr-chalk", { hasText: "秋 (あき)" }).first().waitFor();
ok(!(await page.locator(".avr-chalk").first().innerText()).includes("**"), "papan tanpa tanda bintang");
await browser.close();
console.log("SELESAI");
