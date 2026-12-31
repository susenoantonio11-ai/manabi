"use client";

/** Page 1 di ponsel dan layar sempit (docs/226): isi yang sama dengan stage.tsx, ditumpuk ke bawah. */
import { ArrowDown, ArrowRight, Check, Loader2, Play } from "lucide-react";
import { fill } from "@/components/course/jlpt-text";
import { ACTS } from "./exam-face";
import { Info } from "./info";
import { ACT_ICON, checkRows, ChevronRight, EnterButton, facts, Foot, GuardSwitch, INFO_ICON, Mark, SaveLinks, SET_ICON, Settings2, ShieldCheck, unsaved, Unfinished, type RoomProps } from "./parts";
import { Settings } from "./settings";
import { JA } from "./virtual-text";

export function Narrow(p: RoomProps) {
  const { V, desk, data, goBank } = p;
  const { view, setView, set } = desk;
  const two = desk.locale !== "ja";
  return (
    <div className="vn">
      <header>
        <h1 className="sr-only">Smart Exam Room</h1>
      </header>
      <div className="vn-body">
        {view.at === "front" && <Unfinished desk={desk} data={data} />}
        {view.at === "set" && (
          <nav className="vn-tabs" aria-label={V.setTitle}>
            {V.setsShort.map((x, i) => {
              const Icon = SET_ICON[i];
              return (
                <button key={x} type="button" aria-pressed={view.n === i} onClick={() => setView({ at: "set", n: i })} data-testid={`rules-${["exam", "source", "time", "help", "guard"][i]}`}>
                  <Icon aria-hidden /> {x}
                </button>
              );
            })}
          </nav>
        )}
        <section className="vn-card" data-testid={view.at === "front" ? "exam-ticket" : undefined}>
          {view.at === "front" ? (
            <Front {...p} />
          ) : (
            <>
              {view.at === "set" ? <Settings {...p} /> : <Info {...p} />}
              {view.at === "set" ? (
                <>
                  <p className="vn-sum">
                    <b data-testid="set-name">{set.face.name}</b> <span data-testid="set-total">{facts(V, desk, true)[1].value}</span>, {facts(V, desk, true)[0].value}
                  </p>
                  <button type="button" className={set.changes ? "vn-go" : "vn-go is-saved"} disabled={!set.changes || !!set.block} onClick={set.save} data-testid="rules-save">
                    <Check aria-hidden /> {set.changes ? V.save : V.saved}
                  </button>
                  <p className="v-foot" data-testid="rules-state">{unsaved(V, set.changes)}</p>
                  <SaveLinks V={V} desk={desk} />
                </>
              ) : (
                <button type="button" className="vn-go" onClick={() => setView({ at: "front" })} data-testid="info-close">
                  {V.leave} <ArrowRight aria-hidden />
                </button>
              )}
            </>
          )}
        </section>
        {view.at === "front" && (
          <nav className="vn-info" aria-label={V.prepTitle}>
            <h2>
              {V.prepTitle} {two && <span lang="ja">{JA.prepTitle}</span>}
            </h2>
            {V.info.map((x, i) => {
              const Icon = INFO_ICON[i];
              return (
                <button key={x} type="button" onClick={() => setView({ at: "info", n: i })} data-testid={`info-${i}`}>
                  <Icon aria-hidden /> <span>{x}</span> <ChevronRight aria-hidden />
                </button>
              );
            })}
          </nav>
        )}
        <button type="button" className="v-next" onClick={goBank} data-testid="go-bank">
          <small>{fill(V.page, { n: 2 })}</small> {V.pages[1]} <ArrowDown aria-hidden />
        </button>
      </div>
    </div>
  );
}

function Front({ V, desk, checks }: RoomProps) {
  const { act, pickAct, face, custom, S, setView } = desk;
  const two = desk.locale !== "ja";
  return (
    <>
      <div className="vn-acts" role="group" aria-label={V.category}>
        {ACTS.map((a) => {
          const Icon = ACT_ICON[a];
          return (
            <button key={a} type="button" aria-pressed={a === act} onClick={() => pickAct(a)} data-testid={`pick-act-${a}`}>
              <Icon aria-hidden />
              <span>
                {V.acts[a]}
                {two && <small lang="ja">{JA.acts[a]}</small>}
              </span>
            </button>
          );
        })}
      </div>
      <div className="vn-name">
        <h2 data-testid="ticket-name">{face.name}</h2>
        <span lang="ja">{face.ja}</span>
        <button type="button" onClick={() => setView({ at: "set", n: 0 })} data-testid="exam-options">
          <Settings2 aria-hidden /> {V.setTitle}
          {custom && (
            <span className="v-dot" data-testid="ticket-mine">
              <span className="sr-only">{S.mine}</span>
            </span>
          )}
        </button>
      </div>
      <dl className="vn-facts">
        {facts(V, desk).map((f) => (
          <div key={f.label}>
            <f.icon aria-hidden />
            <dt>{f.label}</dt>
            <dd data-testid={f.testId}>{f.value}</dd>
          </div>
        ))}
      </dl>
      <div className="vn-check">
        <div>
          <ShieldCheck aria-hidden />
          <h3>
            {V.check}
            {two && <span lang="ja">{JA.check}</span>}
          </h3>
          <button type="button" onClick={checks.again} data-testid="check-again">
            {V.recheck}
          </button>
        </div>
        {checkRows(V, checks, true).map((r) => {
          const tone = r.good ? "is-ok" : r.good === false ? "is-low" : undefined;
          return (
            <div key={r.id} data-testid={`check-${r.id}`} data-good={String(r.good)}>
              <r.icon aria-hidden />
              <b>
                {V.checks[r.id]}
                {two && <small lang="ja">{JA.checks[r.id]}</small>}
              </b>
              {r.act ? (
                <button type="button" className="vn-ring" onClick={r.act} data-testid="exam-bell-test">
                  <Mark good={r.good} /> <span className={tone}>{r.text}</span>
                </button>
              ) : (
                <em>
                  <Mark good={r.good} /> <span className={tone}>{r.more && r.good ? r.more : r.text}</span>
                </em>
              )}
            </div>
          );
        })}
        <div>
          <ShieldCheck aria-hidden />
          <b>
            {V.guard}
            {two && <small lang="ja">{JA.guard}</small>}
          </b>
          <GuardSwitch V={V} desk={desk} />
        </div>
      </div>
      <EnterButton V={V} desk={desk} className="vn-go">
        {(label, busy) => (
          <>
            <Play aria-hidden /> {label} {busy ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowRight aria-hidden />}
          </>
        )}
      </EnterButton>
      <Foot V={V} desk={desk} checks={checks} />
    </>
  );
}
