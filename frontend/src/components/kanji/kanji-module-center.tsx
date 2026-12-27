"use client";

/**
 * Modul Kanji di dashboard Smart Classroom Kanji Master Class (user 2026-12-23, docs/71). Pindahan seluruh isi belajar dari
 * hub /kanji: 45 modul x 50 kanji, saringan level, asal-usul kanji, pencarian + favorit, progres per level, akses cepat,
 * dan tips. Pilih modul = 50 kanjinya langsung terbuka di sini, ketuk satu kanji = masuk ruang Smart Classroom.
 * Data nyata dari /kanji-library (modules, modules/{n}, overview), tanpa angka contoh.
 */
import { useRef, useState } from "react";
import {
  ArrowRight,
  BookMarked,
  BookOpenText,
  ChartNoAxesColumnIncreasing,
  CircleCheck,
  ClipboardList,
  Lightbulb,
  ListOrdered,
  ListTree,
  PenLine,
  PlayCircle,
  Sprout,
  Target,
  Zap,
} from "lucide-react";
import Link from "next/link";
import type { EnterClass } from "@/components/class/class-dashboard";
import type { DokkaiLevel } from "@/components/reading/dokkai-data";
import { LevelBar } from "@/components/class/level-bar";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { moduleLevels, STATUS_LABEL, STATUS_ORDER, type KanjiCard, type KanjiModuleDetail, type KanjiModuleList } from "@/lib/kanji-library-schemas";
import { MEETING_SIZE, saveKanjiLevel, useKanjiOverview } from "./kanji-eco-data";
import { KanjiFinder } from "./kanji-finder";
import { KanjiOrigin } from "./kanji-origin";

const k = (key: string) => key as I18nKey;
const pad = (n: number) => String(n).padStart(2, "0");
/** Contoh asal-usul (dari user) bila kanji yang sedang dipelajari belum punya catatan asal-usul. */
const ORIGIN_SAMPLE = "森";

