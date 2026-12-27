/** Bahasa terjemahan, daftarnya sama dengan web. */
import { TRANSLATE_LANGS } from "../../../frontend/src/lib/translate-langs";
import { atom } from "./atom";
import { langAtom } from "./i18n";

export const LANGS = TRANSLATE_LANGS;
export const langName = (code: string) => LANGS.find((l) => l.code === code)?.label ?? code;
/** Bahasa arti di Kamus dan Materi. Kosong = ikut bahasa aplikasi. */
export const meanAtom = atom<string | null>("mean-lang", null);
export const meanLang = (own: string | null) => own ?? langAtom.get();
