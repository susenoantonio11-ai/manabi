/** Poster program di beranda: tipografi dan bentuk gambar sendiri, tanpa foto atau gambar AI (user 2026-12-24). */
const SERIF = "var(--font-serif-jp), serif";
const SANS = "var(--font-sans-jp), sans-serif";
const INK = "#111";
const RED = "#c71925";

const jlpt = (
  <svg viewBox="0 0 684 400" style={{ background: "#f4efe4" }} aria-hidden>
    <g fill={INK} fontFamily="var(--font-sans-latin), sans-serif" fontWeight="800">
      <text x="44" y="352" fontSize="26">N5</text>
      <text x="98" y="352" fontSize="40">N4</text>
      <text x="176" y="352" fontSize="60">N3</text>
      <text x="286" y="352" fontSize="88">N2</text>
      <text x="436" y="352" fontSize="132">N1</text>
    </g>
    <circle cx="196" cy="150" r="108" fill="none" stroke={RED} strokeWidth="12" />
    <circle cx="196" cy="150" r="92" fill="none" stroke={RED} strokeWidth="3" />
    <text x="196" y="180" textAnchor="middle" fontFamily={SERIF} fontWeight="700" fontSize="82" fill={RED}>合格</text>
  </svg>
);
const jft = (
  <svg viewBox="0 0 684 400" style={{ background: "#a9cbe6" }} aria-hidden>
    <path d="M150 300h22v100h-22zM512 300h22v100h-22z" fill="#4b5560" />
    <rect x="62" y="66" width="560" height="244" rx="6" fill="#fff" />
    <rect x="62" y="216" width="560" height="34" fill="#1f7a4d" />
    <path d="M596 216l26 17-26 17z" fill="#fff" />
    <rect x="325" y="216" width="34" height="34" fill={RED} />
    <g fill={INK} fontFamily={SANS} fontWeight="700">
      <text x="342" y="150" fontSize="70" textAnchor="middle">はたらく</text>
      <text x="342" y="194" fontSize="27" textAnchor="middle">働く</text>
      <text x="86" y="288" fontSize="25">まなぶ</text>
      <text x="598" y="288" fontSize="25" textAnchor="end">くらす</text>
    </g>
  </svg>
);
const daily = (
  <svg viewBox="0 0 448 380" style={{ background: "#f2c14e" }} aria-hidden>
    <path d="M0 52h448v14H0z" fill="#6b3f1d" />
    <path d="M40 66h118v236H40zM165 66h118v236H165zM290 66h118v236H290z" fill="#1d3f73" />
    <g fill="#fff" textAnchor="middle" fontFamily={SERIF} fontWeight="700" fontSize="92">
      <text x="99" y="214">く</text>
      <text x="224" y="214">ら</text>
      <text x="349" y="214">し</text>
    </g>
  </svg>
);
const business = (
  <svg viewBox="0 0 448 380" style={{ background: "#1f4d3a" }} aria-hidden>
    <rect x="40" y="62" width="300" height="180" fill="#f2c1b4" />
    <rect x="108" y="138" width="300" height="180" fill="#fff" />
    <g fill={INK} fontFamily={SERIF}>
      <text x="134" y="222" fontWeight="700" fontSize="40">はじめまして</text>
      <text x="134" y="282" fontWeight="500" fontSize="21">どうぞよろしく</text>
      <text x="64" y="106" fontWeight="700" fontSize="25">名刺</text>
    </g>
  </svg>
);
const kanji = (
  <svg viewBox="0 0 448 380" style={{ background: "#fffaf0" }} aria-hidden>
    <g fill="none" stroke="#cf6a4a" strokeWidth="2">
      <path d="M34 100h380v190H34zM224 100v190M34 40h380v36H34zM34 314h380v36H34z" />
      <path d="M129 100v190M34 195h380M319 100v190" strokeWidth="1" strokeDasharray="7 7" />
    </g>
    <g fill={INK} textAnchor="middle" fontFamily={SERIF} fontWeight="700" fontSize="164">
      <text x="129" y="254">漢</text>
      <text x="319" y="254">字</text>
    </g>
  </svg>
);

export const POSTERS = { jlpt, jft, daily, business, kanji };
