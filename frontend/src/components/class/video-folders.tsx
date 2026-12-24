"use client";

/**
 * Daftar video avatar di Add Material (docs/96): yang belum tayang tetap di atas supaya mudah dilanjutkan, yang sudah tayang
 * masuk folder level (N5 sampai N1) lalu folder jenis materi (Bunpou, Kanji, Kosakata, Dokkai, Choukai, Kaiwa).
 */
import { useState, type ReactNode } from "react";
import { ChevronRight, Folder, FolderOpen } from "lucide-react";
import type { ExplainerVideoItem } from "@/lib/explainer-videos";
import { MATERIAL_CODES, PROGRAM_KINDS, kindOfKey, type MaterialKind } from "@/lib/material-types";

type Tx = (key: string, vars?: Record<string, string | number>) => string;
const LEVELS = ["N5", "N4", "N3", "N2", "N1"];
const kindOf = (x: ExplainerVideoItem): MaterialKind => kindOfKey(x.key, x.kind) ?? "question";
/** Folder level dari data materinya. Materi tanpa level tidak ditebak. */
const levelOf = (x: ExplainerVideoItem) => x.level?.match(/^N[1-5]$/)?.[0] ?? (kindOf(x) === "kana" ? "kana" : x.level?.startsWith("JFT") ? x.level : "other");

export function VideoFolders({ items, currentId, tx, children: row }: { items: ExplainerVideoItem[]; currentId: string | null; tx: Tx; children: (x: ExplainerVideoItem) => ReactNode }) {
  const fx: Tx = (key, vars) => tx(`video.folder.${key}`, vars);
  /** Folder yang dibuka atau ditutup sendiri. Selain itu, folder video yang sedang dibuka (atau yang terbaru tayang) terbuka. */
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  const live = items.filter((x) => x.status === "approved");
  const work = items.filter((x) => x.status !== "approved");
  const at = live.find((x) => x.id === currentId) ?? live[0];
  const auto = at ? [levelOf(at), `${levelOf(at)}/${kindOf(at)}`] : [];
  const isOpen = (path: string) => chosen[path] ?? auto.includes(path);
  const extra = [...new Set(live.map(levelOf))].filter((l) => !LEVELS.includes(l)).sort((a, b) => Number(a === "other") - Number(b === "other") || a.localeCompare(b));
  const name = (l: string) => (l === "kana" || l === "other" ? fx(l) : l);

  const folder = (path: string, label: ReactNode, n: number, inside: () => ReactNode) => {
    const open = isOpen(path);
    const Icon = open ? FolderOpen : Folder;
    return (
      <li key={path}>
        <button type="button" className="exv-folder" aria-expanded={open} onClick={() => setChosen((c) => ({ ...c, [path]: !open }))} data-testid="exv-folder" data-path={path}>
          <ChevronRight className="is-chev size-4" aria-hidden />
          <Icon className="size-4" aria-hidden />
          {label}
          <small>{fx("n", { n })}</small>
        </button>
        {open && inside()}
      </li>
    );
  };
  const list = (rows: ExplainerVideoItem[], inside = false) => (
    <ul className={`exs-items${inside ? " exv-inside" : ""}`}>
      {rows.map((x) => (
        <li key={x.id}>{row(x)}</li>
      ))}
    </ul>
  );

  return (
    <div className="exv-folders" data-testid="exv-items">
      {work.length > 0 && (
        <>
          <h4>
            {fx("work")} <span>{work.length}</span>
          </h4>
          {list(work)}
        </>
      )}
      <h4>
        {fx("live")} <span>{live.length}</span>
      </h4>
      <ul>
        {[...LEVELS, ...extra].map((l) => {
          const here = live.filter((x) => levelOf(x) === l);
          const kinds = PROGRAM_KINDS.jlpt.filter((k) => (LEVELS.includes(l) && k !== "question") || here.some((x) => kindOf(x) === k));
          if (here.some((x) => kindOf(x) === "kana")) kinds.push("kana");
          return folder(l, <span>{name(l)}</span>, here.length, () => (
            <ul className="exv-inside">
              {kinds.map((k) => {
                const rows = here.filter((x) => kindOf(x) === k);
                return folder(
                  `${l}/${k}`,
                  <>
                    {MATERIAL_CODES[k] && <span className="exs-code">{MATERIAL_CODES[k]}</span>}
                    <span>{tx(`kinds.${k}`)}</span>
                  </>,
                  rows.length,
                  () => (rows.length ? list(rows, true) : <p className="mam-hint exv-inside">{fx("none")}</p>),
                );
              })}
            </ul>
          ));
        })}
      </ul>
    </div>
  );
}
