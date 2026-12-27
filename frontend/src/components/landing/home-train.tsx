/** Kereta shinkansen beranda (docs/159), digambar MANABI dengan kode. Hidungnya panjang dan menghadap ke kanan, arah jalannya. */
const END = 284; // panjang gerbong ujung
const CAR = 202; // gerbong tengah dan celahnya
const WINDOWS = [32, 55, 78, 101, 124, 147];

/** cars = banyaknya gerbong tengah: dua di komputer, tidak ada di ponsel supaya keretanya tidak terlalu kecil. */
export function Shinkansen({ cars, className }: { cars: number; className: string }) {
  const width = END * 2 + CAR * cars + 6;
  const end = `ht-end-${cars}`;
  return (
    <svg className={className} viewBox={`0 0 ${width} 64`} aria-hidden data-testid="ht-train">
      <defs>
        <g id={end}>
          <path d="M0 6H132C188 8 236 30 274 45C286 50 284 58 272 58H0Z" fill="#fff" />
          <path d="M0 40H260L274 45H0Z" fill="#2f63d6" />
          <path d="M0 48H280C282 54 280 58 272 58H0Z" fill="#c9d1e0" />
          <path d="M156 13C178 16 196 23 210 30H164C158 30 154 27 154 22Z" fill="#17203f" />
          {[26, 52, 78].map((x) => (
            <rect key={x} x={x} y="17" width="16" height="13" rx="4" fill="#17203f" />
          ))}
          <path d="M122 14V46" stroke="#c9d1e0" strokeWidth="2" />
        </g>
      </defs>
      <use href={`#${end}`} transform={`matrix(-1 0 0 1 ${END} 0)`} />
      {Array.from({ length: cars }, (_, i) => (
        <g key={i} transform={`translate(${END + 6 + CAR * i} 0)`}>
          <path d="M0 6H196V58H0Z" fill="#fff" />
          <path d="M0 40H196V45H0Z" fill="#2f63d6" />
          <path d="M0 48H196V58H0Z" fill="#c9d1e0" />
          <path d="M20 14V46M176 14V46" stroke="#c9d1e0" strokeWidth="2" />
          {WINDOWS.map((x) => (
            <rect key={x} x={x} y="17" width="16" height="13" rx="4" fill="#17203f" />
          ))}
        </g>
      ))}
      <use href={`#${end}`} transform={`translate(${width - END} 0)`} />
    </svg>
  );
}
