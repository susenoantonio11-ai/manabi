"use client";

/**
 * Papan Kanji Interaktif di Smartboard Smart Classroom (user 2026-12-23, docs/71). Satu kanji = lima langkah di papan
 * hijau yang sama: 見る (animasi goresan), 書く (menulis goresan demi goresan, dicek dari data KanjiVG), 字源 (asal-usul
 * Wiktionary dengan sumbernya), ことば (kartu kosakata dibalik), 勝負 (mencocokkan kanji satu pertemuan, dihitung waktunya).
 * Kesepuluh kanji pertemuan ada di bawah papan, jadi siswa berpindah kanji tanpa keluar ruang.
 *
 * Semua data nyata. Hasil 勝負 masuk ke status belajar kanji lewat API review yang sama dengan kuis, sekali per kanji
 * selama ruang terbuka. Tanda langkah selesai tersimpan di perangkat per akun. Tidak ada suara otomatis (docs/64).
 */
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Eye, PenLine, RotateCcw, Sprout, Swords, Timer, Volume2, WalletCards } from "lucide-react";
import { BoardSoundContext } from "@/components/class/ai-virtual-room";
import { StrokeOrder } from "@/components/cards/stroke-order";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import type { KanjiCard, KanjiFull } from "@/lib/kanji-library-schemas";
import { AiBadge } from "./kanji-bits";
import { KanjiOrigin } from "./kanji-origin";
import { sendReview } from "./kanji-practice";

const k = (key: string) => key as I18nKey;
const STEPS = [
  { id: "look", ja: "見る", icon: Eye },
  { id: "write", ja: "書く", icon: PenLine },
  { id: "origin", ja: "字源", icon: Sprout },
  { id: "words", ja: "ことば", icon: WalletCards },
  { id: "match", ja: "勝負", icon: Swords },
] as const;
type Step = (typeof STEPS)[number]["id"];
type Done = Record<string, Step[]>;
const PAIRS = 5;

/** Langkah yang sudah selesai per kanji, disimpan di perangkat ini per akun. */
function useDone(userId: string) {
  const key = `manabi.kanji.board.${userId}`;
  const [done, setDone] = useState<Done>({});
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- dibaca setelah hydration
      setDone(JSON.parse(window.localStorage.getItem(key) ?? "{}") as Done);
    } catch {
      /* localStorage diblokir atau rusak: mulai dari kosong */
    }
  }, [key]);
  const mark = (char: string, step: Step) =>
    setDone((cur) => {
      if (cur[char]?.includes(step)) return cur;
      const next = { ...cur, [char]: [...(cur[char] ?? []), step] };
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* localStorage diblokir */
      }
      return next;
    });
  return { done, mark };
}

