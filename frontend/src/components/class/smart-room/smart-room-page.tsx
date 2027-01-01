"use client";

/**
 * /smart-classroom: pintu masuk Smart Classroom untuk semua orang (docs/225, design disetujui user 2026-12-31 21:59 WIB). Ruang terang
 * dengan layar melengkung, pilihan kelas, dan tombol masuk, lalu bangku kosong di dekat jendela. Tamu masuk ke materi contoh (docs/166).
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { ArrowRight, BookOpen, BotMessageSquare, ChartNoAxesColumn, ChevronDown, ChevronUp, GraduationCap, Hand, MessagesSquare, Play, Presentation, SquareCheckBig, SquarePen, UserRound, type LucideIcon } from "lucide-react";
import { ROOM_CLASSES } from "@/components/class/class-list";
import { ClassBackButton } from "@/components/layout/page-back";
import { DAILY_CONVERSATION_CLASS, GRAMMAR_MASTER_CLASS, KANJI_MASTER_CLASS, READING_MASTER_CLASS, SMART_CLASSROOM, VOCABULARY_MASTER_CLASS } from "@/lib/brand-assets";
import { INTRO_ROOM } from "@/lib/class-doors";
import { PROGRAM_CRUMB } from "@/lib/course-labels";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { at, box, curveY, line } from "./curve";
import { SMART_DOOR_TEXT, type SmartDoorText } from "./smart-door-text";
import { useWidePage } from "./smart-room";
import "./smart-door.css";

const ART = "/classroom/door/";
const WELCOME_JA = "ようこそ、MANABIのスマート教室へ";
const FEATURES: LucideIcon[] = [Presentation, BookOpen, MessagesSquare, SquareCheckBig, SquarePen];
const GAINS: LucideIcon[] = [Hand, BotMessageSquare, ChartNoAxesColumn];
const LEVELS = [5, 4, 3, 2, 1];

type ClassId = (typeof ROOM_CLASSES)[number]["id"];
const NAMES: Record<ClassId, string> = {
  intro: "Introduce to Japanese",
  vocabulary: VOCABULARY_MASTER_CLASS,
  kanji: KANJI_MASTER_CLASS,
  grammar: GRAMMAR_MASTER_CLASS,
  reading: READING_MASTER_CLASS,
  choukai: DAILY_CONVERSATION_CLASS,
};
type Pick = { id: ClassId; level: number };
const hasLevels = (id: ClassId) => id !== "intro";
const nameOf = (p: Pick) => (hasLevels(p.id) ? `${NAMES[p.id]} (N${p.level})` : NAMES[p.id]);
const hrefOf = (p: Pick) => `${ROOM_CLASSES.find((c) => c.id === p.id)!.href}${hasLevels(p.id) ? `?level=${p.level}` : ""}`;

/** Pilihan terakhir diingat di perangkat. */
const KEY = "manabi.smart-room.pick";
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
let picked: string | null = null;
const read = () => {
  try {
    return window.localStorage.getItem(KEY) ?? picked;
  } catch {
    return picked;
  }
};
function usePick(): [Pick, (p: Pick) => void] {
  const [id, level] = (useSyncExternalStore(subscribe, read, () => null) ?? "").split(":");
  const pick: Pick = id in NAMES && LEVELS.includes(Number(level)) ? { id: id as ClassId, level: Number(level) } : { id: "grammar", level: 3 };
  return [
    pick,
    (p) => {
      picked = `${p.id}:${p.level}`;
      try {
        window.localStorage.setItem(KEY, picked);
      } catch {
        // penyimpanan perangkat dimatikan: pilihannya berlaku selama halaman terbuka
      }
      listeners.forEach((f) => f());
    },
  ];
}

type Room = { T: SmartDoorText; pick: Pick; open: boolean; setOpen: (x: boolean) => void; choose: (p: Pick) => void };

