"use client";

/**
 * Kotak kartu di halaman awal Kanji Flashcard (docs/167) dan Vocabulary Flashcard (docs/171): tab level, paket 50 kartu dengan
 * kemajuannya, isi paket, dan pilihan putaran.
 */
import type { CSSProperties, ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { useFlashText, type CardSource } from "./flashcard-text";

export type CardItem = { key: string; text: string; status: "not_started" | "learning" | "review" | "mastered"; remembered: boolean; bookmarked: boolean };
export type Pack = { name: string; material: boolean; items: CardItem[] };

export const LEVELS = [5, 4, 3, 2, 1];
export const SOURCES: CardSource[] = ["due", "new", "bookmark", "all"];
export const AMOUNTS = [10, 20, 50];
export const SECONDS = [3, 5, 10, 0];
const COLOR: Record<number, string> = { 5: "#a9dcc0", 4: "#ffb8a6", 3: "#9fd0f7", 2: "#c3bdf8", 1: "#fff3c9", 0: "#e4dfd2" };
const LONGEST = Math.max(...SECONDS);

/** Paket dikenali dari namanya. ALL = semua paket resmi di level ini, tanpa Paket Materi karena kartunya sama. */
export const ALL = "all";
export const itemsOf = (packs: Pack[], pack: string) => packs.filter((p) => (pack === ALL ? !p.material : p.name === pack)).flatMap((p) => p.items);
/** Level 0 = kartu di luar daftar level, hanya tampil kalau siswa punya Paket Materi di sana. */
export const levelName = (level: number, outside: string) => (level ? `N${level}` : outside);
export const rememberedIn = (items: CardItem[]) => items.filter((k) => k.remembered).length;
export const isDone = (items: CardItem[]) => items.length > 0 && items.every((k) => k.remembered);
/** Tanpa keterangan dalam kurung, untuk kartu kecil: パート (タイム) menjadi パート. Kanji tidak berubah. */
export const shortTerm = (term: string) => term.replace(/[(（].*?[)）]|\s/g, "") || term;
/** Banyak hurufnya, dipakai CSS untuk mengecilkan kata yang panjang. */
export const lengthOf = (term: string) => ({ "--len": [...shortTerm(term)].length }) as CSSProperties;
const MATCH: Record<CardSource, (k: CardItem) => boolean> = { due: (k) => k.status === "review", new: (k) => k.status === "not_started", bookmark: (k) => k.bookmarked, all: () => true };
export const countOf = (items: CardItem[], source: CardSource) => items.filter(MATCH[source]).length;

/** Belum mulai, Sedang dipelajari 25/50, atau Selesai. */
export function PackState({ items }: { items: CardItem[] }) {
  const T = useFlashText().pack;
  const x = rememberedIn(items);
  const text = isDone(items) ? T.done : items.some((k) => k.status !== "not_started") ? fill(T.going, { x, n: items.length }) : T.fresh;
  return (
    <>
      <span className="kf-bar-line" aria-hidden>
        <b style={{ width: `${(100 * x) / (items.length || 1)}%` }} />
      </span>
      <span className="kf-state">{text}</span>
    </>
  );
}

export function LevelTabs({ level, outside, onPick }: { level: number; outside: boolean; onPick: (v: number) => void }) {
  const T = useFlashText();
  return (
    <div className="kf-tabs" role="group" aria-label={T.level}>
      {[...LEVELS, ...(outside ? [0] : [])].map((v) => (
        <button key={v} type="button" aria-pressed={v === level} style={{ "--c": COLOR[v] } as CSSProperties} onClick={() => onPick(v)} data-testid={`flashcard-level-${v}`}>
          {levelName(v, T.outside)}
        </button>
      ))}
    </div>
  );
}

function PackCard({ id, name, mark, items, on, onPick }: { id: string; name: string; mark: string; items: CardItem[]; on: boolean; onPick: () => void }) {
  return (
    <button type="button" className="kf-pack" aria-pressed={on} onClick={onPick} data-testid={`flashcard-pack-${id}`}>
      <span className="kf-mini" aria-hidden>
        <i />
        <i />
        <span lang="ja" style={lengthOf(mark)}>{shortTerm(mark)}</span>
        {isDone(items) && <em lang="ja">済</em>}
      </span>
      <span className="kf-pack-text">
        <b>{name}</b>
        <PackState items={items} />
      </span>
    </button>
  );
}

/** Isi panel: paket di atas, lalu isi paket yang dipilih di kiri dan pilihan putaran di kanan. */
export function CardBox({ level, packs, pack, onPack, children }: { level: number; packs: Pack[]; pack: string; onPack: (name: string) => void; children: ReactNode }) {
  const text = useFlashText();
  const T = text.pack;
  const items = itemsOf(packs, pack);
  const official = packs.filter((p) => !p.material);
  const material = packs.filter((p) => p.material);
  const card = (p: Pack) => <PackCard key={p.name} id={p.name} name={p.name} mark={p.items[0].text} items={p.items} on={p.name === pack} onPick={() => onPack(p.name)} />;
  return (
    <div className="kf-box" style={{ "--c": COLOR[level] } as CSSProperties}>
      <h2>{T.title}</h2>
      <h3 id="kf-material">{T.material}</h3>
      {material.length ? (
        <div className="kf-packs is-material mnb-scroll" key={`m${level}`} role="group" aria-labelledby="kf-material" data-testid="flashcard-material">
          {material.map(card)}
        </div>
      ) : (
        <p data-testid="flashcard-material-none">{fill(T.materialNone, { pack: `${text.code}-N${level}-Materi.01` })}</p>
      )}
      {official.length > 0 && (
        <>
          <h3 id="kf-official">{fill(T.official, { level: `N${level}` })}</h3>
          <div className="kf-packs mnb-scroll" key={level} role="group" aria-labelledby="kf-official">
            {official.map(card)}
            {official.length > 1 && <PackCard id={ALL} name={T.all} mark="全" items={itemsOf(packs, ALL)} on={pack === ALL} onPick={() => onPack(ALL)} />}
          </div>
        </>
      )}
      <div className="kf-inside">
        <section aria-labelledby="kf-inside">
          <h3 id="kf-inside">{fill(T.inside, { pack: pack === ALL ? T.all : pack, n: items.length })}</h3>
          <ul className="kf-chars mnb-scroll" key={`${level}-${pack}`} data-testid="flashcard-chars">
            {items.map((k) => (
              <li key={k.key} className={`${k.remembered ? "is-got" : ""}${k.status === "review" ? " is-due" : ""}`}>
                <span lang="ja" style={lengthOf(k.text)}>{shortTerm(k.text)}</span>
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

export function Group({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className={`kf-pick is-${id}`} role="group" aria-labelledby={`kf-${id}`}>
      <h3 id={`kf-${id}`}>{label}</h3>
      <div>{children}</div>
    </div>
  );
}

/** Kartu indeks: angkanya banyak kartu di paket yang dipilih. */
export function SourcePick({ items, value, onPick }: { items: CardItem[]; value: CardSource; onPick: (v: CardSource) => void }) {
  const T = useFlashText();
  return (
    <Group id="source" label={T.source}>
      {SOURCES.map((v) => (
        <button key={v} type="button" className={`is-${v}`} aria-pressed={v === value} onClick={() => onPick(v)} data-testid={`flashcard-source-${v}`}>
          <b>{countOf(items, v)}</b>
          <span>{T.sources[v]}</span>
        </button>
      ))}
    </Group>
  );
}

/** Tumpukan kartu yang makin tebal. */
export function AmountPick({ value, onPick }: { value: number; onPick: (v: number) => void }) {
  const T = useFlashText();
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
  const T = useFlashText();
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