export function KanjiModuleCenter({
  list,
  error,
  detail,
  moduleNo,
  current,
  meaning,
  onPick,
  enter,
}: {
  list: KanjiModuleList | null;
  error: boolean;
  /** Isi modul terpilih. null = masih dimuat. */
  detail: KanjiModuleDetail | null;
  moduleNo: number | null;
  current: KanjiCard | null;
  meaning: (c: KanjiCard) => string;
  onPick: (n: number) => void;
  enter: EnterClass;
}) {
  const { t } = useI18n();
  const overview = useKanjiOverview();
  const openRef = useRef<HTMLDivElement>(null);
  // Tanpa pilihan siswa, daftar modul disaring ke level modul yang sedang dibuka supaya tidak panjang.
  const [picked, setPicked] = useState<DokkaiLevel | null>(null);
  const summary = list?.modules.find((m) => m.number === moduleNo) ?? null;
  const level = picked ?? ((summary?.levels[0] ?? 0) as DokkaiLevel);
  const shown = (list?.modules ?? []).filter((m) => !level || m.levels.includes(level));
  const items = detail?.items ?? [];
  const originChar = current && detail?.with_origin.includes(current.character) ? current.character : ORIGIN_SAMPLE;

  const rows = (overview?.data?.levels ?? []).filter((r) => r.level >= 1 && r.level <= 5).sort((a, b) => b.level - a.level);
  const sel = rows.filter((r) => !level || r.level === level);
  const total = sel.reduce((s, r) => s + r.total, 0);
  const mastered = sel.reduce((s, r) => s + r.mastered, 0);
  const pct = total ? Math.round((mastered / total) * 100) : 0;

  const pickLevel = (l: DokkaiLevel) => {
    setPicked(l);
    saveKanjiLevel(l);
  };
  const pickModule = (n: number) => {
    onPick(n);
    openRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const open = (char?: string) =>
    enter("board", { module: String(moduleNo), ...(char ? { char } : current ? { char: current.character } : {}) });
  const drills = [
    { drill: "exam", icon: ClipboardList, label: "kanji.view.exam" },
    { drill: null, icon: BookOpenText, label: "kanjiEco.quickFlash" },
    { drill: "quiz", icon: Target, label: "kanjiEco.quickQuiz" },
    { drill: "writing", icon: PenLine, label: "kanjiEco.quickWriting" },
  ];

  return (
    <div className="dk-scope gr-scope kj-scope kj-center" data-testid="kanji-center">
      <LevelBar level={level} onPick={pickLevel} hint={t(k("kanjiEco.levelHint"))} />
      <div className="dk-grid">
        <div className="dk-main">
          <section className="dk-card dk-recs" aria-labelledby="kj-mod-title" data-testid="kanji-modules">
            <div className="dk-section-head">
              <h2 id="kj-mod-title">
                <ListOrdered className="size-5" aria-hidden /> {t(k("kanjiEco.modulesTitle"))}
              </h2>
            </div>
            <p className="dk-muted">{t(k("kanjiEco.orderNote"))}</p>

            {error ? (
              <p className="mcl-note" role="status">
                {t(k("kanjiEco.loadFailed"))}
              </p>
            ) : (
              <>
                <div className="kj-open" ref={openRef} data-testid="kanji-module-open">
                  <div className="kj-open__head">
                    <h3>
                      {moduleNo ? t(k("kanjiEco.moduleN"), { n: pad(moduleNo) }) : "…"} {summary && <span className="dk-tag">{moduleLevels(summary.levels)}</span>}
                    </h3>
                    <div className="kj-open__cta">
                      <button type="button" className="mcl-outline-btn" onClick={() => enter("roadmap", { module: String(moduleNo) })} disabled={!detail} data-testid="kanji-open-roadmap">
                        <ListTree className="size-4" aria-hidden /> {t(k("classDash.openClass"))}
                      </button>
                      <button type="button" className="dk-btn" onClick={() => open()} disabled={!detail} data-testid="kanji-open-room">
                        <PlayCircle className="size-4" aria-hidden /> Smartboard
                      </button>
                    </div>
                  </div>
                  <p className="dk-muted">{t(k("kanjiEco.openHint"))}</p>
                  {!detail ? (
                    <div className="dk-skeleton kj-open__skel" />
                  ) : (
                    <ol className="kj-meets">
                      {Array.from({ length: Math.ceil(items.length / MEETING_SIZE) }, (_, i) => (
                        <li key={i}>
                          <b>{t(k("kanjiEco.meetingN"), { n: i + 1 })}</b>
                          <div className="kj-meets__row">
                            {items.slice(i * MEETING_SIZE, (i + 1) * MEETING_SIZE).map((c) => (
                              <button
                                key={c.character}
                                type="button"
                                className={`kj-tile is-${c.status}${c.character === current?.character ? " is-on" : ""}`}
                                onClick={() => open(c.character)}
                                title={`${meaning(c)} · ${STATUS_LABEL[c.status]}`}
                                aria-label={`${c.character}, ${meaning(c)}, ${STATUS_LABEL[c.status]}`}
                                data-testid="kanji-open-tile"
                              >
                                <span lang="ja">{c.character}</span>
                              </button>
                            ))}
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                  <ul className="kj-legend">
                    {STATUS_ORDER.map((s) => (
                      <li key={s}>
                        <i className={`is-${s}`} aria-hidden /> {STATUS_LABEL[s]}
                      </li>
                    ))}
                  </ul>
                </div>

                {!list ? (
                  <div className="dk-skeleton h-24" />
                ) : !shown.length ? (
                  <p className="mcl-note" role="status">
                    {t(k("kanjiEco.modulesEmpty"))}
                  </p>
                ) : (
                  <ul className="kj-modules mnb-scroll">
                    {shown.map((m) => {
                      const p = m.size ? Math.round((m.mastered / m.size) * 100) : 0;
                      return (
                        <li key={m.number}>
                          <button
                            type="button"
                            className={`kj-module${m.number === moduleNo ? " is-on" : ""}`}
                            aria-pressed={m.number === moduleNo}
                            onClick={() => pickModule(m.number)}
                            data-testid="kanji-module-card"
                          >
                            <span className="kj-module__head">
                              <b>{t(k("kanjiEco.moduleN"), { n: pad(m.number) })}</b>
                              <span className="dk-tag">{moduleLevels(m.levels)}</span>
                            </span>
                            <span className="kj-module__chars" lang="ja">
                              {m.preview.join(" ")}
                            </span>
                            <span className="dk-meter dk-meter--sm" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}>
                              <i style={{ width: `${p}%` }} />
                            </span>
                            <small>{t(k("kanjiEco.moduleMeta"), { size: m.size, a: m.mastered, b: m.learning + m.review })}</small>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            )}
          </section>

          <section className="dk-card kj-feature" data-testid="kanji-origin-feature">
            <div className="dk-section-head">
              <h2>
                <Sprout className="size-5" aria-hidden /> {t(k("kanjiEco.featureTitle"))}
              </h2>
              <Link href={`/kanji/learn?char=${encodeURIComponent(originChar)}`} className="dk-link">
                {t(k("kanjiEco.featureOpen"), { char: originChar })} <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
            <p className="dk-muted">{t(k("kanjiEco.featureDesc"))}</p>
            <div className="kj-feature__demo">
              <span className="kj-feature__char" lang="ja">
                {originChar}
              </span>
              <KanjiOrigin char={originChar} compact />
            </div>
          </section>

          {/* Favorit dari semua level tampil sampai siswa sendiri memilih level */}
          <KanjiFinder level={picked ?? 0} />
        </div>

        <aside className="dk-aside">
          <section className="dk-card dk-progress" data-testid="kanji-progress">
            <div className="dk-section-head">
              <h2>
                <ChartNoAxesColumnIncreasing className="size-5" aria-hidden /> {t(k("kanjiEco.progressTitle"))}
              </h2>
              <b>{level ? `N${level}` : t(k("dokkai.all"))}</b>
            </div>
            {!overview ? (
              <div className="dk-skeleton h-8" />
            ) : total ? (
              <>
                <div className="dk-meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                  <i style={{ width: `${pct}%` }} />
                </div>
                <p className="dk-muted">{t(k("kanjiEco.progressLine"), { a: mastered, n: total, pct })}</p>
                <ul className="gr-levels">
                  {rows.map((r) => {
                    const p = r.total ? Math.round((r.mastered / r.total) * 100) : 0;
                    return (
                      <li key={r.level} className={level === r.level ? "is-on" : undefined}>
                        <b>N{r.level}</b>
                        <span className="dk-meter dk-meter--sm" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}>
                          <i style={{ width: `${p}%` }} />
                        </span>
                        <small>
                          {r.mastered}/{r.total}
                        </small>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <p className="dk-muted">{t(k("kanjiEco.loadFailed"))}</p>
            )}
            {overview?.data && <p className="dk-muted kj-note">{overview.data.level_note}</p>}
          </section>

          <section className="dk-card dk-quick">
            <h2>
              <Zap className="size-5" aria-hidden /> {t(k("kanjiEco.quickTitle"))}
            </h2>
            <ul>
              {drills.map(({ drill, icon: Icon, label }) => (
                <li key={drill}>
                  <Link href={drill ? `/kanji/learn?tab=practice&drill=${drill}${moduleNo ? `&module=${moduleNo}` : ""}` : "/kanji/flashcard"}>
                    <Icon className="size-4" aria-hidden /> <span>{t(k(label))}</span> <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </li>
              ))}
              <li>
                <a href="#kj-find-title">
                  <BookMarked className="size-4" aria-hidden /> <span>{t(k("kanjiEco.quickBookmarks"))}</span> <ArrowRight className="size-4" aria-hidden />
                </a>
              </li>
            </ul>
          </section>

          <section className="dk-card dk-tips">
            <h2>
              <Lightbulb className="size-5" aria-hidden /> {t(k("kanjiEco.tipsTitle"))}
            </h2>
            <ul>
              {["tip1", "tip2", "tip3", "tip4"].map((x) => (
                <li key={x}>
                  <CircleCheck className="size-4" aria-hidden /> {t(k(`kanjiEco.${x}`))}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