export function SmartRoomPage() {
  const T = SMART_DOOR_TEXT[useI18n().locale];
  useWidePage();
  const [pick, setPick] = usePick();
  const [open, setOpen] = useState(false);
  const zone = useRef<HTMLElement>(null);
  // Ruang kelas pilihannya disiapkan lebih dulu, jadi tombol masuk langsung membukanya (docs/239)
  const router = useRouter();
  const href = hrefOf(pick);
  useEffect(() => router.prefetch(href), [router, href]);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => !(e.target as Element).closest("[data-picker]") && setOpen(false);
    const esc = (e: globalThis.KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const room: Room = {
    T,
    pick,
    open,
    setOpen,
    choose: (p) => {
      setPick(p);
      setOpen(false);
      // Fokus papan ketik kembali ke tombol pemilih yang sedang terlihat
      [...(zone.current?.querySelectorAll<HTMLElement>('[data-testid^="smart-room-pick"]') ?? [])].find((x) => x.getClientRects().length)?.focus();
    },
  };
  return (
    <div className="sdr" data-testid="smart-room">
      <div className="sdr-crumbs">
        <div className="mcl-crumbs">
          <ClassBackButton fallback="/" />
          <nav aria-label="Breadcrumb" className="mcl-crumb-list">
            <Link href={PROGRAM_CRUMB.href}>{PROGRAM_CRUMB.label}</Link>
            <span aria-hidden>›</span>
            <strong aria-current="page">{SMART_CLASSROOM}</strong>
          </nav>
        </div>
      </div>
      <section className="sdr-room" aria-labelledby="sdr-title" ref={zone}>
        <h1 id="sdr-title" className="sr-only">
          {SMART_CLASSROOM}
        </h1>
        <Wide {...room} />
        <Narrow {...room} />
      </section>
      <section className="sdr-seat" aria-labelledby="sdr-seat">
        <i aria-hidden />
        {/* eslint-disable-next-line @next/next/no-img-element -- hiasan dari /public */}
        <img src={`${ART}seat.svg`} alt="" width={758} height={400} loading="lazy" />
        <div>
          <h2 id="sdr-seat">
            {T.seat.map((x) => (
              <span key={x}>{x} </span>
            ))}
          </h2>
          <small lang={T.sub.seat === SMART_DOOR_TEXT.en.sub.seat ? "ja" : "en"}>{T.sub.seat}</small>
          <p>{T.seatLead}</p>
          <Link href={INTRO_ROOM} className="sdr-go" data-testid="smart-room-first">
            {T.first}
            <ArrowRight size={18} aria-hidden />
          </Link>
        </div>
      </section>
    </div>
  );
}

/* ---------- Komputer: digambar di atas gambar ruangnya, ikut lengkung layarnya ---------- */

type TxtProps = { x: number; y: number; size: number; bold?: boolean; left?: boolean; soft?: boolean; dark?: boolean; children: ReactNode };
const Txt = ({ x, y, size, bold, left, soft, dark, children }: TxtProps) => (
  <text transform={at(x, y)} fontSize={size} fontWeight={bold ? 600 : 500} textAnchor={left ? "start" : "middle"} fill={dark ? "#0b1220" : soft ? "#cfe6ff" : "#fff"}>
    {children}
  </text>
);
const Icon = ({ of: Of, x, y, size, color = "#8fe6ff", width = 1.7, glow = false }: { of: LucideIcon; x: number; y: number; size: number; color?: string; width?: number; glow?: boolean }) => (
  <g transform={at(x, y)} filter={glow ? "url(#sdr-glow)" : undefined} aria-hidden>
    <Of x={-size / 2} y={-size / 2} size={size} color={color} strokeWidth={width} />
  </g>
);

/** Tombol di dalam gambar: bisa ditekan dan dijangkau papan ketik seperti tombol biasa. */
const press = (act: () => void) => ({
  role: "button",
  tabIndex: 0,
  onClick: act,
  onKeyDown: (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    act();
  },
});

const FEATURE_X = [622, 766, 910, 1054, 1190];
const GAIN_X = [478, 752, 1026];
const ROW = 27;

function Wide({ T, pick, open, setOpen, choose }: Room) {
  const router = useRouter();
  const href = hrefOf(pick);
  return (
    <div className="sdr-wide">
      {/* eslint-disable-next-line @next/next/no-img-element -- gambar ruang dari /public */}
      <img className="sdr-bg" src={`${ART}room.webp`} alt="" width={3340} height={1610} fetchPriority="high" />
      <svg viewBox="0 137 1670 805" role="group" aria-labelledby="sdr-title">
        <defs>
          <radialGradient id="sdr-pane" cx=".5" cy=".42" r=".75">
            <stop stopColor="#0a3a86" />
            <stop offset=".55" stopColor="#052152" />
            <stop offset="1" stopColor="#03163c" />
          </radialGradient>
          <linearGradient id="sdr-gold" x2="0" y2="1">
            <stop stopColor="#ffee6b" />
            <stop offset=".6" stopColor="#ffd400" />
            <stop offset="1" stopColor="#f7b500" />
          </linearGradient>
          <filter id="sdr-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#0a9dff" floodOpacity=".8" />
          </filter>
          <filter id="sdr-edge" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
          <filter id="sdr-warm" x="-10%" y="-50%" width="120%" height="200%">
            <feDropShadow dx="0" dy="0" stdDeviation="5" floodColor="#ffb700" floodOpacity=".7" />
          </filter>
          <filter id="sdr-drop" x="-10%" y="-20%" width="120%" height="150%">
            <feDropShadow dx="0" dy="8" stdDeviation="9" floodColor="#000" floodOpacity=".55" />
          </filter>
          <linearGradient id="sdr-fade">
            <stop stopColor="#000" />
            <stop offset=".3" stopColor="#fff" />
            <stop offset=".75" stopColor="#fff" />
            <stop offset="1" stopColor="#000" />
          </linearGradient>
          <mask id="sdr-fuji" maskUnits="userSpaceOnUse" x="-150" y="-50" width="300" height="90">
            <rect x="-150" y="-50" width="300" height="90" fill="url(#sdr-fade)" />
          </mask>
          <clipPath id="sdr-in">
            <path d={box(306, 327, 1366, 729, 33)} />
          </clipPath>
        </defs>

        <path d={box(296, 318, 1376, 738, 40)} fill="url(#sdr-pane)" stroke="#0a78ff" strokeWidth="7" strokeOpacity=".55" filter="url(#sdr-edge)" />
        <path d={box(296, 318, 1376, 738, 40)} fill="url(#sdr-pane)" stroke="#4fc4ff" strokeWidth="2.2" />
        <path d={box(305, 326, 1367, 730, 33)} fill="none" stroke="#1c7fe0" strokeOpacity=".35" />
        <g clipPath="url(#sdr-in)">
          <g transform={at(1236, 410)}>
            <image href={`${ART}fuji.webp`} x="-150" y="-44" width="300" height="74" opacity=".85" mask="url(#sdr-fuji)" />
          </g>
        </g>

        <g aria-hidden>
          <Txt x={836} y={367} size={29} bold>
            {SMART_CLASSROOM}
          </Txt>
        </g>
        <g lang="ja">
          <Txt x={836} y={394} size={17.5} bold>
            {WELCOME_JA}
          </Txt>
        </g>
        <Txt x={836} y={413} size={13.5} soft>
          {T.welcome}
        </Txt>

        <g aria-hidden>
          <path d={box(424, 440, 524, 502, 9)} fill="#052a6399" stroke="#9be7ff" strokeWidth="2.4" filter="url(#sdr-glow)" />
          {[[452, 20], [475, 24], [498, 20]].map(([x, size]) => (
            <Icon key={x} of={UserRound} x={x} y={476} size={size} color="#7fe3ff" width={2.2} />
          ))}
          <path d={`${line(474, 503, 511)}M456 ${curveY(456, 512).toFixed(1)}H492`} stroke="#9be7ff" strokeWidth="2.6" strokeLinecap="round" />
        </g>
        {FEATURE_X.map((x, i) => (
          <g key={x}>
            <Icon of={FEATURES[i]} x={x} y={454} size={27} glow />
            <Txt x={x} y={487} size={14.5} bold>
              {T.features[i]}
            </Txt>
            <Txt x={x} y={506} size={12.5} soft>
              {T.sub.features[i]}
            </Txt>
            {i > 0 && <path d={line((x + FEATURE_X[i - 1]) / 2, 444, 508)} className="sdr-rule" />}
          </g>
        ))}

        <path d={box(404, 532, 1268, 588, 20)} fill="#031a42cc" stroke="#2f9ff0" strokeWidth="1.4" />
        <Txt x={434} y={557} size={15.5} bold left>
          {T.pick}
        </Txt>
        <Txt x={434} y={575} size={12.5} left soft>
          {T.sub.pick}
        </Txt>
        <g {...press(() => setOpen(!open))} aria-expanded={open} aria-label={`${T.pick}: ${nameOf(pick)}`} data-picker data-testid="smart-room-pick">
          <path d={box(664, 542, 1240, 578, 12)} fill="#fff" />
          <Icon of={GraduationCap} x={690} y={560} size={21} color="#0b1b3a" width={1.8} />
          <Txt x={710} y={565.5} size={15.5} bold left dark>
            {nameOf(pick)}
          </Txt>
          <Icon of={open ? ChevronUp : ChevronDown} x={1216} y={560} size={19} color="#0b1220" width={2.2} />
        </g>

        <a
          href={href}
          aria-label={T.enter}
          data-testid="smart-room-enter"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            router.push(href);
          }}
        >
          <path d={box(626, 610, 1046, 656, 23)} fill="url(#sdr-gold)" stroke="#fff3b0" strokeWidth="1.6" filter="url(#sdr-warm)" />
          <Icon of={Play} x={700} y={633} size={19} color="#0a0a0a" width={2.2} />
          <Txt x={836} y={639.5} size={19} bold dark>
            {T.enter}
          </Txt>
          <Icon of={ArrowRight} x={972} y={633} size={21} color="#0a0a0a" width={2.2} />
        </a>

        {GAIN_X.map((x, i) => (
          <g key={x}>
            <Icon of={GAINS[i]} x={x} y={692} size={24} glow />
            <Txt x={x + 24} y={690} size={14} bold left>
              {T.gains[i]}
            </Txt>
            <Txt x={x + 24} y={707} size={12.5} left soft>
              {T.sub.gains[i]}
            </Txt>
            {i > 0 && <path d={line(x - 36, 678, 708)} className="sdr-rule" />}
          </g>
        ))}

        {open && (
          <g role="group" aria-label={T.pick} data-picker data-testid="smart-room-list">
            <path d={box(664, 584, 1240, 600 + ROW * 6, 12)} fill="#fff" filter="url(#sdr-drop)" />
            {ROOM_CLASSES.map(({ id }, i) => {
              const y = 592 + i * ROW;
              const on = id === pick.id;
              return (
                <g key={id}>
                  <g {...press(() => choose({ id, level: pick.level }))} aria-pressed={on} data-testid={`smart-room-class-${id}`}>
                    <path d={box(670, y, 1234, y + ROW - 1, 7)} fill={on ? "#ffe27a" : "#fff"} className="sdr-row" />
                    <Txt x={686} y={y + 18} size={14.5} bold={on} left dark>
                      {NAMES[id]}
                    </Txt>
                  </g>
                  {hasLevels(id) &&
                    LEVELS.map((level, k) => {
                      const x = 1030 + k * 43;
                      const here = on && level === pick.level;
                      return (
                        <g key={level} {...press(() => choose({ id, level }))} aria-pressed={here} aria-label={`${NAMES[id]} N${level}`} data-testid={`smart-room-class-${id}-${level}`}>
                          <path d={box(x - 20, y + 2, x + 20, y + ROW - 3, 9)} fill={here ? "#0b2f7a" : on ? "#ffe27a" : "#fff"} className={here ? undefined : "sdr-row"} />
                          <text transform={at(x, y + 18)} fontSize={13} fontWeight={here ? 600 : 500} textAnchor="middle" fill={here ? "#fff" : "#0b1220"}>
                            N{level}
                          </text>
                        </g>
                      );
                    })}
                </g>
              );
            })}
          </g>
        )}
      </svg>
      {/* Daun di depan tepi layar, dan lambang di tutup laptop */}
      {!open && (
        // eslint-disable-next-line @next/next/no-img-element -- potongan gambar ruang dari /public
        <img className="sdr-plant" src={`${ART}plant.webp`} alt="" width={264} height={102} />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element -- lambang resmi */}
      <img className="sdr-mark" src="/brand/manabi-daun.svg" alt="" width={31} height={31} />
    </div>
  );
}

