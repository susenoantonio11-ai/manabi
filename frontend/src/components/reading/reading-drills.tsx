"use client";

/**
 * Baca cepat di tab Latihan Reading Master Class (docs/115). Bacaannya yang sedang dibuka di kelas, hasilnya hanya di perangkat ini.
 */
import { useRef, useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { useSpeed } from "./reading-class-data";
import { letters, say, textOf, type ReadingLesson } from "./reading-lessons";
import { READING_MASTER_TEXT, type ReadingMasterText } from "./reading-master-text";
import "@/components/grammar/grammar-drills.css";
import "./reading-drills.css";

/** Lebih cepat dari ini berarti bacaannya tidak benar-benar dibaca. */
const TOO_FAST = 1500;

/** Bacaan tertutup sampai Mulai ditekan, supaya waktunya jujur. Dipakai juga di contoh halaman Reading Master Class. */
export function SpeedReader({ lines, T, className, onResult }: { lines: string[]; T: ReadingMasterText; className: string; onResult?: (perMinute: number) => void }) {
  const { locale } = useI18n();
  const [run, setRun] = useState<"idle" | "on" | "short" | number>("idle");
  const start = useRef(0);
  const n = letters(lines.join(""));
  const press = () => {
    if (run !== "on") {
      start.current = performance.now();
      return setRun("on");
    }
    const speed = Math.round(n / ((performance.now() - start.current) / 60_000));
    if (speed > TOO_FAST) return setRun("short");
    setRun(speed);
    onResult?.(speed);
  };
  const num = (x: number) => x.toLocaleString(INTL_LOCALE[locale]);
  return (
    <div className="rd-speed">
      <p className="km-ask">{T.speedAsk}</p>
      <p className="rd-passage" lang="ja" aria-hidden={run === "idle"} data-hidden={run === "idle" || undefined} data-testid="reading-speed-text">
        {lines.join("\n")}
      </p>
      <div className="rd-speed-foot">
        <button type="button" className={className} onClick={press} data-testid="reading-speed-go">
          {run === "on" ? T.speedStop : run === "idle" ? T.speedStart : T.speedAgain}
        </button>
        <p aria-live="polite" data-testid="reading-speed-result">
          {run === "idle" ? fill(T.speedLength, { n: num(n) }) : run === "on" ? T.speedRunning : run === "short" ? T.speedShort : <b>{fill(T.speedResult, { n: num(run) })}</b>}
        </p>
      </div>
    </div>
  );
}

export function SpeedDrill({ lesson }: { lesson: ReadingLesson }) {
  const { locale } = useI18n();
  const T = READING_MASTER_TEXT[locale];
  const [speed, save] = useSpeed();
  return (
    <div className="gd" data-testid="reading-speed">
      <p className="dk-muted">{fill(T.quizFrom, { l: lesson.level, t: say(lesson.name, locale) })}</p>
      <SpeedReader lines={textOf(lesson)} T={T} className="dk-btn" onResult={save} />
      {speed && (
        <p className="dk-muted" data-testid="reading-speed-last">
          {fill(T.speedLast, { a: speed.last, b: speed.best })}
        </p>
      )}
    </div>
  );
}
