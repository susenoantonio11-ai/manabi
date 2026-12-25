"use client";

/**
 * Papan Kosakata Interaktif di Smartboard Smart Classroom (docs/114), pasangan papan Kanji (docs/71). Satu kata = lima
 * langkah di papan hijau yang sama: 意味 (arti dan suara), 漢字 (kanji penyusunnya), 例文 (kartu kalimat dibalik),
 * 使う (mengisi kalimat contoh dengan kata yang tepat), 勝負 (mencocokkan kata satu pertemuan).
 *
 * Semua data nyata. Hasil 使う dan 勝負 masuk ke jadwal ulang kata, sekali per kata selama ruang terbuka. Tanda langkah
 * selesai tersimpan di perangkat per akun. Tidak ada suara otomatis (docs/64).
 */
import { useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowRight, BookText, Check, ChevronLeft, ChevronRight, MessageSquareText, PenLine, RotateCcw, Sprout, Swords, Volume2 } from "lucide-react";
import { BoardSoundContext } from "@/components/class/ai-virtual-room";
import { fill } from "@/components/course/jlpt-text";
import { AiBadge } from "@/components/kanji/kanji-bits";
import { MatchGame, useBoardDone } from "@/components/kanji/kanji-live-board";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import type { KanjiFull } from "@/lib/kanji-library-schemas";
import type { VocabDetail, VocabExample, VocabWord } from "@/lib/vocab-schemas";
import { isAiMeaning, kanjiOf, meaningOf, recordAnswer } from "./vocab-class-data";
import { VOCAB_MASTER_TEXT, type VocabMasterText } from "./vocab-master-text";
import { clozeOf, shuffle } from "./vocab-quiz";
import "./vocab-board.css";

const k = (key: string) => key as I18nKey;
const STEPS = [
  { id: "meaning", ja: "意味", icon: BookText },
  { id: "parts", ja: "漢字", icon: Sprout },
  { id: "sentences", ja: "例文", icon: MessageSquareText },
  { id: "use", ja: "使う", icon: PenLine },
  { id: "match", ja: "勝負", icon: Swords },
] as const;
type Step = (typeof STEPS)[number]["id"];
type Listen = (text: string) => ReactNode;

