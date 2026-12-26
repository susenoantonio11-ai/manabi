/** Ringkasan pengaturan dan keadaannya, dipakai kartu ujian dan halaman Persiapan (docs/132). */
import { fill } from "@/components/course/jlpt-text";
import { AIDS, type Rules } from "@/lib/exam-setup";
import type { SetupText } from "./setup-text";
import type { SetupRun } from "./use-setup";

/** Isi pengaturan yang tertulis di kartu. */
export function ruleFacts(S: SetupText, rules: Rules, listening: boolean): [string, string][] {
  return [
    [S.source, rules.source === "pick" ? fill(S.nPackages, { n: rules.packages.length }) : S.sources[rules.source]],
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
