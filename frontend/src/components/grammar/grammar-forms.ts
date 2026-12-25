/**
 * Bentuk kata kerja (て, ない, た, ます) untuk Kuis bentuk di tab Latihan Grammar Master Class (docs/113, docs/128). Semuanya dihitung
 * dari aturan, tanpa AI, dan pilihan yang salah dibuat dari kesalahan yang umum (salah aturan akhiran).
 */
export const VERB_FORMS = ["te", "nai", "ta", "masu"] as const;
export type VerbForm = (typeof VERB_FORMS)[number];
export type Group = "godan" | "ichidan" | "irregular";
/** Kunci penjelasan aturan di grammar-master-text.ts. */
export type FormRule = "tte" | "nde" | "ite" | "ide" | "shite" | "iku" | "ichidan" | "irregular" | "aRow" | "wa" | "iRow";

const VERBS: [verb: string, group: Group][] = [
  ["書く", "godan"], ["聞く", "godan"], ["行く", "godan"], ["泳ぐ", "godan"], ["急ぐ", "godan"], ["話す", "godan"], ["出す", "godan"],
  ["待つ", "godan"], ["持つ", "godan"], ["飲む", "godan"], ["読む", "godan"], ["休む", "godan"], ["遊ぶ", "godan"], ["呼ぶ", "godan"],
  ["買う", "godan"], ["会う", "godan"], ["使う", "godan"], ["撮る", "godan"], ["帰る", "godan"], ["作る", "godan"], ["入る", "godan"],
  ["食べる", "ichidan"], ["見る", "ichidan"], ["起きる", "ichidan"], ["寝る", "ichidan"], ["開ける", "ichidan"], ["教える", "ichidan"],
  ["する", "irregular"], ["来る", "irregular"],
];

/** Baris あ, い, お untuk huruf terakhir kata kerja golongan satu. */
const ROWS: Record<string, [a: string, i: string, o: string]> = {
  う: ["わ", "い", "お"], く: ["か", "き", "こ"], ぐ: ["が", "ぎ", "ご"], す: ["さ", "し", "そ"], つ: ["た", "ち", "と"],
  ぶ: ["ば", "び", "ぼ"], む: ["ま", "み", "も"], る: ["ら", "り", "ろ"],
};
const TE: Record<string, [ending: string, rule: FormRule]> = {
  う: ["って", "tte"], つ: ["って", "tte"], る: ["って", "tte"], む: ["んで", "nde"], ぶ: ["んで", "nde"], く: ["いて", "ite"], ぐ: ["いで", "ide"], す: ["して", "shite"],
};
const past = (te: string) => te.replace(/て$/, "た").replace(/で$/, "だ");

/** Bentuk yang benar, aturannya, dan calon jawaban salah (selalu lebih dari cukup untuk tiga pilihan). */
function conjugate(verb: string, group: Group, form: VerbForm): { right: string; rule: FormRule; wrong: string[] } {
  if (form === "ta") {
    const te = conjugate(verb, group, "te");
    return { right: past(te.right), rule: te.rule, wrong: te.wrong.map(past) };
  }
  const end = verb.slice(-1);
  const stem = verb.slice(0, -1);
  if (group !== "godan") {
    const base = verb === "する" ? "し" : stem;
    const rule = group;
    if (form === "te") return { right: `${base}て`, rule, wrong: verb === "する" ? ["すて", "すって", "すりて"] : [`${stem}って`, `${stem}んで`, `${stem}りて`] };
    const tail = form === "nai" ? "ない" : "ます";
    return { right: base + tail, rule, wrong: verb === "する" ? [`す${tail}`, `する${tail}`, `さ${tail}`] : [`${stem}ら${tail}`, `${verb}${tail}`, `${stem}${form === "nai" ? "り" : "ろ"}${tail}`] };
  }
  const [a, i, o] = ROWS[end];
  if (form === "te") {
    const [ending, rule] = verb === "行く" ? (["って", "iku"] as const) : TE[end];
    return { right: stem + ending, rule, wrong: [verb === "行く" ? "いて" : `${i}て`, "って", "んで", "いて", "いで"].map((x) => stem + x) };
  }
  if (form === "nai") return { right: `${stem}${a}ない`, rule: end === "う" ? "wa" : "aRow", wrong: [end === "う" ? `${stem}あない` : `${stem}${o}ない`, `${verb}ない`, `${stem}${i}ない`] };
  return { right: `${stem}${i}ます`, rule: "iRow", wrong: [`${verb}ます`, `${stem}${a}ます`, `${stem}${o}ます`] };
}

/** Satu kata kerja dari daftar di atas dalam bentuk yang diminta, dengan kunci aturannya. */
export function verbForm(verb: string, form: VerbForm): { right: string; rule: FormRule } | null {
  const found = VERBS.find(([v]) => v === verb);
  return found ? conjugate(verb, found[1], form) : null;
}

export type FormQuestion = { verb: string; group: Group; form: VerbForm; options: string[]; rule: FormRule };

/** Semua kata kerja dalam bentuk yang diminta. Pilihan pertama selalu yang benar, urutan tampilnya diacak di layar latihan. */
export const formQuestions = (forms: readonly VerbForm[]): FormQuestion[] =>
  forms.flatMap((form) =>
    VERBS.map(([verb, group]) => {
      const { right, rule, wrong } = conjugate(verb, group, form);
      return { verb, group, form, rule, options: [right, ...[...new Set(wrong)].filter((x) => x !== right).slice(0, 3)] };
    }),
  );

const MARKS: Record<VerbForm, RegExp> = {
  te: /て形|テ形|[VＶ](?:erb)?[\s-]*て/,
  nai: /ない形|ナイ形|[VＶ][\s-]*ない/,
  ta: /た形|タ形|[VＶ][\s-]*た(?!い)/,
  masu: /ます形|マス形|[VＶ][\s-]*ます/,
};
/** Bentuk kata kerja yang tertulis di rumus pola. Kosong = polanya tidak terikat satu bentuk. */
export const formsIn = (formation: string): VerbForm[] => VERB_FORMS.filter((f) => MARKS[f].test(formation));
