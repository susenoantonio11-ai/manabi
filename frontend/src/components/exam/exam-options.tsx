/** Satu kelompok pilihan di pemilih kartu ujian dan kartu persiapan. */
export function Options<V extends string | number>({ title, options, value, text, onPick, cols = 2, testId }: { title: string; options: readonly V[]; value: V; text: (v: V) => string; onPick: (v: V) => void; cols?: number; testId: string }) {
  return (
    <>
      <h3>{title}</h3>
      <div role="group" aria-label={title} className={`ec-set is-${cols}`}>
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={o === value} onClick={() => onPick(o)} data-testid={`${testId}-${o}`}>
            {text(o)}
          </button>
        ))}
      </div>
    </>
  );
}
