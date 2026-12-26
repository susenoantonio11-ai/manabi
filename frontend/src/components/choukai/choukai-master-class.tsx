"use client";

/**
 * Daily Conversation Class (/practice/choukai), docs/116. Desain disetujui user 2026-12-25, identitasnya sama dengan Kanji, Grammar,
 * dan Vocabulary Master Class: panel masuk Smart Classroom (satu-satunya papan hijau), satu gedung lima suara, bentuk tulis dan
 * bentuk ucap, contoh belajar dan latihan (choukai-master-room.tsx), catatan dengar tiga kali, dan hitungan waktu mendengar.
 * Percakapan berikutnya dan kalimat yang terlewat dari catatan siswa di perangkat ini. Belum ada = contoh yang ditandai.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type CSSProperties, useEffect, useMemo, useState } from "react";
import { ArrowRight, Play, Square } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { ClassBackButton } from "@/components/class/class-shell";
import { fill } from "@/components/course/jlpt-text";
import { PROGRAMS_HREF, PROGRAM_CRUMB } from "@/lib/course-labels";
import { DAILY_CONVERSATION_CLASS, SMART_CLASSROOM } from "@/lib/brand-assets";
import { isPractical } from "@/lib/choukai-categories";
import { VoiceSources } from "@/components/sources/voice-sources";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { classFrontHref } from "@/lib/practice-links";
import { ChoukaiBuilding } from "./choukai-building";
import { choukaiLearnClass, isStarted, readChoukaiLevel, useChoukaiCatalog } from "./choukai-eco-data";
import { PlayError, SlowButton } from "./choukai-exercises";
import { lastTalk, nextTalk, PASSES, useListenLog } from "./choukai-log";
import { FLOORS, KEYWORDS, LEVELS_ASC, LISTENING_MINUTES, SAMPLE_MISSED, SAMPLE_PASSES, secondsOf, SPOKEN, TALKS, waveOf, type Cut } from "./choukai-master-data";
import { ChoukaiMasterRoom } from "./choukai-master-room";
import { CHOUKAI_MASTER_TEXT, type ChoukaiMasterText } from "./choukai-master-text";
import { PlayButton, secondsText, useVoicePlayer, Wave, type VoicePlayer } from "./choukai-play";
import "@/components/course/course-hub.css";
import "@/components/kanji/kanji-master.css";
import "./choukai-master.css";

type Common = { T: ChoukaiMasterText; player: VoicePlayer };
type Log = ReturnType<typeof useListenLog>["log"];

export function ChoukaiMasterClass() {
  const { locale } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const T = CHOUKAI_MASTER_TEXT[locale];
  const player = useVoicePlayer();
  const { log } = useListenLog(user?.id ?? null);

  // Tautan lama Listening Studio (/practice/choukai?material=ID, paket JLPT) diteruskan ke daftar paket JLPT.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("material")) router.replace(`/course/jlpt/choukai?${p}`);
  }, [router]);

  return (
    <div className="jh" data-testid="choukai-hub">
      <div className="mcl-crumbs">
        <ClassBackButton fallback={PROGRAMS_HREF} />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href={PROGRAM_CRUMB.href}>{PROGRAM_CRUMB.label}</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">{DAILY_CONVERSATION_CLASS}</strong>
        </nav>
      </div>
      <section aria-labelledby="cm-title">
        <div className="jh-hero km-hero">
          <div>
            <h1 id="cm-title" className="jh-serif">
              <span>{T.title[0]}</span> <span>{T.title[1]}</span>
            </h1>
            <p className="km-title-ja" lang="ja">
              日常会話クラス
            </p>
          </div>
          <p>{T.lead}</p>
        </div>
        <Door T={T} player={player} log={log} />
      </section>
      <Building T={T} player={player} />
      <Spoken T={T} player={player} />
      <ChoukaiMasterRoom T={T} player={player} />
      <More T={T} />
      <Review T={T} player={player} log={log} />
      <Goal T={T} />
    </div>
  );
}

function Door({ T, player, log }: Common & { log: Log }) {
  const id = nextTalk(log);
  const started = !!log && Object.keys(log).length > 0;
  return (
    <div className="avr-chalk km-door" data-testid="choukai-door">
      <div>
        <h2 className="jh-serif">{SMART_CLASSROOM}</h2>
        <p>{T.doorBody}</p>
        <div className="km-door-go">
          <Link href={classFrontHref("/practice/choukai/learning/class", { talk: id ?? "store" })} className="jh-btn is-red" data-testid="choukai-enter-room">
            {T.enter} <ArrowRight aria-hidden />
          </Link>
          <a href="#ruang">{T.look}</a>
        </div>
      </div>
      <div className="km-next cm-next" data-testid="choukai-next-lesson">
        <p>
          <b>{started ? T.next : T.first}</b>
          <br />
          {id ? fill(T.nextTalk, { l: TALKS[id].level, p: T.talk[id].place }) : T.allTalks}
        </p>
        <div className="km-next-tiles">
          {KEYWORDS.map((w) => {
            const on = player.now?.series === `door-${w.clip}`;
            const Icon = on ? Square : Play;
            return (
              <button key={w.clip} type="button" lang="ja" aria-label={`${on ? T.stop : T.play} ${w.ja}`} data-playing={on} onClick={() => player.toggle(`door-${w.clip}`, [{ clip: w.clip }])} data-testid={`choukai-door-${w.clip}`}>
                <Icon aria-hidden fill="currentColor" /> {w.ja}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Building({ T, player }: Common) {
  const { locale } = useI18n();
  const [at, setAt] = useState(1);
  const [picked, setPicked] = useState<number | null>(null);
  const [text, setText] = useState(false);
  const floor = FLOORS[at];
  const talk = TALKS[floor.talk];
  const t = T.talk[floor.talk];
  const cut: Cut = { clip: floor.clip };
  const right = picked === talk.answer;
  return (
    <section className="cm-building" aria-labelledby="cm-building-title">
      <div className="jh-head">
        <h2 id="cm-building-title" className="jh-serif jh-h2">
          {T.buildingTitle}
        </h2>
        <p>{T.buildingBody}</p>
      </div>
      <div className="cm-house">
        <div className="cm-picture">
          <ChoukaiBuilding floor={at} label={T.buildingAlt} />
          <div role="group" aria-label={T.pickFloor}>
            {FLOORS.map((f, i) => (
              <button
                key={f.talk}
                type="button"
                aria-pressed={i === at}
                style={{ top: `${f.top / 8}%`, height: `${f.height / 8}%` }}
                onClick={() => {
                  player.stop();
                  setAt(i);
                  setPicked(null);
                  setText(false);
                }}
                data-testid={`choukai-floor-${TALKS[f.talk].level}`}
              >
                <span>
                  <b>N{TALKS[f.talk].level}</b> {T.talk[f.talk].place}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="cm-floor" data-testid="choukai-floor">
          <p>{fill(T.floor, { n: at + 1, p: t.place, l: talk.level })}</p>
          <div className="cm-player">
            <PlayButton player={player} series={`floor-${floor.clip}`} cuts={[cut]} label={t.place} labels={T} testId="choukai-floor-play" />
            <Wave player={player} cut={cut} />
          </div>
          <div className="cm-under">
            <span>{fill(T.seconds, { n: secondsText(cut, INTL_LOCALE[locale]) })}</span>
            <SlowButton T={T} player={player} />
          </div>
          {text ? (
            <div className="cm-script" data-testid="choukai-floor-text">
              {talk.lines.map((ja, i) => (
                <p key={ja}>
                  <b lang="ja">{ja}</b>
                  {t.lines[i] && <span>{t.lines[i]}</span>}
                </p>
              ))}
            </div>
          ) : (
            <>
              <p className="jh-serif cm-question">{t.ask}</p>
              <div className="cm-options">
                {talk.options.map((o, i) => (
                  <button key={o} type="button" className={`cm-option${picked === i ? (right ? " is-right" : " is-wrong") : ""}`} aria-pressed={picked === i} onClick={() => setPicked(i)} data-testid={`choukai-floor-option-${i}`}>
                    <b>{i + 1}</b>
                    <span lang="ja" translate="no">
                      {o}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
          <p className="cm-say" aria-live="polite" data-testid="choukai-floor-say">
            {player.failed?.startsWith("floor") ? (
              T.failed
            ) : picked === null ? (
              !text && T.listenFirst
            ) : (
              <>
                <b>{right ? T.right : T.notYet}</b> {right ? t.why : T.listenAgain}
              </>
            )}
          </p>
          <div className="cm-row">
            <button type="button" className="jh-btn km-btn" onClick={() => setText(!text)} data-testid="choukai-floor-toggle">
              {text ? T.hideText : T.showText}
            </button>
            <Link href={classFrontHref("/practice/choukai/learning/class", { talk: floor.talk })} className="jh-btn is-black km-btn" data-testid="choukai-floor-enter">
              {fill(T.enterLevel, { n: talk.level })}
            </Link>
          </div>
        </div>
      </div>
      <p className="jh-source" data-testid="choukai-credit">
        <VoiceSources />
      </p>
    </section>
  );
}

const LONGEST = secondsOf({ clip: "p0a" });

function Spoken({ T, player }: Common) {
  const { locale } = useI18n();
  const [at, setAt] = useState(0);
  const s = SPOKEN[at];
  const [meaning, rule] = T.spoken[at];
  const rows = [
    { label: T.longForm, part: s.long, cut: { clip: s.longClip }, kind: "long" },
    { label: T.shortForm, part: s.short, cut: { clip: s.shortClip }, kind: "short" },
  ];
  return (
    <section className="jh-panel is-cream cm-spoken" aria-labelledby="cm-spoken-title">
      <div className="jh-head">
        <h2 id="cm-spoken-title" className="jh-serif jh-h2">
          {T.spokenTitle}
        </h2>
        <p>{T.spokenBody}</p>
      </div>
      <div className="cm-forms" role="group" aria-label={T.pickForm} lang="ja">
        {SPOKEN.map((x, i) => (
          <button
            key={x.name}
            type="button"
            aria-pressed={i === at}
            onClick={() => {
              player.stop();
              setAt(i);
            }}
            data-testid={`choukai-form-${i}`}
          >
            {x.name}
          </button>
        ))}
      </div>
      <div className="cm-pair" data-testid="choukai-spoken">
        {rows.map((r) => (
          <div key={r.kind}>
            <PlayButton player={player} series={r.cut.clip} cuts={[r.cut]} label={r.label} labels={T} testId={`choukai-spoken-${r.kind}`} />
            <div>
              <p>{r.label}</p>
              <p className="cm-say-ja" lang="ja">
                {r.part[0]}
                <mark className={`is-${r.kind}`}>{r.part[1]}</mark>
                {r.part[2]}
              </p>
              <div className="cm-length">
                {/* Lebar gelombang sebanding dengan lama suaranya */}
                <span style={{ "--long": secondsOf(r.cut) / LONGEST } as CSSProperties}>
                  <Wave player={player} cut={r.cut} />
                </span>
                <b>{fill(T.seconds, { n: secondsText(r.cut, INTL_LOCALE[locale]) })}</b>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="cm-rule">
        <p>
          <b>{meaning}</b>
          <span>{rule}</span>
        </p>
        <p>
          <span>{T.otherExample}</span>
          <b lang="ja">{s.more}</b>
        </p>
        <button type="button" className="jh-btn is-black km-btn" onClick={() => player.toggle(`both-${at}`, [rows[0].cut, rows[1].cut])} data-testid="choukai-spoken-both">
          {player.now?.series === `both-${at}` ? T.stopAll : T.playBoth}
        </button>
      </div>
      <PlayError T={T} player={player} />
    </section>
  );
}

