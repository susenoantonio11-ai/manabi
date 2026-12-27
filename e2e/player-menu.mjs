/** Pilih isi menu roda gigi pemutar Pembahasan (docs/149), mis. choose(page, "subtitle", "subtitle-lang-km"). */
export async function openMenu(page, row) {
  const at = (id) => page.locator(`[data-testid=${id}]`);
  if (!(await at("explainer-menu").count())) {
    // Tombolnya hilang selama Sensei berbicara. Fokus keyboard memunculkannya lagi, di komputer dan di ponsel.
    await at("explainer-gear").focus();
    await at("explainer-gear").click();
  }
  const item = at(`explainer-menu-${row}`);
  if ((await item.getAttribute("aria-expanded")) !== "true") await item.click();
}
export const closeMenu = async (page) => {
  if (await page.locator("[data-testid=explainer-menu]").count()) await page.keyboard.press("Escape");
};
export async function choose(page, row, option) {
  await openMenu(page, row);
  await page.click(`[data-testid=${option}]`);
  await closeMenu(page);
}
/** Apakah pilihan ini yang sedang dipakai. */
export async function chosen(page, row, option) {
  await openMenu(page, row);
  const on = (await page.getAttribute(`[data-testid=${option}]`, "aria-checked")) === "true";
  await closeMenu(page);
  return on;
}
