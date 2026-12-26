/** Bahasa aplikasi. Semua tulisan ditulis bertiga: Indonesia, Inggris, Jepang. */
import { atom, useAtom } from "./atom";

export const LANGS = ["id", "en", "ja"] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_NAME: Record<Lang, string> = { id: "Bahasa Indonesia", en: "English", ja: "日本語" };
export const LOCALE: Record<Lang, string> = { id: "id-ID", en: "en-US", ja: "ja-JP" };

const system = (): Lang => {
  const tag = Intl.DateTimeFormat().resolvedOptions().locale.slice(0, 2);
  return tag === "ja" ? "ja" : tag === "id" || tag === "in" ? "id" : "en";
};
export const langAtom = atom<Lang>("lang", system());

export type Say = (id: string, en: string, ja: string) => string;
export const say =
  (lang: Lang): Say =>
  (id, en, ja) =>
    ({ id, en, ja })[lang];
export function useSay() {
  const lang = useAtom(langAtom);
  return { lang, t: say(lang) };
}
export const pick = (lang: Lang, three: readonly string[]) => three[LANGS.indexOf(lang)] || three[0];
