/** Gambar kartu enam kelas di beranda, digambar sendiri oleh MANABI (docs/143). */
import type { ReactNode } from "react";
import type { HomeText } from "./home-text";

export function classArt({ cat, after, rest }: HomeText["classes"]): { bg: string; art: ReactNode }[] {
  return [
    {
      bg: "#ff9e8a",
      art: (
        <svg className="ht-art-svg" viewBox="0 0 400 270" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <circle cx="200" cy="135" r="112" fill="#fff" />
          <g transform="translate(103 33) scale(1.8)">
            <path
              className="d0"
              pathLength="100"
              d="M31.01,33c0.88,0.88,2.75,1.82,5.25,1.75c8.62-0.25,20-2.12,29.5-4.25c1.51-0.34,4.62-0.88,6.62-0.5"
              fill="none"
              stroke="#ffd9cf"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              className="d1"
              pathLength="100"
              d="M49.76,17.62c0.88,1,1.82,3.26,1.38,5.25c-3.75,16.75-6.25,38.13-5.13,53.63c0.41,5.7,1.88,10.88,3.38,13.62"
              fill="none"
              stroke="#ffd9cf"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              className="d2"
              pathLength="100"
              d="M65.63,44.12c0.75,1.12,1.16,4.39,0.5,6.12c-4.62,12.26-11.24,23.76-25.37,35.76c-6.86,5.83-15.88,3.75-16.25-8.38c-0.34-10.87,13.38-23.12,32.38-26.74c12.42-2.37,27,1.38,30.5,12.75c4.05,13.18-3.76,26.37-20.88,30.49"
              fill="none"
              stroke="#ffd9cf"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              className="ht-draw d0"
              pathLength="100"
              d="M31.01,33c0.88,0.88,2.75,1.82,5.25,1.75c8.62-0.25,20-2.12,29.5-4.25c1.51-0.34,4.62-0.88,6.62-0.5"
              fill="none"
              stroke="#c71925"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              className="ht-draw d1"
              pathLength="100"
              d="M49.76,17.62c0.88,1,1.82,3.26,1.38,5.25c-3.75,16.75-6.25,38.13-5.13,53.63c0.41,5.7,1.88,10.88,3.38,13.62"
              fill="none"
              stroke="#c71925"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              className="ht-draw d2"
              pathLength="100"
              d="M65.63,44.12c0.75,1.12,1.16,4.39,0.5,6.12c-4.62,12.26-11.24,23.76-25.37,35.76c-6.86,5.83-15.88,3.75-16.25-8.38c-0.34-10.87,13.38-23.12,32.38-26.74c12.42-2.37,27,1.38,30.5,12.75c4.05,13.18-3.76,26.37-20.88,30.49"
              fill="none"
              stroke="#c71925"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </svg>
      ),
    },
    {
      bg: "#7fd0c4",
      art: (
        <svg className="ht-art-svg" viewBox="0 0 400 270" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <rect x="-40" y="46" width="130" height="190" rx="16" fill="#fff" />
          <path d="M40 196V128M-2 132Q40 74 82 132Z" stroke="#c71925" strokeWidth="7" fill="#c71925" strokeLinejoin="round" strokeLinecap="round" />
          <rect x="310" y="46" width="130" height="190" rx="16" fill="#fff" />
          <g transform="translate(-14 20)">
            <path d="M372 92Q340 80 336 116Q338 156 372 160Q408 156 410 116Q404 80 372 92Z" fill="#e2552d" />
            <path d="M372 92Q372 74 384 68" stroke="#1f7a55" strokeWidth="6" fill="none" />
          </g>
          <rect x="108" y="18" width="184" height="234" rx="18" fill="#fff" />
          <path d="M148 92L140 38L178 62H222L260 38L252 92Q264 122 246 146Q226 166 200 166Q174 166 154 146Q136 122 148 92Z" fill="#26325c" />
          <path d="M150 50L152 72L170 62ZM250 50L248 72L230 62Z" fill="#ff9e8a" />
          <circle cx="178" cy="106" r="10" fill="#ffe27a" />
          <circle cx="222" cy="106" r="10" fill="#ffe27a" />
          <circle cx="179" cy="107" r="4.6" fill="#10131c" />
          <circle cx="221" cy="107" r="4.6" fill="#10131c" />
          <path d="M194 122H206L200 129Z" fill="#ff9e8a" />
          <path d="M200 129Q194 140 185 135M200 129Q206 140 215 135M150 122H124M152 131L128 138M250 122H276M248 131L272 138" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
          <text x="200" y="212" textAnchor="middle" fontSize="42">
            猫
          </text>
          <text x="200" y="237" textAnchor="middle" fontSize="17">{`ねこ, ${cat}`}</text>
        </svg>
      ),
    },
    {
      bg: "#ffd257",
      art: (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- gambar dari /public */}
          <img src="/home/kanji-rest.webp" alt={rest} width={1200} height={810} loading="lazy" />
          <span className="ht-rest" lang="ja">
            休
          </span>
        </>
      ),
    },
    {
      bg: "#c3bdf8",
      art: (
        <svg className="ht-art-svg" viewBox="0 0 400 270" preserveAspectRatio="xMidYMid meet" aria-hidden>
          <rect x="-300" y="185" width="1000" height="7" fill="#7d74d6" />
          <rect x="-300" y="192" width="1000" height="300" fill="#a79ff0" />
          <path d="M118 136H132M250 136H264" stroke="#26325c" strokeWidth="8" />
          <rect x="16" y="92" width="104" height="74" rx="12" fill="#fff" />
          <circle cx="40" cy="174" r="11" fill="#26325c" />
          <circle cx="96" cy="174" r="11" fill="#26325c" />
          <text x="68" y="142" textAnchor="middle" fontSize="34" fill="#10131c">
            食べ
          </text>
          <rect x="148" y="92" width="104" height="74" rx="12" fill="#ffd45e" />
          <circle cx="172" cy="174" r="11" fill="#26325c" />
          <circle cx="228" cy="174" r="11" fill="#26325c" />
          <text x="200" y="142" textAnchor="middle" fontSize="34" fill="#10131c">
            て
          </text>
          <rect x="280" y="92" width="104" height="74" rx="12" fill="#c71925" />
          <circle cx="304" cy="174" r="11" fill="#26325c" />
          <circle cx="360" cy="174" r="11" fill="#26325c" />
          <text x="332" y="142" textAnchor="middle" fontSize="34" fill="#fff">
            から
          </text>
          <text x="200" y="58" textAnchor="middle" fontSize="24">
            {after}
          </text>
          <text x="200" y="238" textAnchor="middle" fontSize="26">
            食べてから、寝ます。
          </text>
        </svg>
      ),
    },
    {
      bg: "#9fd0f7",
      art: (
        <svg className="ht-art-svg" viewBox="0 0 400 270" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <rect x="62" y="34" width="276" height="260" fill="#fff" />
          <rect x="84" y="54" width="232" height="34" fill="#10131c" />
          <text x="200" y="79" textAnchor="middle" fontSize="22" fill="#fff">
            まちの新聞
          </text>
          <rect x="84" y="128" width="150" height="30" fill="#ffe27a" />
          <text x="86" y="150" fontSize="20">
            秋祭りが始まる
          </text>
          <g fontSize="10" fontWeight="500">
            <text x="86" y="123">
              あきまつ
            </text>
            <text x="166" y="123">
              はじ
            </text>
          </g>
          <g fill="#d5dbe6">
            <rect x="84" y="176" width="140" height="8" />
            <rect x="84" y="194" width="128" height="8" />
            <rect x="84" y="212" width="140" height="8" />
            <rect x="84" y="230" width="110" height="8" />
          </g>
          <rect x="240" y="104" width="76" height="140" fill="#ffb68a" />
          <path d="M240 244V206Q262 176 284 206Q300 190 316 206V244Z" fill="#1f7a55" />
          <circle cx="292" cy="136" r="16" fill="#c71925" />
        </svg>
      ),
    },
    {
      bg: "#b5dd92",
      art: (
        <svg className="ht-art-svg" viewBox="0 0 400 270" preserveAspectRatio="xMidYMid meet" aria-hidden>
          <path d="M34 40H256Q276 40 276 60V104Q276 124 256 124H92L62 148L66 124H34Q14 124 14 104V60Q14 40 34 40Z" fill="#fff" />
          <text x="42" y="95" fontSize="36">
            駅はどこ？
          </text>
          <path d="M150 152H366Q386 152 386 172V212Q386 232 366 232H338L342 256L312 232H150Q130 232 130 212V172Q130 152 150 152Z" fill="#26325c" />
          <text x="172" y="205" fontSize="36" fill="#fff">
            まっすぐ！
          </text>
          <g transform="translate(314 38)">
            <rect width="66" height="78" rx="12" fill="#c71925" />
            <rect x="12" y="14" width="42" height="26" rx="5" fill="#fff" />
            <circle cx="19" cy="56" r="6" fill="#fff" />
            <circle cx="47" cy="56" r="6" fill="#fff" />
            <path d="M14 90L22 78M52 90L44 78" stroke="#c71925" strokeWidth="6" />
          </g>
        </svg>
      ),
    },
  ];
}
