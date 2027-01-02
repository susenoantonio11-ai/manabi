"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { doorTarget } from "@/lib/class-doors";
import { Frame } from "../landing-frame";
import type { SheetNews } from "./rc-data";
import { Reading } from "./reading";

/** Tautan yang menunjuk level atau bacaan tertentu langsung ke ruang kelasnya. Alamat yang dibuka langsung sudah dialihkan proxy.ts, ini untuk perpindahan di dalam situs. */
function ToRoom() {
  const router = useRouter();
  const target = doorTarget("/practice/reading", "student", useSearchParams().toString());
  useEffect(() => {
    if (target) router.replace(target);
  }, [router, target]);
  return null;
}

/** Halaman utama Reading Master Class (docs/253). */
export function ReadingLanding({ news }: { news: SheetNews[] }) {
  return (
    <>
      <Suspense fallback={null}>
        <ToRoom />
      </Suspense>
      <Frame testId="reading-landing">{(x) => <Reading start={x.start} keep={x.keep} news={news} />}</Frame>
    </>
  );
}