export function KanjiLiveBoard({
  userId,
  card,
  detail,
  meeting,
  meetingLabel,
  meaning,
  busy,
  onPick,
  onNext,
  onMastered,
}: {
  userId: string;
  card: KanjiCard;
  /** Data lengkap kanji. null = masih dimuat. */
  detail: KanjiFull | null;
  /** Kanji di pertemuan yang sama. */
  meeting: KanjiCard[];
  meetingLabel: string;
  meaning: (c: Pick<KanjiCard, "meaning_id" | "meanings_en">) => string;
  busy: boolean;
  onPick: (c: KanjiCard) => void;
  /** Kanji berikutnya di modul. null = kanji terakhir. */
  onNext: (() => void) | null;
  onMastered: () => void;
}) {
  const { t } = useI18n();
  const sound = useContext(BoardSoundContext);
  const { done, mark } = useDone(userId);
  const [at, setAt] = useState<{ char: string; step: Step | "finish" }>({ char: card.character, step: "look" });
  const reviewed = useRef(new Set<string>());
  const char = card.character;
  const step = at.char === char ? at.step : "look";
  const mine = done[char] ?? [];
  const go = (s: Step | "finish") => setAt({ char, step: s });
  const i = STEPS.findIndex((s) => s.id === step);
  const next = () => {
    if (step === "look" || step === "origin") mark(char, step);
    go(STEPS[i + 1]?.id ?? "finish");
  };
  const idx = meeting.findIndex((c) => c.character === char);
  const cleared = STEPS.every((s) => mine.includes(s.id));

  const listen = (text: string) => (
    <button type="button" className="kjb-ear" onClick={() => sound.speak(text)} disabled={!sound.canSpeak} aria-label={`${t(k("kanjiEco.listen"))} ${text}`}>
      <Volume2 className="size-4" aria-hidden />
    </button>
  );
  const gloss = (d: KanjiFull) => (
    <>
      {meaning(d)} {d.meaning_id && d.meaning_id_origin === "ai_generated" && <AiBadge />}
    </>
  );

  const body = (d: KanjiFull): ReactNode => {
    if (step === "look")
      return (
        <div className="kjb-look">
          <StrokeOrder key={char} char={char} only="watch" board />
          <div className="kjb-facts">
            <p className="kjb-meaning">{gloss(d)}</p>
            <dl>
              {(
                [
                  ["音", d.on],
                  ["訓", d.kun],
                ] as const
              ).map(([label, rs]) => (
                <div key={label}>
                  <dt lang="ja">{label}</dt>
                  <dd>
                    {rs.length
                      ? rs.slice(0, 4).map((r) => (
                          <span key={r.reading} className="kjb-read">
                            {listen(r.plain || r.reading)} <b lang="ja">{r.reading}</b> <small>{r.romaji}</small>
                          </span>
                        ))
                      : "—"}
                  </dd>
                </div>
              ))}
              {d.radical && (
                <div>
                  <dt lang="ja">部首</dt>
                  <dd>
                    <b lang="ja">{d.radical}</b> <small>{d.radical_name}</small>
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      );
    if (step === "write")
      return (
        <div className="kjb-write">
          <p className="kjb-lead">
            {t(k("kanjiLive.writeLead"), { char })} <span>{gloss(d)}</span>
          </p>
          <StrokeOrder key={char} char={char} only="practice" board onFinish={() => mark(char, "write")} />
        </div>
      );
    if (step === "origin")
      return (
        <div className="kjb-origin">
          <span className="kjb-big" lang="ja">
            {char}
          </span>
          <KanjiOrigin char={char} compact />
        </div>
      );
    if (step === "words") return <Words key={char} d={d} listen={listen} onAll={() => mark(char, "words")} />;
    if (step === "match")
      return (
        <Match
          key={char}
          card={card}
          pool={meeting}
          meaning={meaning}
          onResult={(c, right) => {
            if (reviewed.current.has(c)) return Promise.resolve();
            reviewed.current.add(c);
            return sendReview(c, right ? "good" : "again", "meaning").then(
              () => undefined,
              (e) => {
                reviewed.current.delete(c);
                throw e;
              },
            );
          }}
          onDone={() => mark(char, "match")}
        />
      );
    return (
      <div className="kjb-finish" data-testid="kanji-board-finish">
        <svg viewBox="0 0 120 120" aria-hidden className={cleared ? "is-clear" : undefined}>
          <circle cx="60" cy="60" r="52" pathLength={1} />
          <circle cx="60" cy="60" r="38" pathLength={1} />
          <text x="60" y="75" textAnchor="middle" lang="ja">
            {char}
          </text>
        </svg>
        <p className="kjb-praise" lang="ja">
          {cleared ? "よくできました！" : "もう少し！"}
        </p>
        <p>{cleared ? t(k("kanjiLive.cleared"), { char }) : t(k("kanjiLive.notYet"), { n: STEPS.length - STEPS.filter((s) => mine.includes(s.id)).length })}</p>
        <div className="kjb-actions">
          {cleared ? (
            d.status === "mastered" ? (
              <span className="kjb-ok">
                <Check className="size-4" aria-hidden /> {t(k("kanjiLive.masteredAlready"))}
              </span>
            ) : (
              <button type="button" className="kjb-btn" disabled={busy} onClick={onMastered} data-testid="kanji-board-mastered">
                <Check className="size-4" aria-hidden /> {t(k("kanjiLive.markMastered"))}
              </button>
            )
          ) : (
            <button type="button" className="kjb-btn" onClick={() => go(STEPS.find((s) => !mine.includes(s.id))!.id)} data-testid="kanji-board-resume">
              <RotateCcw className="size-4" aria-hidden /> {t(k("kanjiLive.resume"))}
            </button>
          )}
          {onNext && (
            <button type="button" className="kjb-btn is-main" onClick={onNext} data-testid="kanji-board-next-kanji">
              {t(k("kanjiLive.nextKanji"))} <ArrowRight className="size-4" aria-hidden />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="kjb" data-testid="kanji-live-board" data-step={step}>
      <nav className="kjb-steps" aria-label={t(k("kanjiLive.steps"))}>
        {STEPS.map(({ id, ja, icon: Icon }) => {
          const ok = mine.includes(id);
          return (
            <button key={id} type="button" className={ok ? "is-done" : undefined} aria-current={step === id ? "step" : undefined} onClick={() => go(id)} data-testid={`kanji-step-${id}`} data-done={ok}>
              {ok ? <Check className="size-4" aria-label={t(k("classDash.done"))} /> : <Icon className="size-4" aria-hidden />}
              <b lang="ja">{ja}</b>
              <small>{t(k(`kanjiLive.${id}`))}</small>
            </button>
          );
        })}
      </nav>
      <div className="avr-chalk kjb-board">
        {detail ? body(detail) : <p className="kjb-lead">{t(k("explainer.loading"))}</p>}
        {detail && step !== "finish" && (
          <div className="kjb-foot">
            <button type="button" className="kjb-btn is-main" onClick={next} data-testid="kanji-board-next">
              {t(k(i === STEPS.length - 1 ? "kanjiLive.result" : "kanjiLive.next"))} <ArrowRight className="size-4" aria-hidden />
            </button>
          </div>
        )}
      </div>
      <nav className="kjb-strip" aria-label={meetingLabel}>
        <b>{meetingLabel}</b>
        <button type="button" className="kjb-arrow" disabled={idx <= 0} onClick={() => onPick(meeting[idx - 1])} aria-label={t(k("dokkai.prev"))}>
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <ol>
          {meeting.map((c) => {
            const n = STEPS.filter((s) => done[c.character]?.includes(s.id)).length;
            return (
              <li key={c.character}>
                <button
                  type="button"
                  className={`kj-tile is-${c.status}${c.character === char ? " is-on" : ""}`}
                  aria-current={c.character === char ? "true" : undefined}
                  aria-label={`${c.character}, ${meaning(c)}, ${n}/${STEPS.length}`}
                  onClick={() => onPick(c)}
                  data-testid="kanji-board-tile"
                >
                  <span lang="ja">{c.character}</span>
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
      <p className="avc-note">{t(k("kanjiLive.note"))}</p>
    </div>
  );
}

/** Kartu kosakata: tebak dulu bacaannya, lalu ketuk untuk membalik. */
function Words({ d, listen, onAll }: { d: KanjiFull; listen: (text: string) => ReactNode; onAll: () => void }) {
  const { t, locale } = useI18n();
  const words = d.words.slice(0, 6);
  const [open, setOpen] = useState<number[]>([]);
  if (!words.length)
    return (
      <div className="kjb-finish">
        <p>{t(k("kanjiEco.noWords"))}</p>
        <button type="button" className="kjb-btn" onClick={onAll}>
          <Check className="size-4" aria-hidden /> {t(k("kanjiLive.understood"))}
        </button>
      </div>
    );
  const flip = (i: number) => {
    const n = open.includes(i) ? open.filter((x) => x !== i) : [...open, i];
    setOpen(n);
    if (n.length === words.length) onAll();
  };
  return (
    <div className="kjb-words">
      <p className="kjb-lead">{t(k("kanjiLive.wordsLead"))}</p>
      <ul>
        {words.map((w, i) => {
          const on = open.includes(i);
          return (
            <li key={w.ja + w.reading} className={on ? "is-open" : undefined}>
              <button type="button" onClick={() => flip(i)} aria-expanded={on} data-testid="kanji-board-word">
                <span lang="ja" className="kjb-word">
                  {w.ja}
                </span>
                {on ? (
                  <>
                    <span lang="ja" className="kjb-yomi">
                      {w.reading}
                    </span>
                    <span className="kjb-tr">
                      {(locale === "id" ? w.id || w.en : w.en || w.id) ?? "—"} {locale === "id" && w.id && w.id_origin === "ai_generated" && <AiBadge />}
                    </span>
                  </>
                ) : (
                  <span className="kjb-ask">？</span>
                )}
              </button>
              {on && listen(w.ja)}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const shuffle = <T,>(xs: T[]) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
type Mode = "meaning" | "reading";
type Pair = { char: string; label: string };

/** Lima kanji dari pertemuan ini, kanji yang sedang dipelajari selalu ikut. Label kembar dilewati supaya jawabannya tunggal. */
function deal(card: KanjiCard, pool: KanjiCard[], label: (c: KanjiCard) => string): { left: Pair[]; right: Pair[] } {
  const pairs: Pair[] = [];
  for (const c of [card, ...shuffle(pool.filter((x) => x.character !== card.character))]) {
    const l = label(c);
    if (l && !pairs.some((p) => p.label === l) && pairs.length < PAIRS) pairs.push({ char: c.character, label: l });
  }
  return { left: shuffle(pairs), right: shuffle(pairs) };
}

/** Cocokkan kanji dengan arti atau bacaannya. Waktu berjalan sejak ketukan pertama. */
function Match({
  card,
  pool,
  meaning,
  onResult,
  onDone,
}: {
  card: KanjiCard;
  pool: KanjiCard[];
  meaning: (c: KanjiCard) => string;
  onResult: (char: string, right: boolean) => Promise<void>;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const [mode, setMode] = useState<Mode>("meaning");
  const labelOf = (m: Mode) => (c: KanjiCard) => (m === "meaning" ? meaning(c) : [c.onyomi[0], c.kunyomi[0]].filter(Boolean).join("・"));
  const [round, setRound] = useState(() => deal(card, pool, labelOf("meaning")));
  const [pick, setPick] = useState<{ side: "l" | "r"; char: string } | null>(null);
  const [solved, setSolved] = useState<string[]>([]);
  const [missed, setMissed] = useState<string[]>([]);
  const [misses, setMisses] = useState(0);
  const [combo, setCombo] = useState({ now: 0, best: 0 });
  const [wrong, setWrong] = useState<{ l: string; r: string } | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [failed, setFailed] = useState(false);
  const total = round.left.length;
  const over = solved.length === total;
  const running = !over && (pick !== null || solved.length > 0 || misses > 0);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);
  useEffect(() => {
    if (!wrong) return;
    const id = window.setTimeout(() => setWrong(null), 500);
    return () => window.clearTimeout(id);
  }, [wrong]);

  const restart = (m: Mode) => {
    setMode(m);
    setRound(deal(card, pool, labelOf(m)));
    setPick(null);
    setSolved([]);
    setMissed([]);
    setMisses(0);
    setCombo({ now: 0, best: 0 });
    setSeconds(0);
  };
  const tap = (side: "l" | "r", char: string) => {
    if (!pick || pick.side === side) return setPick({ side, char });
    const l = side === "l" ? char : pick.char;
    const r = side === "r" ? char : pick.char;
    setPick(null);
    if (l !== r) {
      setMissed((m) => [...m, l]);
      setMisses((n) => n + 1);
      setCombo((c) => ({ ...c, now: 0 }));
      setWrong({ l, r });
      return;
    }
    const n = [...solved, l];
    setSolved(n);
    setCombo((c) => ({ now: c.now + 1, best: Math.max(c.best, c.now + 1) }));
    onResult(l, !missed.includes(l)).catch(() => setFailed(true));
    if (n.length === total) onDone();
  };
  const cell = (side: "l" | "r", p: Pair) => {
    const ok = solved.includes(p.char);
    return (
      <button
        key={side + p.char}
        type="button"
        disabled={ok}
        aria-pressed={pick?.side === side && pick.char === p.char}
        className={`${ok ? "is-ok" : ""}${wrong?.[side] === p.char ? " is-wrong" : ""}`}
        lang={side === "l" || mode === "reading" ? "ja" : undefined}
        onClick={() => tap(side, p.char)}
        data-testid={`kanji-match-${side}`}
        data-char={p.char}
      >
        {side === "l" ? p.char : p.label}
      </button>
    );
  };
  return (
    <div className="kjb-match" data-testid="kanji-match">
      <div className="kjb-match__bar">
        <div className="kjb-seg" role="group" aria-label={t(k("kanjiLive.match"))}>
          {(["meaning", "reading"] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => restart(m)}>
              {t(k(`kanjiLive.by_${m}`))}
            </button>
          ))}
        </div>
        <span>
          <Timer className="inline size-4" aria-hidden /> {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </span>
        <span>{t(k("kanjiLive.combo"), { n: combo.now })}</span>
        <span>{t(k("kanjiLive.misses"), { n: misses })}</span>
      </div>
      {over ? (
        <div className="kjb-finish" data-testid="kanji-match-over" role="status">
          <p className="kjb-praise" lang="ja">
            {misses ? "よくできました！" : "満点！"}
          </p>
          <p>{t(k("kanjiLive.score"), { s: seconds, n: misses, c: combo.best })}</p>
          <button type="button" className="kjb-btn" onClick={() => restart(mode)}>
            <RotateCcw className="size-4" aria-hidden /> {t(k("kanjiLive.again"))}
          </button>
        </div>
      ) : (
        <>
          <p className="kjb-lead">{t(k("kanjiLive.matchLead"))}</p>
          <div className="kjb-match__grid">
            <div className="is-kanji">{round.left.map((p) => cell("l", p))}</div>
            <div>{round.right.map((p) => cell("r", p))}</div>
          </div>
        </>
      )}
      {failed && (
        <p role="alert" className="kjb-lead">
          {t(k("kanjiEco.statusFailed"))}
        </p>
      )}
    </div>
  );
}
