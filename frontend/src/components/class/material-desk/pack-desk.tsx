"use client";

/** Tinjau isi satu paket simulasi (docs/207): semua soal per bagian, lengkap dengan bacaan, audio, kunci, dan pembahasannya, lalu diterbitkan ke siswa. */
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { fill } from "@/components/course/jlpt-text";
import { AudioPlayer } from "@/components/media/audio-player";
import { QuestionImage } from "@/components/media/question-image";
import { api } from "@/lib/api";
import { examSetupHref, prepHref } from "@/lib/exam-room";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { adminQuestionPath } from "@/lib/question-links";
import { TRANSLATE_LANGS } from "@/lib/translate-langs";
import { categorySchema, type Category } from "@/lib/schemas";
import { KIND_JA, KIND_NAME, type DeskText } from "./desk-text";
import { PackParts } from "./pack-parts";
import { packSchema } from "./pack-section";
import { Head, Notice, Pick, Sure, message, type NoticeData } from "./parts";
import { QuestionCard } from "./question-card";

const CATS: Category[] = ["kanji", "vocabulary", "grammar", "reading", "listening"];
const PAGE = 10;
const viewSchema = packSchema.extend({
  items: z.array(
    z.object({
      id: z.string(), no: z.number(), category: categorySchema, kind: z.string(), prompt: z.string(), stem: z.string(), target: z.string(), passage: z.string(),
      options: z.array(z.string()), answer: z.number(), explanation: z.string(), translation: z.string(), tip: z.string(),
      audio_asset_id: z.string().nullable(), audio_start_ms: z.number().nullable(), audio_end_ms: z.number().nullable(), image_asset_id: z.string().nullable(),
    }),
  ),
});
type View = z.infer<typeof viewSchema>;

