"use client";

/** Tinjau isi satu paket simulasi (docs/207): semua soal per bagian, lengkap dengan bacaan, audio, kunci, dan pembahasannya, lalu diterbitkan ke siswa. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { z } from "zod";
import { fill } from "@/components/course/jlpt-text";
import { AudioPlayer, MediaImage } from "@/components/media/audio-player";
import { api } from "@/lib/api";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { adminQuestionPath } from "@/lib/question-links";
import { categorySchema, type Category } from "@/lib/schemas";
import { KIND_JA, KIND_NAME, type DeskText } from "./desk-text";
import { packSchema } from "./pack-section";
import { Head, Notice, Pick, Sure, message, type NoticeData } from "./parts";
import { QuestionCard } from "./question-card";

const CATS: Category[] = ["kanji", "vocabulary", "grammar", "reading", "listening"];
const PAGE = 10;
const viewSchema = packSchema.extend({
  items: z.array(
    z.object({
      id: z.string(), no: z.number(), category: categorySchema, kind: z.string(), prompt: z.string(), stem: z.string(), target: z.string(), passage: z.string(),
      options: z.array(z.string()), answer: z.number(), explanation: z.string(), translation: z.string(),
      audio_asset_id: z.string().nullable(), audio_start_ms: z.number().nullable(), audio_end_ms: z.number().nullable(), image_asset_id: z.string().nullable(),
    }),
  ),
});
type View = z.infer<typeof viewSchema>;

const TEXT: Record<AuthLocale, { back: string; hidden: string; live: string; parts: string; publish: string; publishAsk: string; pull: string; pullAsk: string; published: string; pulled: string; fix: string }> = {
  id: {
    back: "Semua materi", hidden: "Masih ditinjau. Siswa belum melihat paket ini.", live: "Sudah terbit. Siswa bisa memilih paket ini.", parts: "Bagian",
    publish: "Terbitkan ke siswa", publishAsk: "Semua siswa akan bisa mengerjakan {n} soal di paket ini. Terbitkan?",
    pull: "Tarik ke tahap tinjau", pullAsk: "Siswa tidak akan melihat paket ini lagi. Riwayat nilainya tetap. Tarik?",
    published: "Paket sudah terbit.", pulled: "Paket ditarik. Hanya akun official yang melihatnya.", fix: "Ubah soal",
  },
  en: {
    back: "All materials", hidden: "Still in review. Students do not see this pack yet.", live: "Published. Students can choose this pack.", parts: "Section",
    publish: "Publish to students", publishAsk: "Every student will be able to take the {n} questions in this pack. Publish?",
    pull: "Move back to review", pullAsk: "Students will no longer see this pack. Their scores stay. Move it back?",
    published: "The pack is published.", pulled: "The pack was moved back. Only the official account sees it.", fix: "Edit question",
  },
  ja: {
    back: "すべての教材", hidden: "確認中です。学習者にはまだ見えません。", live: "公開中です。学習者がこのパックを選べます。", parts: "科目",
    publish: "学習者に公開する", publishAsk: "すべての学習者がこのパックの{n}問を解けるようになります。公開しますか。",
    pull: "確認中に戻す", pullAsk: "学習者にはこのパックが見えなくなります。成績は残ります。戻しますか。",
    published: "パックを公開しました。", pulled: "パックを確認中に戻しました。公式アカウントだけに見えます。", fix: "問題を直す",
  },
};

export function PackDesk({ T, id, onBack }: { T: DeskText; id: string; onBack: () => void }) {
  const { locale } = useI18n();
  const R = TEXT[locale];
  const [pack, setPack] = useState<View | null>(null);
  const [cat, setCat] = useState<Category | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<NoticeData | null>(null);
  useEffect(() => {
    let alive = true;
    api(`/admin/exam-packs/${id}`, viewSchema)
      .then((d) => alive && setPack(d))
      .catch((err) => alive && setNote({ tone: "warn", text: message(err, T.failed) }));
    return () => {
      alive = false;
    };
  }, [id, T]);

  async function publish(on: boolean) {
    setBusy(true);
    setNote(null);
    try {
      const out = await api(`/admin/exam-packs/${id}/published`, packSchema, { method: "PUT", body: { published: on } });
      setPack((p) => p && { ...p, published: out.published });
      setNote({ tone: "ok", text: on ? R.published : R.pulled });
    } catch (err) {
      setNote({ tone: "warn", text: message(err, T.notSaved) });
    }
    setBusy(false);
  }

  const cats = CATS.filter((c) => pack?.items.some((x) => x.category === c));
  const at = cat ?? cats[0];
  const items = pack?.items.filter((x) => x.category === at) ?? [];
  return (
    <div data-testid="pack-desk">
      <button type="button" className="t-ln" onClick={onBack} data-testid="pack-back">
        {R.back}
      </button>
      {note && <Notice {...note} testId="pack-note" />}
      {!pack ? (
        !note && <p className="t-em">{T.loading}</p>
      ) : (
        <section className="t-sc t-pkv">
          <Head title={pack.name} note={pack.published ? R.live : R.hidden}>
            {pack.published ? (
              <Sure key="pull" T={T} label={R.pull} ask={R.pullAsk} disabled={busy} onYes={() => publish(false)} testId="pack-pull" />
            ) : (
              <Sure key="publish" T={T} className="t-kc is-hi" label={R.publish} ask={fill(R.publishAsk, { n: pack.questions })} disabled={busy} onYes={() => publish(true)} testId="pack-publish" />
            )}
          </Head>
          <Pick
            label={R.parts}
            options={cats}
            value={at}
            text={(c) => `${T.cls[c]} ${pack.items.filter((x) => x.category === c).length}`}
            onPick={(c) => {
              setCat(c);
              setShown(PAGE);
            }}
            testId="pack-part"
          />
          {items.slice(0, shown).map((x, i) => (
            <QuestionCard
              key={x.id}
              T={T}
              no={x.no}
              testId={`pack-q-${x.no}`}
              kind={
                <>
                  <span lang="ja">{KIND_JA[x.kind]}</span> {KIND_NAME[locale][x.kind]}
                </>
              }
              tags={
                <Link href={adminQuestionPath(x.id, "/edit")} className="t-ln">
                  {R.fix}
                </Link>
              }
              // Satu bacaan untuk beberapa soal ditulis sekali, di soal pertamanya.
              q={{ passage: i && items[i - 1].passage === x.passage ? "" : x.passage, stem: x.stem, target: x.target, options: x.options, answer: x.answer, explanation: x.explanation, translation: x.translation }}
              hasPassage={false}
              media={
                (x.audio_asset_id || x.image_asset_id) && (
                  <div className="t-media">
                    {x.audio_asset_id && <AudioPlayer assetId={x.audio_asset_id} clip={x.audio_start_ms != null && x.audio_end_ms != null ? { start: x.audio_start_ms / 1000, end: x.audio_end_ms / 1000 } : null} />}
                    {x.image_asset_id && <MediaImage assetId={x.image_asset_id} alt={T.stem} />}
                  </div>
                )
              }
              fixed
              locked
              busy={false}
              onSave={async () => false}
            />
          ))}
          {items.length > shown && (
            <button type="button" className="t-kc is-wide" onClick={() => setShown((n) => n + PAGE)} data-testid="pack-more">
              {fill(T.moreRows, { n: Math.min(PAGE, items.length - shown) })}
            </button>
          )}
        </section>
      )}
    </div>
  );
}
