"use client";

/**
 * Tab Latihan kelas Choukai (docs/116), sama di tab kelas dan di ruang Smart Classroom: ringkasan paket yang dibuka, Soal JLPT
 * dan JFT, Jawab cepat, Dikte angka, dan Flashcard yang didengar dulu.
 */
import type { ReactNode } from "react";
import { VocabCards, type CardSource } from "@/components/vocab/vocab-drills";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { NumberDictation, QuickResponse } from "./choukai-exercises";
import { CHOUKAI_MASTER_TEXT } from "./choukai-master-text";
import { useVoicePlayer } from "./choukai-play";
import "@/components/grammar/grammar-drills.css";
import "./choukai-master.css";

const DRILLS = ["package", "exam", "quick", "numbers", "flashcard"] as const;
export type ChoukaiDrill = (typeof DRILLS)[number];
const CARDS: CardSource[] = ["random", "review", "mine", "favorite", "incorrect"];

/** Tanpa ?drill= : ringkasan paket yang dibuka, atau Jawab cepat bila tidak ada paket. */
export const pickDrill = (asked: string | null, hasPackage: boolean): ChoukaiDrill =>
  DRILLS.find((x) => x === asked && (x !== "package" || hasPackage)) ?? (hasPackage ? "package" : "quick");

export function ChoukaiDrills({ drill, onDrill, pack, exam, level }: { drill: ChoukaiDrill; onDrill: (d: ChoukaiDrill) => void; pack: ReactNode | null; exam: ReactNode; level: number }) {
  const { locale } = useI18n();
  const T = CHOUKAI_MASTER_TEXT[locale];
  const player = useVoicePlayer();
  const list = DRILLS.filter((x) => x !== "package" || pack);
  return (
    <div className="kj-drill" data-testid="choukai-practice">
      <div className={`gd-modes${list.length === 5 ? " is-five" : ""}`} role="group" aria-label={T.drillModes}>
        {list.map((x) => (
          <button
            key={x}
            type="button"
            aria-pressed={drill === x}
            onClick={() => {
              player.stop();
              onDrill(x);
            }}
            data-testid={`choukai-drill-${x}`}
          >
            <b>{x === "package" ? T.packageName : T.act[x === "flashcard" ? "card" : x]}</b>
            <span>{T.drills[x]}</span>
          </button>
        ))}
      </div>
      {drill === "package" ? (
        pack
      ) : drill === "exam" ? (
        exam
      ) : drill === "flashcard" ? (
        <VocabCards setId={null} level={level} source={null} sources={CARDS} listen />
      ) : (
        <div className="cm-drill">{drill === "quick" ? <QuickResponse T={T} player={player} /> : <NumberDictation T={T} player={player} locale={INTL_LOCALE[locale]} />}</div>
      )}
    </div>
  );
}
