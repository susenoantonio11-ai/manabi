"use client";

/** Asal soal di panel "Atur lebih rinci": susun otomatis beserta riwayatnya, paket berikutnya, atau paket pilihan (docs/130, docs/132). */
import { useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { SOURCES, type Package, type Rules, type SavedSet, type SetupKind, type SetupPlan } from "@/lib/exam-setup";
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import type { Category } from "@/lib/schemas";
import type { Loaded } from "../use-exam";
import { PackagePicker } from "./package-picker";
import { Pick, Rule } from "./setup-parts";
import type { SetupText } from "./setup-text";

const SETS = 4;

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

type Packages = Loaded<{ packages: Package[]; next_id: string | null }>;
export const pickedOf = (rules: Rules, packages: Packages) => packages?.packages.filter((x) => rules.packages.includes(x.id)) ?? [];

/** Satu baris yang menyebut asal soalnya. */
export function sourceValue(T: SetupText, locale: AuthLocale, rules: Rules, plan: SetupPlan | null, packages: Packages, chosen: SavedSet | null) {
  if (rules.resume !== null) return chosen ? fill(T.setOf, { t: setWhen(chosen, locale) }) : T.autoOld;
  if (rules.source === "next") return packages?.packages.find((x) => x.id === packages.next_id)?.title ?? T.sources.next;
  if (rules.source === "pick") return rules.packages.length ? fill(T.nPackages, { n: rules.packages.length }) : T.pickedNone;
  return plan?.packages.length ? fill(T.mix, { n: plan.packages.length }) : T.sources.auto;
}

type Props = {
  T: SetupText;
  locale: AuthLocale;
  kind: SetupKind;
  rules: Rules;
  set: (p: Partial<Rules>) => void;
  plan: SetupPlan | null;
  packages: Packages;
  history: Loaded<SavedSet[]>;
};

export function SourceRule({ T, locale, kind, rules, set, plan, packages, history }: Props) {
  const [open, setOpen] = useState(!rules.packages.length);
  const old = rules.resume !== null;
  const next = packages?.packages.find((x) => x.id === packages.next_id);
  const picked = pickedOf(rules, packages);
  const pool = picked.reduce((a, x) => a + x.questions, 0);
  return (
    <Rule title={T.takeFrom}>
      <Pick
        label={T.takeFrom}
        className="k3"
        options={SOURCES}
        value={rules.source}
        text={(x) => T.sources[x]}
        onPick={(source) => {
          set({ source, resume: null });
          setOpen(source === "pick");
        }}
        testId="setup-source"
      />
      {rules.source === "auto" ? (
        <div className="a-au" data-testid="auto-panel">
          <Pick label={T.sources.auto} className="k2" options={["new", "old"] as const} value={old ? "old" : "new"} text={(x) => (x === "new" ? T.autoNew : T.autoOld)} onPick={(x) => set({ resume: x === "old" ? (rules.resume ?? "") : null })} testId="auto" />
          {old ? (
            <History {...{ T, locale, kind, rules, set, history }} />
          ) : (
            <p>
              <b data-testid="auto-mix">{plan?.packages.length ? fill(T.mix, { n: plan.packages.length }) : T.sources.auto}</b>
              {T.autoNote}
            </p>
          )}
        </div>
      ) : (
        <div className="a-as">
          <p>
            <b data-testid="setup-source-now">{packages === null ? T.failed : !packages ? T.loading : rules.source === "next" ? (next?.title ?? T.nextNone) : picked.length ? fill(T.picked, { n: picked.length, q: pool }) : T.pickedNone}</b>
            {rules.source === "next" ? next && T.next : !picked.length ? T.pickedNote : `${picked.slice(0, 3).map((x) => x.title).join(", ")}${picked.length > 3 ? `, +${picked.length - 3}` : ""}. ${plan && plan.total < pool ? fill(T.pickedDraw, { n: plan.total }) : ""}`}
          </p>
          {rules.source === "pick" && (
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
      {rules.source === "pick" && open && packages && <PackagePicker T={T} packages={packages.packages} value={rules.packages} onChange={(ids) => set({ packages: ids })} />}
    </Rule>
  );
}

/** Soal otomatis yang sudah pernah dibuat (user 2026-12-26 05:54 dan 05:55 WIB). */
function History({ T, locale, kind, rules, set, history }: Omit<Props, "plan" | "packages">) {
  const [rows, setRows] = useState(SETS);
  const mine = history?.filter((s) => s.setup.kind === kind) ?? [];
  // Yang sedang dipakai selalu terlihat
  const at = mine.findIndex((s) => s.id === rules.resume);
  const shown = Math.max(rows, at + 1);
  return (
    <div data-testid="auto-history">
      <p>
        <b>{T.history}</b>
        {history === null ? T.failed : !history ? T.loading : mine.length ? T.historyNote : T.historyNone}
      </p>
      <ul className="a-hs" aria-label={T.pickSet}>
        {mine.slice(0, shown).map((s) => (
          <li key={s.id}>
            <button type="button" aria-pressed={rules.resume === s.id} onClick={() => set({ resume: s.id })} data-testid="history-set">
              <i aria-hidden />
              <span>
                <b>{setWhen(s, locale)}</b>
                {setName(T, s)}. {fill(T.setMeta, { q: s.total, p: s.packages })}. {s.in_progress ? fill(T.setOpen, { a: s.answered, b: s.total }) : s.score === null ? T.setEnded : fill(T.setScore, { n: s.score, k: s.attempts })}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {mine.length > shown && (
        <button type="button" className="a-kc" onClick={() => setRows(shown + 20)}>
          {fill(T.historyMore, { n: Math.min(20, mine.length - shown) })}
        </button>
      )}
    </div>
  );
}
