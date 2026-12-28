"use client";

/** Enam kelas siswa dengan kemajuannya (docs/187). Kosakata, kanji, dan grammar dihitung server, tiga kelas lain dari tanda selesai di perangkat ini. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { PASSES, useListenLog } from "@/components/choukai/choukai-log";
import { TALK_IDS } from "@/components/choukai/choukai-master-data";
import { ROOM_CLASSES } from "@/components/class/class-list";
import { fill } from "@/components/course/jlpt-text";
import { useIntroProgress } from "@/components/intro/intro-progress";
import { useReadingBook } from "@/components/reading/reading-book";
import { isCleared, readBoardSteps, readLevel, type Done } from "@/components/reading/reading-class-data";
import { lessonsOf } from "@/components/reading/reading-lessons";
import { ALL_LESSONS } from "@/lib/intro-curriculum";
import type { MyLearningData } from "@/lib/my-learning";
import type { MyLearningText } from "./text";

type Row = { level: number | null; done: number; total: number };

export function ClassProgress({ T, classes }: { T: MyLearningText; classes: MyLearningData["classes"] }) {
  const { user } = useAuth();
  const intro = useIntroProgress(user?.id);
  const { log } = useListenLog(user?.id ?? null);
  const [read, setRead] = useState<{ level: number | null; done: Done }>({ level: null, done: {} });
  const uid = user?.id;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- penyimpanan perangkat baru bisa dibaca setelah tampil
    if (uid) setRead({ level: readLevel(), done: readBoardSteps(uid) });
  }, [uid]);
  const readingLevel = read.level ?? classes.find((c) => c.id === "reading")?.level ?? 5;
  const book = useReadingBook(readingLevel);
  const readings = [...book.lessons, ...lessonsOf(readingLevel)];

  const rowOf = (id: string): Row => {
    if (id === "intro") return { level: null, done: ALL_LESSONS.filter((l) => intro.p.done.includes(l.id)).length, total: ALL_LESSONS.length };
    if (id === "choukai") return { level: null, done: TALK_IDS.filter((t) => (log?.[t]?.passes.length ?? 0) >= PASSES).length, total: TALK_IDS.length };
    if (id === "reading") return { level: readingLevel, done: readings.filter((l) => isCleared(read.done, l.id)).length, total: readings.length };
    const c = classes.find((x) => x.id === id);
    return { level: c?.level ?? null, done: c?.done ?? 0, total: c?.total ?? 0 };
  };

  return (
    <div className="ml-classes">
      {ROOM_CLASSES.map((c) => {
        const { level, done, total } = rowOf(c.id);
        return (
          <Link key={c.id} href={level ? `${c.href}?level=${level}` : c.href} data-testid={`ml-class-${c.id}`}>
            <i lang="ja" aria-hidden>
              {c.tile}
            </i>
            <span>
              <b>
                {c.name}
                {level ? ` N${level}` : ""}
              </b>
              <u aria-hidden>
                <s style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
              </u>
            </span>
            <em>{total ? fill(T.of, { a: done, b: total }) : T.soon}</em>
          </Link>
        );
      })}
    </div>
  );
}
