"use client";

/** Asal soal: disusun otomatis dari banyak paket beserta riwayatnya, paket berikutnya, atau paket pilihan (docs/129). */
import { Shuffle } from "lucide-react";
import { useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { SOURCES, type Choice, type Package, type SavedSet, type SetupKind, type SetupPlan } from "@/lib/exam-setup";
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import type { Category } from "@/lib/schemas";
import type { Loaded } from "../use-exam";
import { PackagePicker } from "./package-picker";
import { Pick, Rule } from "./setup-parts";
import type { SetupText } from "./setup-text";

const MIX = 5;
const SETS = 6;

type Props = {
  T: SetupText;
  locale: AuthLocale;
  kind: SetupKind;
  c: Choice;
  set: (p: Partial<Choice>) => void;
  plan: SetupPlan | null;
  packages: Loaded<{ packages: Package[]; next_id: string | null }>;
  history: Loaded<SavedSet[]>;
  /** Melanjutkan soal yang sudah dibuat. chosen = yang dipilih. */
  old: boolean;
  onOld: (on: boolean) => void;
  chosen: SavedSet | null;
  onChoose: (s: SavedSet) => void;
  onShuffle: () => void;
};

/** Nama satu soal otomatis, sama dengan nama di kartunya. */
export function setName(T: SetupText, s: SavedSet) {
  const { kind, exam, level, category } = s.setup;
  if (kind === "jft") return T.kinds.jft;
  if (kind === "jlpt") return `${T.kinds.jlpt} N${level}`;
  const jft = kind === "prep" && exam === "jft";
  const cat = category as Category | null;
  return `${T.kinds[kind]} ${cat ? (jft ? T.jftCls : T.cls)[cat] : jft ? T.allParts : T.allOf} ${jft ? "JFT" : `N${level}`}`;
}
export const setWhen = (s: SavedSet, locale: AuthLocale) => new Date(s.created_at).toLocaleString(locale === "id" ? "id-ID" : locale === "ja" ? "ja-JP" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function SourceRule(p: Props) {
  const { T, c, set, plan, packages } = p;
  const [open, setOpen] = useState(false);
  const next = packages?.packages.find((x) => x.id === packages.next_id);
  const picked = packages?.packages.filter((x) => c.packages.includes(x.id)) ?? [];
  const pool = picked.reduce((a, x) => a + x.questions, 0);
  return (
    <Rule
      title={T.source}
      wide={
        c.source === "auto" ? (
          <AutoPanel {...p} />
        ) : c.source === "pick" && open && packages ? (
          <PackagePicker T={T} packages={packages.packages} value={c.packages} onChange={(ids) => set({ packages: ids })} onDone={() => setOpen(false)} />
        ) : null
      }
    >
      <Pick
        label={T.source}
        className="k3"
        options={SOURCES}
        value={c.source}
        text={(x) => T.sources[x]}
        onPick={(source) => {
          set({ source });
          p.onOld(false);
          setOpen(source === "pick");
        }}
        testId="setup-source"
      />
      {c.source !== "auto" && (
        <div className="a-as">
          <p>
            <b data-testid="setup-source-now">{packages === null ? T.failed : !packages ? T.loading : c.source === "next" ? (next?.title ?? T.nextNone) : picked.length ? fill(T.picked, { n: picked.length, q: pool }) : T.pickedNone}</b>
            {c.source === "next" ? next && T.next : !picked.length ? T.pickedNote : `${picked.slice(0, 3).map((x) => x.title).join(", ")}${picked.length > 3 ? `, +${picked.length - 3}` : ""}. ${plan && plan.total < pool ? fill(T.pickedDraw, { n: plan.total }) : ""}`}
          </p>
          {c.source === "pick" && (
            <div>
              {picked.length > 0 && (
                <button type="button" className="a-ln" onClick={() => set({ packages: [] })}>
                  {T.clear}
                </button>
              )}
              <button type="button" className="a-kc" aria-expanded={open} onClick={() => setOpen(!open)}>
                {open ? T.close : T.change}
              </button>
            </div>
          )}
        </div>
      )}
    </Rule>
  );
}

/** Panel soal otomatis: campuran yang akan dibuat, dan riwayat yang bisa dilanjutkan (user 2026-12-26 05:54 dan 05:55 WIB). */
function AutoPanel({ T, locale, kind, plan, history, old, onOld, chosen, onChoose, onShuffle }: Props) {
  const [every, setEvery] = useState(false);
  const [rows, setRows] = useState(SETS);
  const mine = history?.filter((s) => every || s.setup.kind === kind) ?? [];
  const shown = plan?.packages.slice(0, MIX) ?? [];
  const rest = plan?.packages.slice(MIX) ?? [];
  const most = Math.max(1, ...shown.map((x) => x.count));
  const loose = plan ? plan.total - plan.packages.reduce((a, x) => a + x.count, 0) : 0;
  return (
    <div className="a-au" data-testid="auto-panel">
      <Pick label={T.sources.auto} className="k2" options={["new", "old"] as const} value={old ? "old" : "new"} text={(x) => (x === "new" ? T.autoNew : T.autoOld)} onPick={(x) => onOld(x === "old")} testId="auto" />
      {!old ? (
        <>
          <div className="a-mx">
            <p>
              <b data-testid="auto-mix">{fill(T.mix, { n: plan?.packages.length ?? 0 })}</b>
              {T.mixBody}
            </p>
            <button type="button" className="a-kc" onClick={onShuffle} disabled={!plan?.total} data-testid="auto-shuffle">
              <Shuffle aria-hidden /> {T.shuffle}
            </button>
          </div>
          {!!plan?.total && (
            <ul className="a-bars">
              {[...shown.map((x) => ({ ...x, name: x.title })), ...(loose ? [{ id: "loose", name: T.loose, count: loose }] : [])].map((x) => (
                <li key={x.id}>
                  <span>{x.name}</span>
                  <i aria-hidden>
                    <i style={{ width: `${Math.min(100, (x.count / most) * 100)}%` }} />
                  </i>
                  <b>{fill(T.questions, { n: x.count })}</b>
                </li>
              ))}
              {rest.length > 0 && <li className="is-rest">{fill(T.mixRest, { n: rest.length, q: rest.reduce((a, x) => a + x.count, 0) })}</li>}
            </ul>
          )}
        </>
      ) : (
        <div data-testid="auto-history">
          <div className="a-mx">
            <p>
              <b>{T.history}</b>
              {history === null ? T.failed : !history ? T.loading : mine.length ? T.historyNote : T.historyNone}
            </p>
            {!!history?.length && (
              <button type="button" className="a-ln" onClick={() => setEvery(!every)} data-testid="history-all">
                {every ? fill(T.historyMine, { x: T.kinds[kind] }) : T.historyAll}
              </button>
            )}
          </div>
          <ul className="a-hs" aria-label={T.pickSet}>
            {mine.slice(0, rows).map((s) => (
              <li key={s.id}>
                <button type="button" aria-pressed={chosen?.id === s.id} onClick={() => onChoose(s)} data-testid="history-set">
                  <i aria-hidden />
                  <span>
                    <b>{setName(T, s)}</b>
                    {setWhen(s, locale)}. {fill(T.setMeta, { q: s.total, p: s.packages })}
                  </span>
                  <em className={s.in_progress ? "is-open" : undefined}>{s.in_progress ? fill(T.setOpen, { a: s.answered, b: s.total }) : s.score === null ? T.setEnded : fill(T.setScore, { n: s.score, k: s.attempts })}</em>
                </button>
              </li>
            ))}
          </ul>
          {mine.length > rows && (
            <button type="button" className="a-kc" onClick={() => setRows(rows + 20)}>
              {fill(T.historyMore, { n: Math.min(20, mine.length - rows) })}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
