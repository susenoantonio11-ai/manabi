"use client";

/**
 * Tambah Materi (docs/50, desain dan kuis docs/131): pusat kendali materi untuk semua kelas, di dalam ClassShell. Empat meja:
 * Materi (impor, proses, tinjau, terbit), Soal dan kuis (AI menulis, admin memeriksa), Video Sensei, dan Semua materi.
 * Semua API di sini memakai AdminUser di backend, jadi akun siswa ditolak 403 walau membuka alamatnya langsung.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { FileText, LayoutList } from "lucide-react";
import { ClassShell, type ClassTool } from "@/components/class/class-shell";
import { ExplainerStudio } from "@/components/class/explainer-studio";
import { ControlDesk } from "@/components/class/material-desk/control-desk";
import { DESK_TEXT, SECTIONS, SECTION_JA, type DeskText, type Section } from "@/components/class/material-desk/desk-text";
import { ImportDesk } from "@/components/class/material-desk/import-desk";
import { MeaningDesk } from "@/components/class/material-desk/meaning-desk";
import type { Row } from "@/components/class/material-desk/next-up";
import { PackDesk } from "@/components/class/material-desk/pack-desk";
import { QuizDesk } from "@/components/class/material-desk/quiz-desk";
import { TipDesk } from "@/components/class/material-desk/tip-desk";
import { WhyDesk } from "@/components/class/material-desk/why-desk";
import { SenseiChat } from "@/components/class/sensei-chat";
import { useAuth } from "@/components/auth/auth-provider";
import { api } from "@/lib/api";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { studioListSchema, type StudioItem } from "@/lib/content-studio-schemas";
import { useArrive } from "@/lib/use-arrive";
import { PROGRAM_CRUMB } from "@/lib/course-labels";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { destinationFrom, folderChain, resolve, type Destination } from "@/lib/material-destinations";
import "@/components/course/course-hub.css";
import "@/components/class/material-desk/material-desk.css";
import "@/components/class/video-desk.css";

const k = (key: string) => key as I18nKey;
/** Dibuka langsung tanpa konteks kelas: mulai dari pola kalimat JLPT N5, bukan pertemuan pertama kelas pengantar. */
const EXPLAIN_DEFAULT = destinationFrom(new URLSearchParams("program=jlpt&course=grammar&class=n5"));

