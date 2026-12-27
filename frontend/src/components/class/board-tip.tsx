/** コツ (docs/152): bagian tetap di setiap papan pembahasan pola. Isinya hanya yang sudah disetujui akun official. */
import { TIP_MARK } from "@/components/class/board-sketches";
import type { ExplainLang, ExplainScene, PatternTip } from "@/lib/explainers";

export const tipText = (tip: PatternTip | null | undefined, lang: ExplainLang) => (tip ? tip[lang] || tip.id : "");

/** on = false: tempatnya sudah disediakan, tulisannya baru muncul setelah semua poin dibahas. */
export function BoardTip({ tip, lang, on = true }: { tip: PatternTip | null | undefined; lang: ExplainLang; on?: boolean }) {
  const text = tipText(tip, lang);
  if (!text) return null;
  return (
    <div className={`exb-tip exb-show${on ? " is-on" : ""}`} aria-hidden={!on} data-testid="board-tip">
      <b lang="ja">
        <svg className="exb-mark" viewBox="0 0 24 24" aria-hidden>
          <path d={TIP_MARK} />
        </svg>
        コツ
      </b>
      <p lang={tip![lang] ? lang : "id"}>{text}</p>
    </div>
  );
}

/** Adegan papan bersuara yang memuat コツ: まとめ, atau adegan materi terakhir bila naskahnya tidak punya まとめ. */
export function tipScene(scenes: Pick<ExplainScene, "kind">[]): number {
  const last = scenes.findLastIndex((s) => s.kind === "summary");
  return last >= 0 ? last : scenes.findLastIndex((s) => ["pattern", "points", "compare", "example"].includes(s.kind));
}
