"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { doorTarget } from "@/lib/class-doors";
import { Frame } from "../landing-frame";
import { Conversation } from "./conversation";

/** Tautan yang menunjuk level atau isi tertentu langsung ke ruang kelasnya. Alamat yang dibuka langsung sudah dialihkan proxy.ts, ini untuk perpindahan di dalam situs. */
function ToRoom() {
  const router = useRouter();
  const target = doorTarget("/practice/choukai", "student", useSearchParams().toString());
  useEffect(() => {
    if (target) router.replace(target);
  }, [router, target]);
  return null;
}

/** Halaman utama Daily Conversation Class (docs/252). */
export function ConversationLanding() {
  return (
    <>
      <Suspense fallback={null}>
        <ToRoom />
      </Suspense>
      <Frame testId="conversation-landing">{(x) => <Conversation start={x.start} keep={x.keep} />}</Frame>
    </>
  );
}