/** Materi mendengar yang sudah diterbitkan: Choukai Learning (praktis) dan paket JLPT. */
function More({ T }: { T: ChoukaiMasterText }) {
  const catalog = useChoukaiCatalog();
  const items = catalog?.items.filter(isPractical) ?? [];
  const next = items.find((m) => m.learning_in_progress) ?? items.find((m) => !isStarted(m));
  return (
    <nav className="cm-more" aria-label={T.moreTitle}>
      <h3>{T.moreTitle}</h3>
      {next && (
        <Link href={choukaiLearnClass(next.id)} data-testid="choukai-next-package">
          {T.morePackage}: {next.title}
        </Link>
      )}
      <Link href="/practice/choukai/learning" data-testid="choukai-open-learning">
        {T.moreLearning}
      </Link>
      <Link href="/course/jlpt/choukai" data-testid="choukai-hub-jlpt-packages">
        {T.moreJlpt}
      </Link>
    </nav>
  );
}

function Review({ T, player, log }: Common & { log: Log }) {
  const [opened, setOpened] = useState<string[]>([]);
  const own = lastTalk(log);
  const talk = TALKS[own ?? "phone"];
  const passes = own ? log![own]!.passes : SAMPLE_PASSES;
  const last = passes[passes.length - 1];
  const missed: { ja: string; cut: Cut; n: number }[] = own
    ? talk.lines.flatMap((ja, i) => (last[i] ? [] : [{ ja, cut: talk.cuts[i], n: i + 1 }]))
    : SAMPLE_MISSED.map((x, i) => ({ ...x, n: i + 1 }));
  const id = (n: number) => `${talk.id}-${n}`;
  const count = talk.lines.length;
  return (
    <section className="jh-panel is-blue" aria-labelledby="cm-review-title" data-testid="choukai-review" data-own={!!own}>
      <div className="jh-head">
        <h2 id="cm-review-title" className="jh-serif jh-h2">
          {T.reviewTitle}
        </h2>
        <p>{T.reviewBody}</p>
      </div>
      <div className="jh-two km-review cm-review">
        <div>
          <h3>
            N{talk.level}, {T.talk[talk.id].place}
          </h3>
          <p>{T.reviewLegend}</p>
          <ol className="cm-passes">
            {T.passes.map((name, i) => {
              const pass = passes[i];
              return (
                <li key={name} data-testid={`choukai-pass-${i}`}>
                  <p>
                    <b>{name}</b>
                    <br />
                    {T.passKind[i]}
                  </p>
                  <span aria-hidden style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
                    {talk.cuts.map((c, j) => (
                      <PassLine key={j} cut={c} caught={!!pass?.[j]} />
                    ))}
                  </span>
                  <b>{pass ? fill(T.caughtOf, { a: pass.filter(Boolean).length, n: count }) : T.passNone}</b>
                </li>
              );
            })}
          </ol>
          <Link href={classFrontHref("/practice/choukai/learning/class", { talk: own && passes.length < PASSES ? own : (nextTalk(log) ?? "store") })} className="jh-btn is-black km-btn">
            {T.resume}
          </Link>
        </div>
        <div data-testid="choukai-missed">
          <h3>{T.missed}</h3>
          <p>{missed.length ? T.missedBody : T.missedNone}</p>
          {missed.length > 0 && (
            <>
              <ul className="cm-missed">
                {missed.map((m) => {
                  const on = player.now?.series === `missed-${id(m.n)}`;
                  const Icon = on ? Square : Play;
                  const seen = opened.includes(id(m.n));
                  return (
                    <li key={id(m.n)}>
                      <button
                        type="button"
                        data-playing={on}
                        aria-label={`${on ? T.stop : T.play} ${fill(T.line, { n: m.n })}`}
                        onClick={() => {
                          setOpened([...opened, id(m.n)]);
                          player.toggle(`missed-${id(m.n)}`, [m.cut]);
                        }}
                        data-testid="choukai-missed-line"
                      >
                        <Icon aria-hidden fill="currentColor" />
                        <span lang={seen ? "ja" : undefined}>{seen ? m.ja : fill(T.sentenceN, { n: m.n })}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <button type="button" className="jh-btn is-black km-btn" onClick={() => player.toggle("missed-all", missed.map((m) => m.cut))} data-testid="choukai-missed-all">
                {player.now?.series === "missed-all" ? T.stopAll : fill(T.playMissed, { n: missed.length })}
              </button>
            </>
          )}
        </div>
      </div>
      <p className="jh-source" data-testid="choukai-review-note">
        {own ? T.reviewOwn : T.reviewSample}
      </p>
    </section>
  );
}

function PassLine({ cut, caught }: { cut: Cut; caught: boolean }) {
  const wave = useMemo(() => {
    const all = waveOf(cut);
    return Array.from({ length: 9 }, (_, i) => all[Math.floor((i * all.length) / 9)] * 0.8);
  }, [cut]);
  return (
    <span className={caught ? "is-caught" : undefined}>
      {wave.map((h, i) => (
        <i key={i} style={{ height: `${h}%` }} />
      ))}
    </span>
  );
}

const MINUTES = [5, 10, 20] as const;
const DAYS = 90;

function Goal({ T }: { T: ChoukaiMasterText }) {
  const { locale } = useI18n();
  const [target, setTarget] = useState<number | null>(null);
  const [saved, setSaved] = useState<number | null>(null);
  const [minutes, setMinutes] = useState<(typeof MINUTES)[number]>(10);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- penyimpanan perangkat baru bisa dibaca setelah tampil
    setSaved(readChoukaiLevel(false));
  }, []);
  const level = target ?? saved ?? 4;
  const total = DAYS * minutes;
  const end = new Date();
  end.setDate(end.getDate() + DAYS - 1);
  const iso = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}`;
  return (
    <section className="jh-panel is-red" aria-labelledby="cm-goal-title" data-testid="choukai-goal">
      <div>
        <h2 id="cm-goal-title" className="jh-serif jh-h2 is-big">
          {T.goalTitle}
        </h2>
        <p className="cm-goal-label">{T.goalPace}</p>
        <div className="jh-chips is-levels" role="group" aria-label={T.goalPace}>
          {MINUTES.map((n) => (
            <button key={n} type="button" aria-pressed={n === minutes} onClick={() => setMinutes(n)}>
              {fill(T.minutes, { n })}
            </button>
          ))}
        </div>
        <p className="cm-goal-label">{T.goalTarget}</p>
        <div className="jh-chips is-levels" role="group" aria-label={T.goalTarget}>
          {LEVELS_ASC.map((n) => (
            <button key={n} type="button" aria-pressed={n === level} onClick={() => setTarget(n)}>
              N{n}
            </button>
          ))}
        </div>
      </div>
      <div className="jh-promise" aria-live="polite">
        <span>{fill(T.goalBy, { d: end.toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" }) })}</span>
        <p className="jh-serif km-date" data-testid="choukai-hours">
          {fill(T.hours, { n: (total / 60).toLocaleString(INTL_LOCALE[locale]) })}
        </p>
        <p className="km-date-note">{fill(T.goalNote, { l: level, k: Math.floor(total / LISTENING_MINUTES[level]), m: LISTENING_MINUTES[level] })}</p>
        <Link href={`/planner?${new URLSearchParams({ tab: "buat", level: String(level), exam: iso })}`} className="jh-btn is-black" data-testid="choukai-plan">
          {T.plan}
        </Link>
      </div>
    </section>
  );
}
