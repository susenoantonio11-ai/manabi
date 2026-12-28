"use client";

/**
 * Pola kelas Grammar JLPT yang dipakai juga di kelas Grammar JFT (docs/188). Polanya tetap satu, jadi video Sensei, papan, subtitle,
 * dan sulih suaranya sama di kedua kelas dan tidak dibuat dua kali. Hanya akun official (/admin/explainers/jft-patterns).
 * JFT-Basic dan JLPT tidak punya kesetaraan resmi, jadi polanya dipilih satu per satu, tidak pernah dicentang otomatis.
 */
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { Check, Loader2, Save } from "lucide-react";
import { useCurriculumInfo } from "@/components/about/curriculum-api";
import { grammarBookOf } from "@/components/about/curriculum-data";
import { classGroups } from "@/components/grammar/grammar-eco-data";
import { api } from "@/lib/api";
import type { VideoMark } from "@/lib/explainer-videos";
import { grammarItemSchema, type GrammarItem } from "@/lib/grammar-schemas";

type Tx = (key: string, vars?: Record<string, string | number>) => string;
const choiceList = z.array(z.object({ item: grammarItemSchema.nullable(), in_class: z.boolean() }));
const savedSchema = z.object({ changed: z.array(z.string()) });

export function JftShare({ level, mark, onSaved, tx }: { /** Level JLPT kelas asal polanya. */ level: number; mark: VideoMark; onSaved: () => void; tx: Tx }) {
  const sx = (key: string, vars?: Record<string, string | number>) => tx(`jftShare.${key}`, vars);
  const [got, setGot] = useState<{ level: number; items: GrammarItem[] } | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [onlyVideo, setOnlyVideo] = useState(false);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const [round, setRound] = useState(0);
  useEffect(() => {
    let alive = true;
    api(`/admin/explainers/patterns?program=jlpt&level=${level}`, choiceList)
      .then((d) => {
        if (!alive) return;
        const items = d.flatMap((c) => (c.in_class && c.item ? [c.item] : []));
        setGot({ level, items });
        setPicked(new Set(items.filter((g) => g.in_jft).map((g) => g.id)));
      })
      .catch(() => alive && setGot({ level, items: [] }));
    return () => {
      alive = false;
    };
  }, [level, round]);
  const edition = grammarBookOf(level);
  const { info: book } = useCurriculumInfo(edition?.slug, !!edition);
  const items = got?.level === level ? got.items : null;
  const hasVideo = (g: GrammarItem) => mark(`grammar:${g.id}`, "") !== "";
  const modules = useMemo(() => classGroups(items ?? [], level, book), [items, level, book]);
  const was = useMemo(() => new Set((items ?? []).filter((g) => g.in_jft).map((g) => g.id)), [items]);
  const on = [...picked].filter((id) => !was.has(id));
  const off = [...was].filter((id) => !picked.has(id));
  const dirty = on.length + off.length > 0;
  const toggle = (id: string, yes: boolean) => {
    setState("idle");
    setPicked((p) => {
      const next = new Set(p);
      if (yes) next.add(id);
      else next.delete(id);
      return next;
    });
  };
  const save = async () => {
    setState("saving");
    try {
      await api("/admin/explainers/jft-patterns", savedSchema, { method: "POST", body: { on, off } });
      setState("saved");
      setRound((n) => n + 1);
      onSaved();
    } catch {
      setState("failed");
    }
  };
  const a = level === 5 ? "A1" : "A2";
  return (
    <details className="jsh mam-field is-wide" data-testid="jft-share">
      <summary data-testid="jft-share-open">
        {sx("title", { n: level, a })} <small>{items ? sx("count", { n: picked.size, total: items.length }) : tx("loading")}</small>
      </summary>
      <p className="mam-hint">{sx("hint", { n: level })}</p>
      <label className="jsh-row is-filter">
        <input type="checkbox" checked={onlyVideo} onChange={(e) => setOnlyVideo(e.target.checked)} data-testid="jft-share-video-only" />
        <span>{sx("onlyVideo")}</span>
      </label>
      <div className="jsh-list mnb-scroll" data-testid="jft-share-list">
        {items && !items.length && <p className="mam-hint">{sx("none", { n: level })}</p>}
        {modules.map((m) => {
          const rows = m.items.filter((g) => !onlyVideo || hasVideo(g));
          if (!rows.length) return null;
          return (
            <fieldset key={m.index}>
              <legend>{tx("newPattern.module", { n: String(m.index).padStart(2, "0"), name: m.name || tx("newPattern.otherModule") })}</legend>
              {rows.map((g) => (
                <label key={g.id} className="jsh-row">
                  <input type="checkbox" checked={picked.has(g.id)} onChange={(e) => toggle(g.id, e.target.checked)} data-testid={`jft-share-${g.id}`} />
                  <span>
                    <b lang="ja">{g.pattern}</b>
                    <small>{mark(`grammar:${g.id}`, g.meaning_id)}</small>
                  </span>
                </label>
              ))}
            </fieldset>
          );
        })}
      </div>
      <div className="jsh-foot">
        <button type="button" className="mam-btn is-primary" onClick={() => void save()} disabled={!dirty || state === "saving"} data-testid="jft-share-save">
          {state === "saving" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : state === "saved" && !dirty ? <Check className="size-4" aria-hidden /> : <Save className="size-4" aria-hidden />}
          {state === "saved" && !dirty ? sx("saved") : sx("save")}
        </button>
        <span role="status" data-testid="jft-share-status">
          {state === "failed" ? sx("failed") : dirty ? sx("pending", { on: on.length, off: off.length }) : state === "saved" ? sx("done") : ""}
        </span>
      </div>
    </details>
  );
}