/* ---------- Ponsel dan tablet: isi yang sama tersusun ke bawah, bingkai layarnya tetap melengkung ---------- */

function Narrow({ T, pick, open, setOpen, choose }: Room) {
  return (
    <div className="sdr-narrow">
      <div className="sdr-top" aria-hidden />
      <div className="sdr-pane">
        <svg className="sdr-frame" viewBox="0 0 366 536" preserveAspectRatio="none" aria-hidden>
          <path d="M26 5Q183 25 340 5Q361 3 361 26V510Q361 533 340 531Q183 515 26 531Q5 533 5 510V26Q5 3 26 5Z" fill="url(#sdr-pane-m)" stroke="#4fc4ff" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          <defs>
            <radialGradient id="sdr-pane-m" cx=".5" cy=".42" r=".75">
              <stop stopColor="#0a3a86" />
              <stop offset=".6" stopColor="#052152" />
              <stop offset="1" stopColor="#03163c" />
            </radialGradient>
          </defs>
        </svg>
        <div className="sdr-in">
          <p className="sdr-name" aria-hidden>
            {SMART_CLASSROOM}
          </p>
          <p className="sdr-ja" lang="ja">
            ようこそ、MANABIの
            <wbr />
            スマート教室へ
          </p>
          <p className="sdr-en">{T.welcome}</p>
          <ul className="sdr-feats">
            {T.features.map((x, i) => {
              const Of = FEATURES[i];
              return (
                <li key={x}>
                  <Of size={23} color="#8fe6ff" strokeWidth={1.8} aria-hidden />
                  <b>{x}</b>
                  <small>{T.sub.features[i]}</small>
                </li>
              );
            })}
          </ul>
          <div className="sdr-pick" data-picker>
            <b>{T.pick}</b>
            <small>{T.sub.pick}</small>
            <button type="button" aria-expanded={open} aria-label={`${T.pick}: ${nameOf(pick)}`} onClick={() => setOpen(!open)} data-testid="smart-room-pick-m">
              <GraduationCap size={18} aria-hidden />
              {nameOf(pick)}
              {open ? <ChevronUp size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}
            </button>
            {open && (
              <ul data-testid="smart-room-list-m">
                {ROOM_CLASSES.map(({ id }) => (
                  <li key={id} data-on={id === pick.id || undefined}>
                    <button type="button" aria-pressed={id === pick.id} onClick={() => choose({ id, level: pick.level })} data-testid={`smart-room-class-${id}-m`}>
                      {NAMES[id]}
                    </button>
                    {hasLevels(id) && (
                      <div>
                        {LEVELS.map((level) => (
                          <button key={level} type="button" aria-pressed={id === pick.id && level === pick.level} aria-label={`${NAMES[id]} N${level}`} onClick={() => choose({ id, level })} data-testid={`smart-room-class-${id}-${level}-m`}>
                            N{level}
                          </button>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Link href={hrefOf(pick)} className="sdr-go is-wide" data-testid="smart-room-enter-m">
            <Play size={16} strokeWidth={2.3} aria-hidden />
            {T.enter}
            <ArrowRight size={18} strokeWidth={2.3} aria-hidden />
          </Link>
          <ul className="sdr-gains">
            {T.gains.map((x, i) => {
              const Of = GAINS[i];
              return (
                <li key={x}>
                  <Of size={20} color="#8fe6ff" strokeWidth={1.8} aria-hidden />
                  {x}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <div className="sdr-desk" aria-hidden />
    </div>
  );
}
