"use client";

/** Pilihan level untuk semua pemilih materi di meja Video Sensei. Program JFT hanya A1 (N5) dan A2 (N4). */
import { Pick, Rule } from "@/components/class/material-desk/parts";
import type { MaterialProgram } from "@/lib/material-types";

export function LevelPick({ program, level, onLevel, label }: { program: MaterialProgram; level: number; onLevel: (n: number) => void; label: string }) {
  return (
    <div className="is-wide t-level">
      <Rule title={label}>
        <Pick label={label} options={program === "jft" ? [5, 4] : [5, 4, 3, 2, 1]} value={level} text={(n) => (program === "jft" ? `${n === 5 ? "A1" : "A2"} (N${n})` : `N${n}`)} onPick={onLevel} testId="desk-level" />
      </Rule>
    </div>
  );
}
