/** Ringkasan pengaturan dan keadaannya, dipakai kartu ujian dan halaman Persiapan (docs/132). */
import { fill } from "@/components/course/jlpt-text";
import { AIDS, usesPacks, type Rules, type SetupKind, type SetupPlan } from "@/lib/exam-setup";
import type { SetupText } from "./setup-text";
import type { SetupRun } from "./use-setup";

/** Nama paket di layar. Kata "Simulasi" dari server mengikuti bahasa situs, nomornya tetap. */
export const packTitle = (S: SetupText, title: string) => title.replace(/^Simulasi(?= \d+$)/, S.packSim);
/** Asal soal dalam beberapa kata. */
export function sourceName(S: SetupText, kind: SetupKind, rules: Rules, plan: SetupPlan | null) {
  if (usesPacks(kind)) return rules.source !== "auto" && !plan ? "…" : plan?.pack ? packTitle(S, plan.pack.title) : S.mixed;
  return rules.source === "pick" ? fill(S.nPackages, { n: rules.packages.length }) : rules.source === "auto" && plan?.packages.length ? fill(S.mix, { n: plan.packages.length }) : S.sources[rules.source];
}
/** Isi pengaturan yang tertulis di kartu. */
export function ruleFacts(S: SetupText, kind: SetupKind, rules: Rules, listening: boolean, plan: SetupPlan | null): [string, string][] {
  return [
    [S.source, !plan && usesPacks(kind) ? (rules.source === "auto" ? S.mixed : S.perPack) : usesPacks(kind) ? sourceName(S, kind, rules, plan) : rules.source === "pick" ? fill(S.nPackages, { n: rules.packages.length }) : S.sources[rules.source]],
    [S.tAudio, !listening ? S.unused : rules.audio === "once" ? S.audioOnce : S.audioFree],
    [S.tAids, !rules.aids.length ? S.unused : rules.aids.length === AIDS.length ? S.allFour : fill(S.nOfFour, { n: rules.aids.length })],
    [S.reveal, S.tRevealV[rules.reveal]],
  ];
}
/** Alasan soalnya belum bisa dimulai atau kurang dari yang diminta. */
export function runWarning(S: SetupText, run: SetupRun): string | null {
  if (run.resuming) return run.history === null ? S.failed : run.history && !run.chosen ? S.setGone : null;
  const { plan, total } = run;
  if (run.failed) return S.failed;
  if (!plan || !run.fresh) return null;
  if (!total) return S.none;
  if (run.tooFew) return fill(S.tooFew, { n: total });
  return total < plan.want ? fill(plan.minutes === null ? S.fewFree : S.few, { a: total, b: plan.want }) : null;
}