export function AddMaterial() {
  const { t, locale } = useI18n();
  const T = DESK_TEXT[locale];
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  useArrive();
  const [dest, setDest] = useState<Destination>(() => destinationFrom(new URLSearchParams(params.toString())));
  /** Naik setiap "Mulai materi baru", supaya semua isian kembali kosong. */
  const [fresh, setFresh] = useState(0);
  const asked = params.get("section") as Section | null;
  const section: Section = asked && SECTIONS.includes(asked) ? asked : "material";
  const r = resolve(dest, locale);

  /** Pindah meja lewat alamat, jadi tombol kembali browser dan tautan langsung selalu benar. null = hapus. */
  const go = (p: Record<string, string | null>) => {
    const q = new URLSearchParams(params.toString());
    for (const [key, v] of Object.entries(p)) {
      if (v === null) q.delete(key);
      else q.set(key, v);
    }
    router.push(`${pathname}?${q}`, { scroll: "quiz" in p || "item" in p || !!p.why || !!p.tips || !!p.meaning || !!p.pack });
  };
  const openItem = (id: string) => {
    if (id !== params.get("item")) setFresh((n) => n + 1);
    go({ section: null, quiz: null, item: id });
  };
  const openQuiz = (id: string) => go({ section: "quiz", quiz: id });
  const onNext = (r: Row) => (r.quiz ? openQuiz(r.id) : openItem(r.id));
  const noDesk = { why: null, tips: null, meaning: null, pack: null };
  const newQuiz = { section: "quiz", quiz: null, exam: null, lv: null, kelas: null, from: null };

  const tools: ClassTool[] = [
    {
      id: "participants",
      title: t(k("classShell.participants")),
      content: (
        <div className="mcl-drawer-stack">
          {user && (
            <div className="mcl-person">
              <span className="mcl-avatar">{user.display_name.slice(0, 2).toUpperCase()}</span>
              <div>
                <b>{user.display_name}</b>
                <small>{t(k(user.role === "admin" ? "intro.roleAdmin" : "intro.roleStudent"))}</small>
              </div>
            </div>
          )}
          <p className="mcl-note">{t(k("intro.participantsNote"))}</p>
        </div>
      ),
    },
    {
      id: "chat",
      title: t(k("classShell.chat")),
      // eslint-disable-next-line @next/next/no-img-element -- foto resmi MANABI Sensei dari /public
      icon: <img src={MANABI_SENSEI.icon} alt="" className="mcl-sensei" width={34} height={34} />,
      content: <SenseiChat context={`Add Material · ${r.course.label} · ${r.cls.label}`} suggestions={[t(k("sensei.sugExplain")), t(k("sensei.sugGrammar")), t(k("sensei.sugVocab"))]} />,
    },
    { id: "materials", title: t(k("classShell.materials")), content: <DestinationMaterials T={T} chain={folderChain(dest, locale)} /> },
    {
      id: "assignments",
      title: t(k("classShell.assignments")),
      content: (
        <div className="mcl-empty">
          <LayoutList className="size-6" aria-hidden />
          <b>{t(k("intro.noAssignments"))}</b>
          <p>{t(k("intro.noAssignmentsNote"))}</p>
        </div>
      ),
    },
  ];

  return (
    <ClassShell
      backFallback={r.cls.href}
      crumbs={[PROGRAM_CRUMB, { label: r.course.label, href: r.course.href }, { label: r.cls.label, href: r.cls.href }, { label: T.title }]}
      eyebrow=""
      title={T.title}
      titleJa="教材を追加"
      subtitle={T.sub}
      plain={(toolButtons) => (
        <div className="tm">
          <div className="t-top">
            <div>
              <h1 className="jh-serif">{T.title}</h1>
              {locale !== "ja" && (
                <p className="t-ja" lang="ja">
                  教材を追加
                </p>
              )}
              <p className="t-sub">{T.sub}</p>
              <span className="t-only" data-testid="am-access">
                {T.only}
              </span>
            </div>
            {toolButtons}
          </div>
          <div className="t-tb" role="tablist" aria-label={T.title}>
            {SECTIONS.map((id) => (
              <button key={id} type="button" role="tab" aria-selected={section === id} onClick={() => go({ section: id === "material" ? null : id, ...noDesk })} data-testid={`am-section-${id}`}>
                {locale !== "ja" && <span lang="ja">{SECTION_JA[id]}</span>}
                {T.tabs[id]}
              </button>
            ))}
          </div>
          <div className="t-pane">
            {/* Tetap terpasang saat pindah meja, supaya berkas dan isian yang belum disimpan tidak hilang. */}
            <div hidden={section !== "material"}>
              <ImportDesk
                key={fresh}
                T={T}
                dest={dest}
                onDest={setDest}
                onNext={onNext}
                onNew={() => {
                  setFresh((n) => n + 1);
                  go({ item: null });
                }}
                onQuiz={(x) => go({ ...newQuiz, from: x.id, lv: x.jlpt_level ? String(x.jlpt_level) : null, exam: dest.program === "jft" ? "jft" : null, kelas: dest.subject === "auto" ? null : dest.subject })}
              />
            </div>
            {section === "quiz" && <QuizDesk key={`${params.get("exam")}-${params.get("lv")}-${params.get("kelas")}-${params.get("from")}`} T={T} go={go} onNext={onNext} />}
            {section === "all" && params.has("why") && <WhyDesk T={T} onBack={() => go({ why: null })} />}
            {section === "all" && params.has("tips") && <TipDesk T={T} onBack={() => go({ tips: null })} />}
            {section === "all" && params.has("meaning") && <MeaningDesk T={T} onBack={() => go({ meaning: null })} />}
            {section === "all" && params.get("pack") && <PackDesk key={params.get("pack")} T={T} id={params.get("pack")!} onBack={() => go({ pack: null })} />}
            {section === "all" && !Object.keys(noDesk).some((x) => params.has(x)) && (
              <ControlDesk
                T={T}
                onWhy={() => go({ why: "1" })}
                onTips={() => go({ tips: "1" })}
                onMeaning={() => go({ meaning: "1" })}
                onPack={(id) => go({ pack: id })}
                shown={params.get("stage")}
                onItem={openItem}
                onQuiz={openQuiz}
                onFill={(exam, level, kelas) => go({ ...newQuiz, exam, lv: String(level), kelas })}
              />
            )}
            {section === "explainer" && (
              <div className="t-video">
                <ExplainerStudio T={T} dest={params.has("program") || dest.program !== "foundation" ? dest : EXPLAIN_DEFAULT} explainKey={params.get("explain")} explainType={params.get("type")} />
              </div>
            )}
          </div>
        </div>
      )}
      tools={tools}
      canAddMaterial={false}
      addMaterialHref=""
    />
  );
}

/** Materi yang sudah ada di folder tujuan kelas ini (GET /content-studio/items, disaring per folder_path). */
function DestinationMaterials({ T, chain }: { T: DeskText; chain: string[] }) {
  const { t } = useI18n();
  const tx = (key: string) => t(k(`addMaterial.${key}`));
  const [items, setItems] = useState<StudioItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const prefix = chain.slice(0, 3).join(" / ").toLowerCase();
  useEffect(() => {
    let alive = true;
    api("/content-studio/items", studioListSchema)
      .then((d) => alive && setItems(d.items.filter((x) => (x.folder_path ?? "").toLowerCase().startsWith(prefix))))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [prefix]);
  if (failed) return <p className="mcl-note">{T.failed}</p>;
  if (!items) return <p className="mcl-note">{T.loading}</p>;
  if (!items.length)
    return (
      <div className="mcl-empty">
        <FileText className="size-6" aria-hidden />
        <b>{tx("noMaterials")}</b>
        <p>{tx("noMaterialsNote")}</p>
      </div>
    );
  return (
    <ul className="mam-dest-list" data-testid="am-dest-materials">
      {items.map((x) => (
        <li key={x.id}>
          <Link href={`/course/add-material?item=${x.id}`}>
            <b>{x.title}</b>
            <small>
              {x.folder_path}, {tx(`stage.${x.stage}`)}
            </small>
          </Link>
        </li>
      ))}
    </ul>
  );
}
