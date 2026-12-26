"use client";

/**
 * Tampilan meja Video Sensei (動画) di Tambah Materi (docs/133): tiga cara membuat, daftar pekerjaan yang belum tayang,
 * kartu 動画票, dan kepala ruang tinjauan. Hanya tampilan. Alurnya tetap di explainer-studio.tsx dan explainer-video-studio.tsx.
 */
import { useState, type ReactNode } from "react";
import { ArrowLeft, Check, Loader2 } from "lucide-react";
import type { DeskText } from "@/components/class/material-desk/desk-text";
import { fill } from "@/components/course/jlpt-text";
import type { ExplainerItem } from "@/lib/explainers";
import { MATERIAL_CODES, kindOfKey } from "@/lib/material-types";

/** auto = video avatar dibuat dari MANABI, upload = video HeyGen diunggah, board = papan bersuara tanpa avatar. */
export const VIDEO_WAYS = ["auto", "upload", "board"] as const;
export type VideoWay = (typeof VIDEO_WAYS)[number];
const WAY_JA: Record<VideoWay, string> = { auto: "先生の動画", upload: "動画を入れる", board: "声の黒板" };

/** Papan bersuara (docs/60), diisi explainer-studio.tsx. */
export type BoardDesk = {
  items: ExplainerItem[] | null;
  /** Pilihan mode, lama, dan permintaan khusus. */
  options: ReactNode;
  busy: boolean;
  writing: boolean;
  ready: boolean;
  notice: { tone: "ok" | "error"; text: string } | null;
  /** Naskah yang sedang dibuka di ruang tinjauan. */
  open: { title: string; status: ExplainerItem["status"] } | null;
  currentId: string | null;
  review: ReactNode;
  onWrite: () => void;
  onOpen: (id: string) => void;
  onClose: () => void;
};

export function Ways({ T, value, onPick }: { T: DeskText; value: VideoWay; onPick: (w: VideoWay) => void }) {
  return (
    <div className="v-ways" role="group" aria-label={T.video.way}>
      {VIDEO_WAYS.map((w) => (
        <button key={w} type="button" aria-pressed={value === w} onClick={() => onPick(w)} data-testid={`exv-way-${w}`}>
          <i aria-hidden />
          <span lang="ja">{WAY_JA[w]}</span>
          <b>{T.video.ways[w].name}</b>
          <small>{T.video.ways[w].note}</small>
        </button>
      ))}
    </div>
  );
}

/** Satu video atau naskah di daftar mana pun. */
export function WorkRow({ T, title, code, kind, note, mark, chip, active, onOpen, testId }: { T: DeskText; title: string; code: string; kind?: string; note: string; mark?: string; chip: ReactNode; active: boolean; onOpen: () => void; testId: string }) {
  const k = kindOfKey(code, kind);
  return (
    <button type="button" className="v-row" aria-current={active} onClick={onOpen} data-testid={testId}>
      <span className="v-code">{(k && MATERIAL_CODES[k]) ?? "–"}</span>
      <span className="v-name">
        <b lang="ja">{title}</b>
        <small data-testid={mark}>{[k && T.video.kinds[k], note].filter(Boolean).join(", ")}</small>
      </span>
      {chip}
    </button>
  );
}

const SHOWN = 6;
/** Daftar yang panjang dipotong dulu, sisanya dibuka lewat satu tombol. */
export function WorkList({ T, rows, testId }: { T: DeskText; rows: { id: string; row: ReactNode }[]; testId: string }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="v-list" data-testid={testId}>
        {(all ? rows : rows.slice(0, SHOWN)).map((x) => (
          <li key={x.id}>{x.row}</li>
        ))}
      </ul>
      {rows.length > SHOWN && !all && (
        <button type="button" className="t-ln" onClick={() => setAll(true)} data-testid={`${testId}-all`}>
          {fill(T.video.all, { n: rows.length })}
        </button>
      )}
    </>
  );
}

export function Ticket({ facts, steps, children }: { facts: [string, ReactNode][]; steps: string[]; children: ReactNode }) {
  return (
    <aside className="t-side">
      <div className="t-tk" data-testid="exv-ticket">
        <div className="p1">
          <p className="k" lang="ja">
            動画票
          </p>
          <dl>
            {facts.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="p2">
          <ol className="t-flow">
            {steps.map((x, i) => (
              <li key={x}>
                <i>{i + 1}</i>
                {x}
              </li>
            ))}
          </ol>
          {children}
        </div>
      </div>
    </aside>
  );
}

/** Tombol merah utama, di kartu dan di bar bawah ponsel. */
export function MainButton({ busy, disabled, onClick, children, testId }: { busy: boolean; disabled: boolean; onClick: () => void; children: ReactNode; testId: string }) {
  return (
    <button type="button" className="t-go" onClick={onClick} disabled={disabled} data-testid={testId}>
      {busy && <Loader2 className="mr-2 size-5 flex-none animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

/** Ruang untuk satu video atau naskah: jalan pulang, judul, dan tahap yang sedang dijalani. now = tahap sekarang, dari 0. */
export function RoomHead({ T, title, note, steps, now, onBack }: { T: DeskText; title: string; note: string; steps: string[]; now: number; onBack: () => void }) {
  return (
    <header className="v-room-head">
      <button type="button" className="t-kc" onClick={onBack} data-testid="exv-back">
        <ArrowLeft className="mr-2 size-5" aria-hidden /> {T.video.back}
      </button>
      <h2 className="jh-serif">
        <span lang="ja">{title}</span>
      </h2>
      <p>{note}</p>
      <ol className="v-stages" data-testid="exv-stages" data-now={now}>
        {steps.map((x, i) => (
          <li key={x} className={i < now ? "is-done" : i === now ? "is-now" : ""} aria-current={i === now ? "step" : undefined}>
            <i>{i < now ? <Check aria-hidden /> : i + 1}</i>
            {x}
          </li>
        ))}
      </ol>
    </header>
  );
}

/** Lompat ke bagian tinjauan. Halamannya panjang, jadi isinya disebut di atas. */
export function Jump({ T, parts }: { T: DeskText; parts: [string, string][] }) {
  return (
    <nav className="v-jump" aria-label={T.video.jump}>
      {parts.map(([id, label]) => (
        <button key={id} type="button" onClick={() => document.querySelector(`[data-testid="${id}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" })} data-testid={`jump-${id}`}>
          {label}
        </button>
      ))}
    </nav>
  );
}
