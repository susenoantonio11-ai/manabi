/* Gedung lima lantai di halaman Daily Conversation Class (docs/116), digambar MANABI. Lantai yang dipilih terang dan bersuara. */
export function ChoukaiBuilding({ floor, label }: { floor: number; label: string }) {
  const dark = (n: number) => (n === floor ? 0 : 0.52);
  const sound = (n: number) => (n === floor ? 1 : 0);
  return (
    <svg viewBox="0 0 860 800" role="img" aria-label={label}>
      <rect width="860" height="800" fill="#cfe0f2"/>
      <path d="M0 610l70-90 80 100v180H0z" fill="#a9cbb4"/>
      <path d="M700 640l90-130 70 90v200H700z" fill="#a9cbb4"/>
      <rect x="-10" y="640" width="92" height="120" rx="0" fill="#fff" stroke="#111" strokeWidth="3"/>
      <path d="M-14 642l50-44 50 44z" fill="#cf6a4a" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="18" y="670" width="26" height="28" rx="0" fill="#f3d27a" stroke="#111" strokeWidth="3"/>
      <rect x="778" y="620" width="100" height="140" rx="0" fill="#f5ecd7" stroke="#111" strokeWidth="3"/>
      <rect x="796" y="644" width="24" height="28" rx="0" fill="#a9c7e6" stroke="#111" strokeWidth="3"/>
      <rect x="796" y="692" width="24" height="28" rx="0" fill="#f3d27a" stroke="#111" strokeWidth="3"/>
      <path d="M770 620h100" fill="none" stroke="#111" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
      <rect y="760" width="860" height="40" fill="#8b8f94"/>
      <path d="M0 760h860" fill="none" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M20 782h50M130 782h50M240 782h50M350 782h50M460 782h50M570 782h50M680 782h50M790 782h50" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M610 96V22M590 96l20-60 20 60M596 76h28M602 56h16" fill="none" stroke="#111" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
      <g opacity={sound(4)} fill="none" stroke="#c71925" strokeWidth="5" strokeLinecap="round">
      <path d="M624 12q9 12 0 22M638 2q16 22 0 42M596 12q-9 12 0 22M582 2q-16 22 0 42"/>
      </g>
      <circle cx="610" cy="22" r="6" fill="#c71925" stroke="#111" strokeWidth="3"/>
      <rect x="200" y="52" width="96" height="34" rx="6" fill="#dfe6ec" stroke="#111" strokeWidth="3"/>
      <path d="M214 86v12M282 86v12" fill="none" stroke="#111" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="108" y="94" width="644" height="14" rx="0" fill="#d9d3c4" stroke="#111" strokeWidth="3"/>
      <g>
      <rect x="120" y="108" width="620" height="124" rx="0" fill="#e4d5f0"/>
      <path d="M120 226h620v14H120z" fill="#8a5a34"/>
      <rect x="300" y="122" width="150" height="62" rx="4" fill="#a9c7e6" stroke="#111" strokeWidth="3"/>
      <rect x="560" y="124" width="64" height="26" rx="4" fill="#c71925" stroke="#111" strokeWidth="3"/>
      <text x="592" y="143" fontFamily="Noto Sans JP, sans-serif" fontWeight="700" fontSize="16" textAnchor="middle" fill="#fff" lang="ja">放送中</text>
      <rect x="470" y="124" width="60" height="42" rx="0" fill="#f5ecd7" stroke="#111" strokeWidth="3"/>
      <circle cx="500" cy="145" r="14" fill="#fff" stroke="#111" strokeWidth="3"/>
      <path d="M500 145v-9M500 145l7 4" fill="none" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M367 226V200h26V226h-10V214h-6V226z" fill="#1c3f73" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M361 208V180q0-12 12-12h14q12 0 12 12v28z" fill="#1f5f46" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="380" cy="152" r="14" fill="#f0c9a4" stroke="#111" strokeWidth="3"/>
      <path d="M366 151q-1-17 14-17t14 17q-14 1-20-7-2 6-8 7z" fill="#111" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="300" y="192" width="210" height="34" rx="0" fill="#cf9a5c" stroke="#111" strokeWidth="3"/>
      <path d="M440 192v-20l-28-16" fill="none" stroke="#111" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="394" y="146" width="22" height="16" rx="7" fill="#333a44" stroke="#111" strokeWidth="3"/>
      <path d="M365 152q0-22 15-22t15 22" fill="none" stroke="#111" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="320" y="174" width="46" height="18" rx="3" fill="#333a44" stroke="#111" strokeWidth="3"/>
      <circle cx="332" cy="183" r="3" fill="#f3d27a"/>
      <circle cx="344" cy="183" r="3" fill="#c71925"/>
      <rect x="660" y="142" width="54" height="84" rx="0" fill="#cf9a5c" stroke="#111" strokeWidth="3"/>
      <path d="M660 170h54M660 198h54" fill="none" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <g opacity={sound(4)} fill="none" stroke="#c71925" strokeWidth="5" strokeLinecap="round">
      <path d="M424 143q7 9 0 18"/>
      <path d="M435 135q13 17 0 34"/>
      <path d="M446 127q19 25 0 50"/>
      </g>
      <rect x="120" y="108" width="620" height="124" fill="#14284d" opacity={dark(4)} className="cm-dark"/>
      </g>
      <g>
      <rect x="120" y="232" width="620" height="132" rx="0" fill="#f6e3c0"/>
      <path d="M120 350h620v14H120z" fill="#8a5a34"/>
      <rect x="330" y="248" width="120" height="64" rx="0" fill="#a9c7e6" stroke="#111" strokeWidth="3"/>
      <path d="M390 248v64" fill="none" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="560" y="246" width="120" height="60" rx="0" fill="#fff" stroke="#111" strokeWidth="3"/>
      <path d="M576 292l22-16 20 8 40-28" fill="none" stroke="#c71925" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M487 350V320h26V350h-10V334h-6V350z" fill="#333a44" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M481 328V300q0-12 12-12h14q12 0 12 12v28z" fill="#1c3f73" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M514 296l26-14" fill="none" stroke="#111" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M514 296l26-14" fill="none" stroke="#1c3f73" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="500" cy="272" r="14" fill="#f0c9a4" stroke="#111" strokeWidth="3"/>
      <path d="M486 271q-1-17 14-17t14 17q-14 1-20-7-2 6-8 7z" fill="#111" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M394 276v28h32V276z" fill="#5b3420" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M397 350V326h26V350h-10V340h-6V350z" fill="#333a44" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M391 334V306q0-12 12-12h14q12 0 12 12v28z" fill="#fff" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M400 302l-14 14 18 6" fill="none" stroke="#111" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M400 302l-14 14 18 6" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="410" cy="278" r="14" fill="#f0c9a4" stroke="#111" strokeWidth="3"/>
      <path d="M396 277q-1-17 14-17t14 17q-14 1-20-7-2 6-8 7z" fill="#5b3420" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="376" y="304" width="24" height="30" rx="2" fill="#f3d27a" stroke="#111" strokeWidth="3"/>
      <rect x="200" y="308" width="110" height="10" rx="0" fill="#cf9a5c" stroke="#111" strokeWidth="3"/>
      <path d="M210 318v32M300 318v32" fill="none" stroke="#111" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="256" y="276" width="46" height="30" rx="3" fill="#333a44" stroke="#111" strokeWidth="3"/>
      <rect x="640" y="316" width="74" height="34" rx="0" fill="#cf9a5c" stroke="#111" strokeWidth="3"/>
      <path d="M664 316v-20M664 298q-18-4-14-18 14 2 14 18 0-20 16-22 2 18-16 22" fill="#1f5f46" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <g opacity={sound(3)} fill="none" stroke="#c71925" strokeWidth="5" strokeLinecap="round">
      <path d="M530 257q7 9 0 18"/>
      <path d="M541 249q13 17 0 34"/>
      <path d="M552 241q19 25 0 50"/>
      </g>
      <rect x="120" y="232" width="620" height="132" fill="#14284d" opacity={dark(3)} className="cm-dark"/>
      </g>
      <g>
      <rect x="120" y="364" width="620" height="132" rx="0" fill="#cfe6d8"/>
      <path d="M120 482h620v14H120z" fill="#8a5a34"/>
      <rect x="180" y="428" width="250" height="54" rx="0" fill="#f5ecd7" stroke="#111" strokeWidth="3"/>
      <path d="M262 428v54M346 428v54" fill="none" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="176" y="420" width="258" height="10" rx="0" fill="#8b8f94" stroke="#111" strokeWidth="3"/>
      <rect x="352" y="404" width="50" height="16" rx="4" fill="#333a44" stroke="#111" strokeWidth="3"/>
      <path d="M352 410h-22" fill="none" stroke="#111" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="200" y="408" width="20" height="12" rx="3" fill="#fff" stroke="#111" strokeWidth="3"/>
      <path d="M290 406v28h32V406z" fill="#5b3420" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M293 482V456h26V482h-10V470h-6V482z" fill="#1c3f73" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M287 464V436q0-12 12-12h14q12 0 12 12v28z" fill="#cf6a4a" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="306" cy="408" r="14" fill="#f0c9a4" stroke="#111" strokeWidth="3"/>
      <path d="M292 407q-1-17 14-17t14 17q-14 1-20-7-2 6-8 7z" fill="#5b3420" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M507 482V450h26V482h-10V464h-6V482z" fill="#1c3f73" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M501 458V430q0-12 12-12h14q12 0 12 12v28z" fill="#f3d27a" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M508 428l-22 16" fill="none" stroke="#111" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M508 428l-22 16" fill="none" stroke="#f3d27a" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="520" cy="402" r="14" fill="#f0c9a4" stroke="#111" strokeWidth="3"/>
      <path d="M506 401q-1-17 14-17t14 17q-14 1-20-7-2 6-8 7z" fill="#111" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="462" y="436" width="30" height="26" rx="2" fill="#fff" stroke="#111" strokeWidth="3"/>
      <circle cx="470" cy="436" r="6" fill="#f5ecd7" stroke="#111" strokeWidth="2"/>
      <circle cx="483" cy="436" r="6" fill="#f5ecd7" stroke="#111" strokeWidth="2"/>
      <rect x="610" y="382" width="100" height="100" rx="4" fill="#dfe6ec" stroke="#111" strokeWidth="3"/>
      <path d="M610 422h100M622 398v14M622 432v18" fill="none" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <g opacity={sound(2)} fill="none" stroke="#c71925" strokeWidth="5" strokeLinecap="round">
      <path d="M334 397q7 9 0 18"/>
      <path d="M345 389q13 17 0 34"/>
      <path d="M356 381q19 25 0 50"/>
      </g>
      <rect x="120" y="364" width="620" height="132" fill="#14284d" opacity={dark(2)} className="cm-dark"/>
      </g>
      <g>
      <rect x="120" y="496" width="620" height="132" rx="0" fill="#dbe9f7"/>
      <path d="M120 614h620v14H120z" fill="#8a5a34"/>
      <text x="560" y="538" fontFamily="Noto Sans JP, sans-serif" fontWeight="700" fontSize="34" textAnchor="middle" fill="#111" lang="ja">歯科</text>
      <path d="M622 514q10-8 18 0 10-8 18 4 2 12-5 20-2 12-6 12-3-12-7-12-4 12-7 12-4 0-6-12-9-12-5-24z" fill="#fff" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M404 532v28h32V532z" fill="#111" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M407 614V582h26V614h-10V596h-6V614z" fill="#1c3f73" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M401 590V562q0-12 12-12h14q12 0 12 12v28z" fill="#a9c7e6" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M432 558l12-12-6-12" fill="none" stroke="#111" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M432 558l12-12-6-12" fill="none" stroke="#a9c7e6" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="420" cy="534" r="14" fill="#f0c9a4" stroke="#111" strokeWidth="3"/>
      <path d="M406 533q-1-17 14-17t14 17q-14 1-20-7-2 6-8 7z" fill="#111" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="434" y="524" width="9" height="22" rx="3" fill="#333a44" stroke="#111" strokeWidth="3"/>
      <rect x="330" y="570" width="170" height="44" rx="0" fill="#fff" stroke="#111" strokeWidth="3"/>
      <rect x="322" y="562" width="186" height="10" rx="0" fill="#cf9a5c" stroke="#111" strokeWidth="3"/>
      <rect x="346" y="536" width="42" height="26" rx="3" fill="#333a44" stroke="#111" strokeWidth="3"/>
      <rect x="180" y="580" width="110" height="14" rx="4" fill="#1f5f46" stroke="#111" strokeWidth="3"/>
      <rect x="180" y="550" width="110" height="24" rx="6" fill="#1f5f46" stroke="#111" strokeWidth="3"/>
      <path d="M192 594v20M278 594v20" fill="none" stroke="#111" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="690" y="526" width="26" height="88" rx="0" fill="#1f5f46" stroke="#111" strokeWidth="3"/>
      <g opacity={sound(1)} fill="none" stroke="#c71925" strokeWidth="5" strokeLinecap="round">
      <path d="M454 535q7 9 0 18"/>
      <path d="M465 527q13 17 0 34"/>
      <path d="M476 519q19 25 0 50"/>
      </g>
      <rect x="120" y="496" width="620" height="132" fill="#14284d" opacity={dark(1)} className="cm-dark"/>
      </g>
      <g>
      <rect x="120" y="628" width="620" height="132" rx="0" fill="#fff6e0"/>
      <path d="M120 746h620v14H120z" fill="#8a5a34"/>
      <rect x="120" y="628" width="620" height="24" rx="0" fill="#1f5f46"/>
      <rect x="120" y="652" width="620" height="7" rx="0" fill="#f3d27a"/>
      <text x="430" y="647" fontFamily="Noto Sans JP, sans-serif" fontWeight="700" fontSize="17" textAnchor="middle" fill="#fff" lang="ja">コンビニ</text>
      <rect x="150" y="672" width="150" height="74" rx="0" fill="#fff" stroke="#111" strokeWidth="3"/>
      <rect x="158" y="678" width="18" height="17" rx="2" fill="#c71925" stroke="#111" strokeWidth="2"/>
      <rect x="186" y="678" width="18" height="17" rx="2" fill="#1f5f46" stroke="#111" strokeWidth="2"/>
      <rect x="214" y="678" width="18" height="17" rx="2" fill="#f3d27a" stroke="#111" strokeWidth="2"/>
      <rect x="242" y="678" width="18" height="17" rx="2" fill="#cf6a4a" stroke="#111" strokeWidth="2"/>
      <rect x="270" y="678" width="18" height="17" rx="2" fill="#a9c7e6" stroke="#111" strokeWidth="2"/>
      <rect x="158" y="702" width="18" height="17" rx="2" fill="#f3d27a" stroke="#111" strokeWidth="2"/>
      <rect x="186" y="702" width="18" height="17" rx="2" fill="#cf6a4a" stroke="#111" strokeWidth="2"/>
      <rect x="214" y="702" width="18" height="17" rx="2" fill="#a9c7e6" stroke="#111" strokeWidth="2"/>
      <rect x="242" y="702" width="18" height="17" rx="2" fill="#c71925" stroke="#111" strokeWidth="2"/>
      <rect x="270" y="702" width="18" height="17" rx="2" fill="#1f5f46" stroke="#111" strokeWidth="2"/>
      <rect x="158" y="726" width="18" height="17" rx="2" fill="#a9c7e6" stroke="#111" strokeWidth="2"/>
      <rect x="186" y="726" width="18" height="17" rx="2" fill="#c71925" stroke="#111" strokeWidth="2"/>
      <rect x="214" y="726" width="18" height="17" rx="2" fill="#1f5f46" stroke="#111" strokeWidth="2"/>
      <rect x="242" y="726" width="18" height="17" rx="2" fill="#f3d27a" stroke="#111" strokeWidth="2"/>
      <rect x="270" y="726" width="18" height="17" rx="2" fill="#cf6a4a" stroke="#111" strokeWidth="2"/>
      <path d="M150 697h150M150 721h150" fill="none" stroke="#111" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M407 746V726h26V746h-10V740h-6V746z" fill="#333a44" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M401 734V706q0-12 12-12h14q12 0 12 12v28z" fill="#cf6a4a" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M432 702l24 4" fill="none" stroke="#111" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M432 702l24 4" fill="none" stroke="#cf6a4a" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="420" cy="678" r="14" fill="#f0c9a4" stroke="#111" strokeWidth="3"/>
      <path d="M406 677q-1-17 14-17t14 17q-14 1-20-7-2 6-8 7z" fill="#111" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M512 674v28h32V674z" fill="#111" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M515 746V724h26V746h-10V738h-6V746z" fill="#1c3f73" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M509 732V704q0-12 12-12h14q12 0 12 12v28z" fill="#1f5f46" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="528" cy="676" r="14" fill="#f0c9a4" stroke="#111" strokeWidth="3"/>
      <path d="M514 675q-1-17 14-17t14 17q-14 1-20-7-2 6-8 7z" fill="#111" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="462" y="706" width="120" height="40" rx="0" fill="#f5ecd7" stroke="#111" strokeWidth="3"/>
      <rect x="454" y="698" width="136" height="10" rx="0" fill="#cf9a5c" stroke="#111" strokeWidth="3"/>
      <rect x="470" y="684" width="34" height="14" rx="2" fill="#333a44" stroke="#111" strokeWidth="3"/>
      <rect x="556" y="674" width="28" height="24" rx="2" fill="#dfe6ec" stroke="#111" strokeWidth="3"/>
      <rect x="640" y="670" width="84" height="76" rx="0" fill="#a9c7e6" stroke="#111" strokeWidth="3"/>
      <path d="M682 670v76M674 702v12M690 702v12" fill="none" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <g opacity={sound(0)} fill="none" stroke="#c71925" strokeWidth="5" strokeLinecap="round">
      <path d="M552 667q7 9 0 18"/>
      <path d="M563 659q13 17 0 34"/>
      <path d="M574 651q19 25 0 50"/>
      </g>
      <rect x="120" y="628" width="620" height="132" fill="#14284d" opacity={dark(0)} className="cm-dark"/>
      </g>
      <path d="M120 100V760M740 100V760M120 232h620M120 364h620M120 496h620M120 628h620M108 760h644" fill="none" stroke="#111" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}