export function VocabLiveBoard({
  userId,
  word,
  detail,
  parts,
  meeting,
  pool,
  meetingLabel,
  busy,
  onPick,
  onNext,
  onMastered,
}: {
  userId: string;
  word: VocabWord;
  /** Data lengkap kata. null = masih dimuat. */
  detail: VocabDetail | null;
  /** Kanji penyusun kata. undefined = masih dimuat. */
  parts: KanjiFull[] | undefined;
  /** Kata di pertemuan yang sama. */
  meeting: VocabWord[];
  /** Semua kata di set ini, untuk pilihan jawaban. */
  pool: VocabWord[];
  meetingLabel: string;
  busy: boolean;
  onPick: (w: VocabWord) => void;
  /** Kata berikutnya. null = kata terakhir. */
  onNext: (() => void) | null;
  onMastered: () => void;
}) {
  const { t, locale } = useI18n();
  const T = VOCAB_MASTER_TEXT[locale];
  const sound = useContext(BoardSoundContext);
  const { done, mark } = useBoardDone<Step>("vocabulary", userId);
  const id = word.vocabulary_id!;
  const [at, setAt] = useState<{ id: string; step: Step | "finish" }>({ id, step: "meaning" });
  const graded = useRef(new Set<string>());
  const [failed, setFailed] = useState(false);
  const step = at.id === id ? at.step : "meaning";
  const mine = done[id] ?? [];
  const go = (s: Step | "finish") => setAt({ id, step: s });
  const i = STEPS.findIndex((s) => s.id === step);
  const next = () => {
    if (step === "meaning" || step === "parts") mark(id, step);
    go(STEPS[i + 1]?.id ?? "finish");
  };
  const idx = meeting.findIndex((w) => w.vocabulary_id === id);
  const left = STEPS.filter((s) => !mine.includes(s.id));

  // Satu kata dinilai sekali selama ruang terbuka
  const record = async (wordId: string, right: boolean) => {
    const w = pool.find((x) => x.vocabulary_id === wordId);
    if (!w || graded.current.has(wordId)) return;
    graded.current.add(wordId);
    try {
      await recordAnswer(w, right);
    } catch (e) {
      graded.current.delete(wordId);
      throw e;
    }
  };

  const listen: Listen = (text) => (
    <button type="button" className="kjb-ear" onClick={() => sound.speak(text)} disabled={!sound.canSpeak} aria-label={`${T.listen} ${text}`}>
      <Volume2 className="size-4" aria-hidden />
    </button>
  );

  const body = (d: VocabDetail): ReactNode => {
    if (step === "meaning")
      return (
        <div className="vb-meaning">
          <p className="vb-term" lang="ja">
            {d.term}
          </p>
          <p className="vb-reading">
            <span lang="ja">{d.reading}</span> {listen(d.term)}
          </p>
          <p className="kjb-meaning">
            {meaningOf(d, locale)} {isAiMeaning(d, locale) && <AiBadge />}
          </p>
          {d.category_label && <p>{d.category_label}</p>}
        </div>
      );
    if (step === "parts") return <Parts T={T} term={d.term} parts={parts} />;
    if (step === "sentences") return <Sentences key={id} T={T} examples={d.examples} listen={listen} onAll={() => mark(id, "sentences")} />;
    if (step === "use")
      return (
        <Use
          key={id}
          T={T}
          d={d}
          pool={pool}
          onUnderstood={() => mark(id, "use")}
          onAnswer={(right) => {
            if (right) mark(id, "use");
            record(id, right).catch(() => setFailed(true));
          }}
        />
      );
    if (step === "match")
      return (
        <MatchGame
          key={id}
          prefix="vocabulary"
          current={id}
          cards={meeting.map((w) => ({ id: w.vocabulary_id!, front: w.term, meaning: meaningOf(w, locale), reading: w.reading }))}
          lead={T.boardMatchLead}
          onResult={record}
          onDone={() => mark(id, "match")}
        />
      );
    return (
      <div className="kjb-finish" data-testid="vocabulary-board-finish">
        <p className={`vb-seal${left.length ? "" : " is-clear"}`} lang="ja">
          {d.term}
        </p>
        <p className="kjb-praise" lang="ja">
          {left.length ? "もう少し！" : "よくできました！"}
        </p>
        <p>{left.length ? fill(T.notYet, { n: left.length }) : fill(T.cleared, { c: d.term })}</p>
        <div className="kjb-actions">
          {left.length ? (
            <button type="button" className="kjb-btn" onClick={() => go(left[0].id)} data-testid="vocabulary-board-resume">
              <RotateCcw className="size-4" aria-hidden /> {t(k("kanjiLive.resume"))}
            </button>
          ) : d.status === "mastered" ? (
            <span className="kjb-ok">
              <Check className="size-4" aria-hidden /> {t(k("kanjiLive.masteredAlready"))}
            </span>
          ) : (
            <button type="button" className="kjb-btn" disabled={busy} onClick={onMastered} data-testid="vocabulary-board-mastered">
              <Check className="size-4" aria-hidden /> {t(k("kanjiLive.markMastered"))}
            </button>
          )}
          {onNext && (
            <button type="button" className="kjb-btn is-main" onClick={onNext} data-testid="vocabulary-board-next-word">
              {T.nextWord} <ArrowRight className="size-4" aria-hidden />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="kjb" data-testid="vocabulary-live-board" data-step={step}>
      <nav className="kjb-steps" aria-label={T.boardSteps}>
        {STEPS.map(({ id: s, ja, icon: Icon }) => {
          const ok = mine.includes(s);
          return (
            <button key={s} type="button" className={ok ? "is-done" : undefined} aria-current={step === s ? "step" : undefined} onClick={() => go(s)} data-testid={`vocabulary-step-${s}`} data-done={ok}>
              {ok ? <Check className="size-4" aria-label={t(k("classDash.done"))} /> : <Icon className="size-4" aria-hidden />}
              <b lang="ja">{ja}</b>
              <small>{T.steps[s]}</small>
            </button>
          );
        })}
      </nav>
      <div className="avr-chalk kjb-board">
        {detail ? body(detail) : <p className="kjb-lead">{t(k("explainer.loading"))}</p>}
        {detail && step !== "finish" && (
          <div className="kjb-foot">
            <button type="button" className="kjb-btn is-main" onClick={next} data-testid="vocabulary-board-next">
              {t(k(i === STEPS.length - 1 ? "kanjiLive.result" : "kanjiLive.next"))} <ArrowRight className="size-4" aria-hidden />
            </button>
          </div>
        )}
      </div>
      {failed && (
        <p className="mcl-note" role="alert">
          {T.saveFailed}
        </p>
      )}
      <nav className="kjb-strip vb-strip" aria-label={meetingLabel}>
        <b>{meetingLabel}</b>
        <button type="button" className="kjb-arrow" disabled={idx <= 0} onClick={() => onPick(meeting[idx - 1])} aria-label={t(k("dokkai.prev"))}>
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <ol>
          {meeting.map((w) => {
            const n = STEPS.filter((s) => done[w.vocabulary_id!]?.includes(s.id)).length;
            const on = w.vocabulary_id === id;
            return (
              <li key={w.vocabulary_id}>
                <button
                  type="button"
                  className={`kj-tile is-${w.status ?? "new"}${on ? " is-on" : ""}`}
                  aria-current={on ? "true" : undefined}
                  aria-label={`${w.term}, ${meaningOf(w, locale)}, ${n}/${STEPS.length}`}
                  onClick={() => onPick(w)}
                  data-testid="vocabulary-board-tile"
                >
                  <span lang="ja">{w.term}</span>
                  <i style={{ width: `${(n / STEPS.length) * 100}%` }} aria-hidden />
                </button>
              </li>
            );
          })}
        </ol>
        <button type="button" className="kjb-arrow" disabled={idx >= meeting.length - 1} onClick={() => onPick(meeting[idx + 1])} aria-label={t(k("dokkai.next"))}>
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </nav>
      <p className="avc-note">{T.boardNote}</p>
    </div>
  );
}

function Parts({ T, term, parts }: { T: VocabMasterText; term: string; parts: KanjiFull[] | undefined }) {
  const { t, locale } = useI18n();
  if (!kanjiOf(term).length || parts?.length === 0) return <p className="kjb-lead">{T.noParts}</p>;
  if (!parts) return <p className="kjb-lead">{t(k("explainer.loading"))}</p>;
  return (
    <div className="vb-parts" data-testid="vocabulary-board-parts">
      {parts.map((c) => (
        <div key={c.character}>
          <span className="kjb-big" lang="ja">
            {c.character}
          </span>
          <b>{(locale === "id" && c.meaning_id) || c.meanings_en.slice(0, 2).join(", ")}</b>
          {locale === "id" && c.meaning_id && c.meaning_id_origin === "ai_generated" && <AiBadge />}
          <span lang="ja">{[c.on[0], c.kun[0]].flatMap((r) => (r ? [r.reading] : [])).join("・")}</span>
        </div>
      ))}
    </div>
  );
}

const Understood = ({ T, text, onClick }: { T: VocabMasterText; text: string; onClick: () => void }) => (
  <div className="kjb-finish">
    <p>{text}</p>
    <button type="button" className="kjb-btn" onClick={onClick} data-testid="vocabulary-board-understood">
      <Check className="size-4" aria-hidden /> {T.understood}
    </button>
  </div>
);

function Sentences({ T, examples, listen, onAll }: { T: VocabMasterText; examples: VocabExample[]; listen: Listen; onAll: () => void }) {
  const { locale } = useI18n();
  const [open, setOpen] = useState<number[]>([]);
  const shown = examples.slice(0, 3);
  if (!shown.length) return <Understood T={T} text={T.sentenceNone} onClick={onAll} />;
  const flip = (i: number) => {
    const n = open.includes(i) ? open.filter((x) => x !== i) : [...open, i];
    setOpen(n);
    if (n.length === shown.length) onAll();
  };
  return (
    <div className="vb-sentences">
      <p className="kjb-lead">{T.guess}</p>
      <ul>
        {shown.map((ex, i) => {
          const on = open.includes(i);
          return (
            <li key={ex.ja}>
              <button type="button" aria-expanded={on} onClick={() => flip(i)} data-testid="vocabulary-board-sentence">
                <span lang="ja">{ex.ja}</span>
                <span>
                  {on ? exampleTr(ex, locale) || "—" : T.flip} {on && locale === "id" && ex.id && ex.id_origin === "ai_generated" && <AiBadge />}
                </span>
              </button>
              {listen(ex.ja)}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export const exampleTr = (ex: VocabExample, locale: string) => (locale === "id" ? ex.id || ex.en : ex.en || ex.id);

/** Kalimat contoh yang katanya ditutup. Pilihannya kata lain dari set yang sama, dengan jenis kata yang sama bila cukup. */
function Use({ T, d, pool, onUnderstood, onAnswer }: { T: VocabMasterText; d: VocabDetail; pool: VocabWord[]; onUnderstood: () => void; onAnswer: (right: boolean) => void }) {
  const { locale } = useI18n();
  const cloze = useMemo(() => clozeOf(d.term, d.examples), [d.term, d.examples]);
  const [options] = useState(() => {
    if (!cloze) return [];
    const others = shuffle(pool.filter((w) => w.term !== d.term && !cloze.example.ja.includes(w.term)));
    const terms = [...others.filter((w) => w.category === d.category), ...others].map((w) => w.term);
    return shuffle([d.term, ...[...new Set(terms)].slice(0, 3)]);
  });
  const [picked, setPicked] = useState<string | null>(null);
  if (!cloze || options.length < 2) return <Understood T={T} text={T.useNone} onClick={onUnderstood} />;
  const tr = exampleTr(cloze.example, locale);
  const right = picked === d.term;
  return (
    <div className="vb-use" data-testid="vocabulary-board-use">
      <p className="kjb-lead">{T.useAsk}</p>
      <p className="vb-cloze" lang="ja">
        {cloze.before}
        <b>{picked ? cloze.mark : "（　　）"}</b>
        {cloze.after}
      </p>
      {tr && <p>{tr}</p>}
      <div className="vb-options" lang="ja">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            disabled={picked !== null}
            className={picked === null ? undefined : o === d.term ? "is-right" : o === picked ? "is-wrong" : undefined}
            onClick={() => {
              setPicked(o);
              onAnswer(o === d.term);
            }}
            data-right={o === d.term || undefined}
            data-testid="vocabulary-board-option"
          >
            {o}
          </button>
        ))}
      </div>
      <p aria-live="polite" className="vb-verdict">
        {picked !== null && (right ? T.right : fill(T.wrong, { a: d.term }))} {picked !== null && !right && <button type="button" className="kjb-btn" onClick={() => setPicked(null)}>{T.again}</button>}
      </p>
      {cloze.changed && <p>{T.useChanged}</p>}
    </div>
  );
}