const TEXT: Record<AuthLocale, { back: string; hidden: string; some: string; live: string; parts: string; publish: string; publishAsk: string; pull: string; pullAsk: string; published: string; pulled: string; fix: string; rooms: string; sim: string; prep: string; langs: string; langsNote: string; langAsk: string; langReady: string; langOf: string; langStop: string; langMake: string; langStuck: string; langDone: string }> = {
  id: {
    back: "Semua materi", hidden: "Masih ditinjau. Siswa belum melihat paket ini.", some: "Sebagian sudah terbit ke Persiapan. Simulasinya belum terlihat siswa.", live: "Sudah terbit. Siswa bisa memilih paket ini.", parts: "Bagian",
    publish: "Terbitkan lengkap", publishAsk: "Semua siswa akan bisa mengerjakan {n} soal di paket ini, di Simulasi dan di Persiapan. Terbitkan?",
    pull: "Tarik ke tahap tinjau", pullAsk: "Siswa tidak akan melihat paket ini lagi. Riwayat nilainya tetap. Tarik?",
    published: "Paket sudah terbit.", pulled: "Paket ditarik. Hanya akun official yang melihatnya.", fix: "Ubah soal",
    rooms: "Setelah terbit lengkap, paket ini tampil utuh di Simulasi, dan setiap kategorinya masuk ke Persiapan dengan nomornya sendiri.", sim: "Buka di Simulasi", prep: "Buka di Persiapan",
    langs: "Bahasa siswa", langsNote: "Terjemahan kalimat, pembahasan, dan コツ dibuat AI satu kali per bahasa, lalu disimpan untuk semua siswa. Sesudah itu kelas tidak memanggil AI lagi untuk paket ini. Pembahasan yang kamu ubah perlu disiapkan lagi.",
    langAsk: "Siapkan {n} soal dalam {lang}? Perkiraan pemakaian AI sekitar {k} ribu token, dibayar satu kali.", langReady: "Siap", langOf: "{a} dari {b} soal", langStop: "Hentikan", langMake: "Siapkan",
    langStuck: "Berhenti di {a} dari {b} soal. AI belum bisa menyelesaikan sisanya. Coba lagi nanti.", langDone: "{lang} siap untuk semua siswa.",
  },
  en: {
    back: "All materials", hidden: "Still in review. Students do not see this pack yet.", some: "Part of this pack is in Preparation. Students do not see the simulation yet.", live: "Published. Students can choose this pack.", parts: "Section",
    publish: "Publish everything", publishAsk: "Every student will be able to take the {n} questions in this pack, in Simulation and in Preparation. Publish?",
    pull: "Move back to review", pullAsk: "Students will no longer see this pack. Their scores stay. Move it back?",
    published: "The pack is published.", pulled: "The pack was moved back. Only the official account sees it.", fix: "Edit question",
    rooms: "Once everything is published, this pack appears whole in Simulation, and each category goes to Preparation under its own number.", sim: "Open in Simulation", prep: "Open in Preparation",
    langs: "Student languages", langsNote: "AI translates the sentences, explanations, and コツ once per language and saves them for every student. After that the classroom no longer calls AI for this pack. An explanation you edit has to be prepared again.",
    langAsk: "Prepare {n} questions in {lang}? Estimated AI use is about {k} thousand tokens, paid once.", langReady: "Ready", langOf: "{a} of {b} questions", langStop: "Stop", langMake: "Prepare",
    langStuck: "Stopped at {a} of {b} questions. AI could not finish the rest. Try again later.", langDone: "{lang} is ready for every student.",
  },
  ja: {
    back: "すべての教材", hidden: "確認中です。学習者にはまだ見えません。", some: "一部を試験準備に公開中です。模擬試験はまだ見えません。", live: "公開中です。学習者がこのパックを選べます。", parts: "科目",
    publish: "すべて公開する", publishAsk: "すべての学習者が、模擬試験と試験準備でこのパックの{n}問を解けるようになります。公開しますか。",
    pull: "確認中に戻す", pullAsk: "学習者にはこのパックが見えなくなります。成績は残ります。戻しますか。",
    published: "パックを公開しました。", pulled: "パックを確認中に戻しました。公式アカウントだけに見えます。", fix: "問題を直す",
    rooms: "すべて公開すると、模擬試験にはパック全体が出て、試験準備には科目ごとに番号が付いて入ります。", sim: "模擬試験で開く", prep: "試験準備で開く",
    langs: "学習者の言語", langsNote: "文の訳、解説、コツは言語ごとにAIが一度だけ作り、すべての学習者のために保存します。その後、このパックでは教室からAIを呼びません。直した解説はもう一度準備が必要です。",
    langAsk: "{n}問を{lang}で準備しますか。AIの使用量は約{k}千トークンで、支払いは一度だけです。", langReady: "準備済み", langOf: "{b}問中{a}問", langStop: "止める", langMake: "準備する",
    langStuck: "{b}問中{a}問で止まりました。残りはAIがまだ作れません。後でもう一度お試しください。", langDone: "{lang}はすべての学習者が使えます。",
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
      setPack((p) => p && { ...p, published: out.published, parts: out.parts });
      setNote({ tone: "ok", text: on ? R.published : R.pulled });
    } catch (err) {
      setNote({ tone: "warn", text: message(err, T.notSaved) });
    }
    setBusy(false);
  }

  async function setPart(c: Category, on: boolean) {
    setBusy(true);
    setNote(null);
    try {
      const out = await api(`/admin/exam-packs/${id}/parts/${c}`, packSchema, { method: "PUT", body: { published: on } });
      setPack((p) => p && { ...p, published: out.published, parts: out.parts });
    } catch (err) {
      setNote({ tone: "warn", text: message(err, T.notSaved) });
    }
    setBusy(false);
  }

  // Di paket, catatan singkat soalnya adalah コツ: trik mengerjakan yang juga dilihat siswa di Persiapan (docs/208)
  const C = useMemo(() => ({ ...T, point: "コツ" }), [T]);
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
          <Head title={pack.name} note={pack.published ? R.live : pack.parts.length ? R.some : R.hidden}>
            {pack.published ? (
              <Sure key="pull" T={T} label={R.pull} ask={R.pullAsk} disabled={busy} onYes={() => publish(false)} testId="pack-pull" />
            ) : (
              <Sure key="publish" T={T} className="t-kc is-hi" label={R.publish} ask={fill(R.publishAsk, { n: pack.questions })} disabled={busy} onYes={() => publish(true)} testId="pack-publish" />
            )}
          </Head>
          <p className="t-pkn" data-testid="pack-rooms">
            {R.rooms}{" "}
            <Link href={examSetupHref(pack.exam === "jft" ? "jft" : "jlpt", { level: pack.level })} className="t-ln">
              {R.sim}
            </Link>{" "}
            <Link href={pack.exam === "jft" ? "/exam?type=prep&exam=jft#pilih" : prepHref(pack.level ?? 1)} className="t-ln">
              {R.prep}
            </Link>
          </p>
          <PackParts T={T} id={id} cats={cats} count={(c) => pack.items.filter((x) => x.category === c).length} published={pack.published} parts={pack.parts} busy={busy} onSet={setPart} />
          <PackLangs T={T} R={R} id={id} />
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
              T={C}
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
              q={{ passage: i && items[i - 1].passage === x.passage ? "" : x.passage, stem: x.stem, target: x.target, options: x.options, answer: x.answer, explanation: x.explanation, translation: x.translation, point: x.tip || undefined }}
              hasPassage={false}
              listening={x.category === "listening"}
              media={
                (x.audio_asset_id || x.image_asset_id) && (
                  <div className="t-media">
                    {x.audio_asset_id && <AudioPlayer assetId={x.audio_asset_id} clip={x.audio_start_ms != null && x.audio_end_ms != null ? { start: x.audio_start_ms / 1000, end: x.audio_end_ms / 1000 } : null} />}
                    {x.image_asset_id && <QuestionImage assetId={x.image_asset_id} alt={T.stem} />}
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

const langSchema = z.object({ lang: z.string(), ready: z.number() });
const langsSchema = z.object({ total: z.number(), chars: z.number(), langs: z.array(langSchema) });

/** Bahasa siswa untuk paket ini (docs/208): disiapkan sekali per bahasa oleh akun official, tidak pernah berjalan sendiri. */
function PackLangs({ T, R, id }: { T: DeskText; R: (typeof TEXT)[AuthLocale]; id: string }) {
  const [state, setState] = useState<z.infer<typeof langsSchema> | null>(null);
  const [running, setRunning] = useState<string | null>(null);
  const [note, setNote] = useState<NoticeData | null>(null);
  const stop = useRef(false);
  useEffect(() => {
    let alive = true;
    api(`/admin/exam-packs/${id}/languages`, langsSchema)
      .then((d) => alive && setState(d))
      .catch(() => undefined); // tanpa daftar bahasa, isi paket tetap bisa ditinjau
    return () => {
      alive = false;
      stop.current = true;
    };
  }, [id]);
  if (!state) return null;
  const { total } = state;
  const readyOf = (lang: string) => state.langs.find((x) => x.lang === lang)?.ready ?? 0;

  async function make(lang: string, label: string) {
    stop.current = false;
    setRunning(lang);
    setNote(null);
    let ready = readyOf(lang);
    try {
      while (ready < total && !stop.current) {
        const out = await api(`/admin/exam-packs/${id}/languages`, langSchema, { method: "POST", body: { lang } });
        setState((s) => s && { ...s, langs: s.langs.map((x) => (x.lang === lang ? out : x)) });
        if (out.ready <= ready) {
          setNote({ tone: "warn", text: fill(R.langStuck, { a: out.ready, b: total }) });
          break;
        }
        ready = out.ready;
      }
      if (ready >= total) setNote({ tone: "ok", text: fill(R.langDone, { lang: label }) });
    } catch (err) {
      setNote({ tone: "warn", text: message(err, T.notSaved) });
    }
    setRunning(null);
  }

  return (
    <div className="t-pkl" data-testid="pack-langs">
      <h3>{R.langs}</h3>
      <p className="t-pkn">{R.langsNote}</p>
      {note && <Notice {...note} testId="pack-lang-note" />}
      <ul>
        {TRANSLATE_LANGS.map(({ code, label }) => {
          const ready = readyOf(code);
          const left = total - ready;
          return (
            <li key={code} data-testid={`pack-lang-${code}`}>
              <b>{label}</b>
              <span>{left ? fill(R.langOf, { a: ready, b: total }) : R.langReady}</span>
              {running === code ? (
                <button type="button" className="t-ln" onClick={() => (stop.current = true)} data-testid="pack-lang-stop">
                  {R.langStop}
                </button>
              ) : (
                left > 0 && (
                  <Sure T={T} label={R.langMake} ask={fill(R.langAsk, { n: left, lang: label, k: Math.max(1, Math.ceil((state.chars * (left / total) * 2.5) / 1000)) })} disabled={running !== null} onYes={() => void make(code, label)} testId={`pack-lang-make-${code}`} />
                )
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
