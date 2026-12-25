"use client";

/** Memilih paket soal. Dirancang untuk ratusan paket: folder, pencarian, saringan, lalu nomor per 50 atau daftar (user 2026-12-26). */
import { useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import type { Package } from "@/lib/exam-setup";
import type { SetupText } from "./setup-text";

const GROUP = 50;
const ROWS = 8;
/** 0 semua, 1 belum, 2 sudah, 3 di bawah 60. */
const stateOf = (p: Package) => (!p.answered ? 1 : p.score !== null && p.score < 60 ? 3 : 2);
const TONE = ["", "", " ok", " lm"];
const FILTERS = [0, 1, 2, 3] as const;

type Props = { T: SetupText; packages: Package[]; value: string[]; onChange: (ids: string[]) => void; onDone: () => void };

export function PackagePicker({ T, packages, value, onChange, onDone }: Props) {
  const [folder, setFolder] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(0);
  const [list, setList] = useState(false);
  const [group, setGroup] = useState(0);
  const [rows, setRows] = useState(ROWS);
  const names = [...new Set(packages.map((p) => p.folder ?? ""))];
  const at = folder !== null && names.includes(folder) ? folder : names[0];
  const q = query.trim().toLowerCase();
  const mine = packages.filter((p) => (p.folder ?? "") === at);
  const fits = (p: Package) => !filter || stateOf(p) === filter || (filter === 2 && stateOf(p) === 3);
  const chosen = new Set(value);
  const toggle = (id: string) => onChange(chosen.has(id) ? value.filter((x) => x !== id) : [...value, id]);
  const said = (p: Package) => (!p.answered ? T.untouched : p.done ? fill(T.scoreN, { n: p.score ?? 0 }) : fill(T.started, { a: p.answered, b: p.questions }));
  // Angka di judul paket dipakai sebagai nomornya bila tidak ada yang sama. Selain itu urutannya.
  const numbers = mine.map((p) => /(\d+)(?!.*\d)/.exec(p.title)?.[1]);
  const clear = numbers.every(Boolean) && new Set(numbers).size === numbers.length;
  const numberOf = (i: number) => (clear ? numbers[i]! : String(i + 1));
  const found = (q ? packages.filter((p) => `${p.folder ?? ""} ${p.title}`.toLowerCase().includes(q)) : mine).filter(fits);
  const asList = !!q || list;
  const total = packages.filter((p) => chosen.has(p.id));

  return (
    <div className="a-pl" data-testid="package-picker">
      <div className="ca">
        <label htmlFor="a-cari">{T.search}</label>
        <input
          id="a-cari"
          type="search"
          placeholder={T.searchPh}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setRows(ROWS);
          }}
          data-testid="package-search"
        />
      </div>
      <div className="fd" role="group" aria-label={T.folder}>
        {names.map((n) => {
          const inside = packages.filter((p) => (p.folder ?? "") === n);
          const picked = inside.filter((p) => chosen.has(p.id)).length;
          return (
            <button
              key={n}
              type="button"
              aria-pressed={!q && n === at}
              onClick={() => {
                setFolder(n);
                setQuery("");
                setGroup(0);
                setRows(ROWS);
              }}
            >
              <span>{n || T.noFolder}</span>
              <small>{picked ? fill(T.tPartsN, { a: picked, b: inside.length }) : inside.length}</small>
            </button>
          );
        })}
      </div>
      <div className="kn">
        <div className="tp">
          <div className="sf" role="group" aria-label={T.filter}>
            {FILTERS.map((f) => (
              <button key={f} type="button" className={TONE[f].trim() || undefined} aria-pressed={filter === f} onClick={() => setFilter(f)} data-testid={`package-filter-${f}`}>
                {T.filters[f]}
              </button>
            ))}
          </div>
          <div className="vw" role="group" aria-label={T.viewLabel}>
            {T.views.map((n, i) => (
              <button
                key={n}
                type="button"
                aria-pressed={asList === !!i}
                onClick={() => {
                  setList(!!i);
                  setQuery("");
                }}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        {asList ? (
          <>
            <p className="dj">{fill(T.nPackages, { n: found.length })}</p>
            <div className="dp">
              {found.slice(0, rows).map((p) => (
                <button key={p.id} type="button" aria-pressed={chosen.has(p.id)} onClick={() => toggle(p.id)} data-testid="package-row">
                  <i aria-hidden />
                  <b>{p.title}</b>
                  <span>{fill(T.questions, { n: p.questions })}</span>
                  <span>{said(p)}</span>
                </button>
              ))}
            </div>
            {!found.length && <p className="a-kt">{T.noMatch}</p>}
            {found.length > rows && (
              <button type="button" className="a-kc" onClick={() => setRows(rows + 20)}>
                {fill(T.moreN, { n: Math.min(20, found.length - rows) })}
              </button>
            )}
          </>
        ) : (
          Array.from({ length: Math.ceil(mine.length / GROUP) }, (_, g) => {
            const from = g * GROUP;
            const part = mine.slice(from, from + GROUP);
            const shown = part.map((p, i) => ({ p, no: numberOf(from + i) })).filter((x) => fits(x.p));
            const all = shown.length > 0 && shown.every((x) => chosen.has(x.p.id));
            const open = group === g;
            return (
              <div key={g} className="kl">
                <div className="kh">
                  <button type="button" className="kb" aria-expanded={open} onClick={() => setGroup(open ? -1 : g)}>
                    <i aria-hidden />
                    <span>
                      <b>{fill(T.range, { a: numberOf(from), b: numberOf(from + part.length - 1) })}</b>
                      {fill(T.rangeDone, { a: part.filter((p) => p.done).length, b: part.length })}
                    </span>
                  </button>
                  {open && shown.length > 0 && (
                    <button
                      type="button"
                      className="a-ln"
                      onClick={() => {
                        const ids = shown.map((x) => x.p.id);
                        onChange(all ? value.filter((x) => !ids.includes(x)) : [...new Set([...value, ...ids])]);
                      }}
                    >
                      {all ? T.selectNone : T.selectAll}
                    </button>
                  )}
                </div>
                {open &&
                  (shown.length ? (
                    <div className="pt">
                      {shown.map(({ p, no }) => (
                        <button key={p.id} type="button" className={`a-pt${TONE[stateOf(p)]}`} aria-pressed={chosen.has(p.id)} aria-label={`${p.title}, ${said(p)}`} title={`${p.title}, ${said(p)}`} onClick={() => toggle(p.id)} data-testid="package-number">
                          {no}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="a-kt">{T.noMatch}</p>
                  ))}
              </div>
            );
          })
        )}
      </div>
      <div className="bw">
        <b>{total.length ? fill(T.picked, { n: total.length, q: total.reduce((a, p) => a + p.questions, 0) }) : T.pickedNone}</b>
        <button type="button" className="a-kc hi" onClick={onDone} data-testid="package-done">
          {T.usePicked}
        </button>
      </div>
    </div>
  );
}
