"use client";

/** Paket bernomor di layar "Paket Soal" (docs/250): Persiapan per jenis soal, Simulasi satu paket utuh. Kuncinya dijaga server. */
import { Lock } from "lucide-react";
import { useCallback } from "react";
import { toast } from "sonner";
import { fill } from "@/components/course/jlpt-text";
import { STUDY_TEXT } from "@/components/study-room/study-text";
import { isSim, type Package } from "@/lib/exam-setup";
import type { Category } from "@/lib/schemas";
import { CLASS_JA, JFT_PARTS } from "../exam-format";
import type { Desk } from "../virtual/use-desk";
import { packTitle } from "./setup-facts";
import { Pick } from "./setup-parts";
import { AutoPanel } from "./setup-source";

/** Tiga kelompok di kertas ujian. Nama Jepangnya sama di semua bahasa. */
const GROUPS = [
  { key: "gengo", ja: "言語知識", name: "Gengo Chishiki" },
  { key: "reading", ja: "読解", name: "Dokkai" },
  { key: "listening", ja: "聴解", name: "Choukai" },
] as const;
const CODE = { kanji: "KJ", vocabulary: "KK", grammar: "BP" } as const;
const WORDS: (keyof typeof CODE)[] = ["kanji", "vocabulary", "grammar"];
const partOf = (c: Category) => JFT_PARTS.find((p) => p.cats.includes(c))!;

export function PackRule({ desk }: { desk: Desk }) {
  const { T, S, locale, set, admin } = desk;
  const { kind, rules, setRules, setTicket, packages, plan, history, prep } = set;
  const sim = isSim(kind);
  const jft = kind === "jft" || (!sim && prep.at.exam === "jft");
  const cat = sim ? null : prep.at.cat;
  const all = !sim && !cat;
  const mixed = rules.source === "auto";
  const goal = jft ? "JFT" : `N${set.quick.level}`;
  const cls = (c: Category) => (jft ? STUDY_TEXT[locale].jftCls : T.cls)[c];
  const group = !cat ? null : cat === "reading" || cat === "listening" ? cat : "gengo";
  return (
    <>
      {!sim && (
        <div className="a-rl">
          <div className="a-sg vp-cat" role="group" aria-label={S.klass}>
            {GROUPS.map((g) => (
              <button key={g.key} type="button" aria-pressed={group === g.key} onClick={() => group !== g.key && setTicket({ cat: g.key === "gengo" ? "grammar" : g.key })} data-testid={`pack-group-${g.key}`}>
                <b lang="ja">{g.ja}</b> {locale !== "ja" && <span>{g.name}</span>}
              </button>
            ))}
          </div>
          {group === "gengo" && (
            <Pick label="言語知識" className="is-sub" options={jft ? WORDS.slice(1) : WORDS} value={cat as keyof typeof CODE} text={(c) => `${CODE[c]} ${cls(c)}`} onPick={(c) => setTicket({ cat: c })} testId="pack-cat" />
          )}
        </div>
      )}
      {all ? (
        <p className="a-kt" data-testid="pack-all">{S.mixAll}</p>
      ) : (
        <Pick label={S.how} options={["next", "auto"] as const} value={mixed ? "auto" : "next"} text={(x) => (x === "auto" ? S.mixed : S.perPack)} onPick={(x) => (x === "auto") !== mixed && setRules({ source: x, packages: [], resume: null })} testId="setup-source" />
      )}
      {mixed ? (
        <AutoPanel {...{ T: S, locale, kind, rules, plan, history }} set={setRules} note={plan?.pack ? fill(S.mixFirst, { x: packTitle(S, plan.pack.title) }) : admin || all ? S.autoNote : `${S.mixNote} ${S.autoNote}`} />
      ) : !packages ? (
        <p className="a-kt">{packages === null ? S.failed : S.loading}</p>
      ) : !packages.packages.length ? (
        <p className="a-kt" data-testid="pack-none">{plan && !plan.total ? S.none : S.packNone}</p>
      ) : (
        <Grid
          S={S}
          title={sim ? fill("{x} {l}", { x: S.packSim, l: jft ? "JFT" : `JLPT ${goal}` }) : fill(S.packsOf, { x: `${cls(cat!)} ${goal}` })}
          ja={sim ? "模擬試験" : jft ? partOf(cat!).ja : CLASS_JA[cat!]}
          locale={locale}
          packs={packages.packages}
                   value={(rules.source === "pick" && packages.packages.find((p) => p.id === rules.packages[0])?.id) || packages.next_id}
          admin={admin}
          onPick={(p) => setRules(p.id === packages.next_id ? { source: "next", packages: [], resume: null } : { source: "pick", packages: [p.id], resume: null })}
        />
      )}
    </>
  );
}

type GridProps = { S: Desk["S"]; title: string; ja: string; locale: Desk["locale"]; packs: Package[]; value: string | null; admin: boolean; onPick: (p: Package) => void };
function Grid({ S, title, ja, locale, packs, value, admin, onPick }: GridProps) {
  const name = (p: Package) => packTitle(S, p.title);
  const now = packs.find((p) => p.id === value);
  const first = packs.find((p) => p.locked);
  const state = (p: Package) => (p.locked ? S.packLocked : p.running ? fill(S.packGoing, { a: p.answered, b: p.questions }) : p.done ? (p.score === null ? S.packDone : fill(S.scoreN, { n: p.score })) : S.packOpen);
  const tone = (p: Package) => (p.locked ? "is-locked" : !p.done || p.running ? "" : p.score !== null && p.score < 60 ? "is-low" : "is-ok");
  const waits = (p: Package) => fill(S.packAfter, { x: name(p), y: packTitle(S, p.after ?? "") });
  // Paket yang dipilih langsung terlihat walau nomornya sudah jauh
  const toNow = useCallback((el: HTMLUListElement | null) => {
    const row = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && row) el.scrollTop += row.getBoundingClientRect().top - el.getBoundingClientRect().top - 4;
  }, []);
  return (
    <div className="a-rl" data-testid="pack-panel">
      <div className="pk-head">
        <h4>
          {title} {locale !== "ja" && <span lang="ja">{ja}</span>}
        </h4>
        <span data-testid="pack-done">{fill(S.packsDone, { a: packs.filter((p) => p.done).length, b: packs.length })}</span>
      </div>
      <ul ref={toNow} className="pk mnb-scroll" aria-label={title}>
        {packs.map((p) => (
          <li key={p.id}>
            <button type="button" className={tone(p)} aria-pressed={p.id === value} aria-disabled={p.locked || undefined} onClick={() => (p.locked ? toast.info(waits(p)) : onPick(p))} data-testid="pack" data-pack={p.title}>
              <b>
                {name(p)} {p.locked && <Lock aria-hidden />}
              </b>
              <small>
                {fill(S.questions, { n: p.questions })} · {state(p)}
              </small>
            </button>
          </li>
        ))}
      </ul>
      {now && (
        <p className="pk-parts" data-testid="pack-parts">
          <b>{name(now)}</b>
          {now.parts.map((x) => (
            <span key={x.ja}>
              <span lang="ja">{x.ja}</span> {x.n}
            </span>
          ))}
        </p>
      )}
      <p className="a-kt" data-testid="pack-note">{admin ? S.packAdmin : first ? `${waits(first)} ${S.packRule}` : S.packRule}</p>
    </div>
  );
}
