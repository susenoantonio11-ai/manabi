import { rubyTokens } from "@/lib/ruby-text";

/** 学{がく}せい dengan cara bacanya di atas kanji. Teks tanpa tanda itu tampil apa adanya. */
export function RubyLine({ text }: { text: string }) {
  return rubyTokens(text).map((t, i) =>
    t.r ? (
      <ruby key={i}>
        {t.s}
        <rt>{t.r}</rt>
      </ruby>
    ) : (
      <span key={i}>{t.s}</span>
    ),
  );
}
