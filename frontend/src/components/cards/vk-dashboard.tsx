import { LEAF_PATH } from "@/components/theme/momiji-leaves";

/** Seigaiha di kiri bawah dan momiji di kanan bawah, murni hiasan (fixed, di belakang konten). */
export function VkOrnaments() {
  const leaves = [
    { r: 10, b: 30, s: 74, rot: -20, c: "#c93627" },
    { r: 70, b: 4, s: 52, rot: 25, c: "#df542f" },
    { r: -14, b: 110, s: 58, rot: 60, c: "#e77936" },
    { r: 120, b: 48, s: 30, rot: -50, c: "#b92c2b" },
  ];
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden opacity-90 dark:opacity-30">
      <div className="vk-seigaiha absolute bottom-0 left-0 h-56 w-[min(520px,70vw)] lg:left-[var(--sb-width)]" />
      {leaves.map((l, i) => (
        <svg
          key={i}
          viewBox="0 0 100 100"
          className="absolute"
          style={{ right: l.r, bottom: l.b, width: l.s, height: l.s, transform: `rotate(${l.rot}deg)`, color: l.c }}
        >
          <path d={LEAF_PATH} fill="currentColor" />
        </svg>
      ))}
    </div>
  );
}
