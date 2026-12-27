"use client";

/** Kotak kartu di halaman awal Kanji Flashcard (docs/167): tab level, paket 50 kanji dengan kemajuannya, isi paket, dan pilihan putaran. */
import type { CSSProperties, ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { useI18n } from "@/lib/i18n/auth-i18n";
import type { KanjiPack, PackKanji } from "@/lib/kanji-library-schemas";
import { FLASHCARD_TEXT, type CardSource } from "./flashcard-text";

export const LEVELS = [5, 4, 3, 2, 1];
export const SOURCES: CardSource[] = ["due", "new", "bookmark", "all"];
export const AMOUNTS = [10, 20, 50];
export const SECONDS = [3, 5, 10, 0];
const COLOR: Record<number, string> = { 5: "#a9dcc0", 4: "#ffb8a6", 3: "#9fd0f7", 2: "#c3bdf8", 1: "#fff3c9" };
const LONGEST = Math.max(...SECONDS);

/** Paket 0 = semua paket di level ini. */
export const kanjiOf = (packs: KanjiPack[], pack: number) => packs.filter((p) => !pack || p.number === pack).flatMap((p) => p.kanji);
export const rememberedIn = (kanji: PackKanji[]) => kanji.filter((k) => k.remembered).length;
export const isDone = (kanji: PackKanji[]) => kanji.length > 0 && kanji.every((k) => k.remembered);
const MATCH: Record<CardSource, (k: PackKanji) => boolean> = { due: (k) => k.status === "review", new: (k) => k.status === "not_started", bookmark: (k) => k.bookmarked, all: () => true };
export const countOf = (kanji: PackKanji[], source: CardSource) => kanji.filter(MATCH[source]).length;

/** Belum mulai, Sedang dipelajari 25/50, atau Selesai. */
export function PackState({ kanji }: { kanji: PackKanji[] }) {
  const T = FLASHCARD_TEXT[useI18n().locale].pack;
  const x = rememberedIn(kanji);
  const text = isDone(kanji) ? T.done : kanji.some((k) => k.status !== "not_started") ? fill(T.going, { x, n: kanji.length }) : T.fresh;
  return (
    <>
      <span className="kf-bar-line" aria-hidden>
        <b style={{ width: `${(100 * x) / (kanji.length || 1)}%` }} />
      </span>
      <span className="kf-state">{text}</span>
    </>
  );
}

export function LevelTabs({ level, onPick }: { level: number; onPick: (v: number) => void }) {
  const T = FLASHCARD_TEXT[useI18n().locale];
  return (
    <div className="kf-tabs" role="group" aria-label={T.level}>
      {LEVELS.map((v) => (
        <button key={v} type="button" aria-pressed={v === level} style={{ "--c": COLOR[v] } as CSSProperties} onClick={() => onPick(v)} data-testid={`flashcard-level-${v}`}>
          N{v}
        </button>
      ))}
    </div>
  );
}

function PackCard({ id, name, mark, kanji, on, onPick }: { id: number; name: string; mark: string; kanji: PackKanji[]; on: boolean; onPick: () => void }) {
  return (
    <button type="button" className="kf-pack" aria-pressed={on} onClick={onPick} data-testid={`flashcard-pack-${id}`}>
      <span className="kf-mini" aria-hidden>
        <i />
        <i />
        <span lang="ja">{mark}</span>
        {isDone(kanji) && <em lang="ja">済</em>}
      </span>
      <span className="kf-pack-text">
        <b>{name}</b>
        <PackState kanji={kanji} />
      </span>
    </button>
  );
}

/** Isi panel: paket di atas, lalu kanji paket yang dipilih di kiri dan pilihan putaran di kanan. */
export function CardBox({ level, packs, pack, onPack, children }: { level: number; packs: KanjiPack[]; pack: number; onPack: (n: number) => void; children: ReactNode }) {
  const T = FLASHCARD_TEXT[useI18n().locale].pack;
  const kanji = kanjiOf(packs, pack);
  return (
    <div className="kf-box" style={{ "--c": COLOR[level] } as CSSProperties}>
      <h2>{T.title}</h2>
      <div className="kf-packs mnb-scroll" key={level} role="group" aria-label={T.title}>
        {packs.map((p) => (
          <PackCard key={p.number} id={p.number} name={fill(T.name, { n: p.number })} mark={p.kanji[0].character} kanji={p.kanji} on={p.number === pack} onPick={() => onPack(p.number)} />
        ))}
        {packs.length > 1 && <PackCard id={0} name={T.all} mark="全" kanji={kanjiOf(packs, 0)} on={!pack} onPick={() => onPack(0)} />}
      </div>
      <div className="kf-inside">
        <section aria-labelledby="kf-inside">
          <h3 id="kf-inside">{fill(T.inside, { pack: pack ? fill(T.name, { n: pack }) : T.all, n: kanji.length })}</h3>
          <ul className="kf-chars mnb-scroll" key={`${level}-${pack}`} data-testid="flashcard-chars">
            {kanji.map((k) => (
              <li key={k.character} className={`${k.remembered ? "is-got" : ""}${k.status === "review" ? " is-due" : ""}`}>
                <span lang="ja">{k.character}</span>
                {(k.remembered || k.status === "review") && <span className="sr-only">{[k.remembered && T.got, k.status === "review" && T.due].filter(Boolean).join(", ")}</span>}
              </li>
            ))}
          </ul>
          <p className="kf-legend">
            <span>
              <i className="is-got" aria-hidden /> {T.got}
            </span>
            <span>
              <i className="is-due" aria-hidden /> {T.due}
            </span>
            <span>
              <i aria-hidden /> {T.fresh}
            </span>
          </p>
        </section>
        {children}
      </div>
    </div>
  );
}

function Group({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className={`kf-pick is-${id}`} role="group" aria-labelledby={`kf-${id}`}>
      <h3 id={`kf-${id}`}>{label}</h3>
      <div>{children}</div>
    </div>
  );
}

/** Kartu indeks: angkanya banyak kanji di paket yang dipilih. */
export function SourcePick({ kanji, value, onPick }: { kanji: PackKanji[]; value: CardSource; onPick: (v: CardSource) => void }) {
  const T = FLASHCARD_TEXT[useI18n().locale];
  return (
    <Group id="source" label={T.source}>
      {SOURCES.map((v) => (
        <button key={v} type="button" className={`is-${v}`} aria-pressed={v === value} onClick={() => onPick(v)} data-testid={`flashcard-source-${v}`}>
          <b>{countOf(kanji, v)}</b>
          <span>{T.sources[v]}</span>
        </button>
      ))}
    </Group>
  );
}

/** Tumpukan kartu yang makin tebal. */
export function AmountPick({ value, onPick }: { value: number; onPick: (v: number) => void }) {
  const T = FLASHCARD_TEXT[useI18n().locale];
  return (
    <Group id="amount" label={T.amount}>
      {AMOUNTS.map((v, i) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onPick(v)} data-testid={`flashcard-amount-${v}`}>
          <svg viewBox="0 0 48 40" aria-hidden>
            {Array.from({ length: [1, 3, 6][i] }, (_, n) => (
              <rect key={n} x="5" y={28 - n * 4} width="38" height="9" rx="3" />
            ))}
          </svg>
          <span>{v}</span>
        </button>
      ))}
    </Group>
  );
}

/** Jam yang terisi menurut lamanya. */
export function SecondsPick({ value, onPick }: { value: number; onPick: (v: number) => void }) {
  const T = FLASHCARD_TEXT[useI18n().locale];
  return (
    <Group id="seconds" label={T.seconds}>
      {SECONDS.map((v) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onPick(v)} data-testid={`flashcard-seconds-${v}`}>
          <svg viewBox="0 0 48 40" aria-hidden>
            <circle cx="24" cy="20" r="16" />
            {v ? <circle className="is-fill" cx="24" cy="20" r="8" pathLength="100" strokeDasharray={`${(100 * v) / LONGEST} 100`} transform="rotate(-90 24 20)" /> : <path d="M24 20c-3-4.5-9-4.5-9 0s6 4.5 9 0 9-4.5 9 0-6 4.5-9 0" />}
          </svg>
          <span>{v || T.free}</span>
        </button>
      ))}
    </Group>
  );
}
