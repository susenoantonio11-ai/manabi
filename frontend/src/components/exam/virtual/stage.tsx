"use client";

/** Page 1 di layar lebar (docs/226): ruang ujian dari gambar user. Tulisan dan tombolnya HTML asli di atas gambar 1671 x 941, miring mengikuti panelnya. */
import { ArrowDown, ArrowRight, Check, ListChecks, Loader2, MonitorCheck, Play, RefreshCw, Ticket as TicketIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { fill } from "@/components/course/jlpt-text";
import { ACTS } from "./exam-face";
import { Info } from "./info";
import { ACT_ICON, BookOpen, box, checkRows, choiceRows, EnterButton, facts, Foot, GuardSwitch, I, INFO_ICON, Ja, Mark, P, SaveLinks, securityRows, SET_ICON, Settings2, ShieldCheck, unsaved, Unfinished, type RoomProps } from "./parts";
import { Settings } from "./settings";
import { JA } from "./virtual-text";

/** Lima baris panel kiri: ikon, tulisan, dan kotaknya di gambar. */
const LEFT = [
  { ix: 102, iy: 271, is: 38.7, y: 271.5, jy: 293.8, k: 0.07, by: 239, bh: 55, bk: 0.09 },
  { ix: 103, iy: 335, is: 37, y: 334, jy: 357, k: 0.052, by: 307, bh: 54, bk: 0.07 },
  { ix: 105, iy: 398, is: 37, y: 398, jy: 418.5, k: 0.025, by: 371, bh: 54, bk: 0.04 },
  { ix: 105, iy: 461, is: 36, y: 458.3, jy: 479, k: 0.01, by: 435, bh: 54, bk: 0.012 },
  { ix: 106, iy: 525, is: 37.8, y: 520.4, jy: 542.3, k: -0.004, by: 499, bh: 54, bk: -0.012 },
];
const TIPS = [[661, -0.053, 657], [688.5, -0.053, 685], [715, -0.06, 712], [742.7, -0.062, 740]];
const RIGHT = [[527, 543.6, 529.5], [568, 583.6, 570], [607, 624.4, 610.5], [650.3, 668, 652]];
const CHECK = [[503.2, 497], [539.6, 533.5], [575.8, 570], [611, 606]];

/** Tulisan yang lebih panjang dari tempatnya dikecilkan, paling jauh sampai 70%. */
function useFit() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const measure = () => {
      const u = el.clientWidth / 1671;
      // Isi layar tengah ditulis dalam piksel, jadi ikut mengecil bersama ruangnya
      el.style.setProperty("--z", String(Math.max(0.76, Math.min(1, u * 1.08))));
      const all = [...el.querySelectorAll<HTMLElement>("[data-m]")];
      all.forEach((x) => x.style.setProperty("--f", "1"));
      const sizes = all.map((x) => x.offsetWidth);
      const fit = all.map((x, i) => Math.max(0.7, Math.min(1, (Number(x.dataset.m) * u) / sizes[i])));
      // Baris yang sekelompok (tips) sama besarnya
      const row = Math.min(...fit.filter((_, i) => all[i].dataset.g));
      all.forEach((x, i) => x.style.setProperty("--f", String(x.dataset.g ? row : fit[i])));
    };
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    // Isi yang berganti (bahasa, pilihan, hasil cek) diukur lagi
    const changed = new MutationObserver(measure);
    changed.observe(el, { subtree: true, childList: true, characterData: true });
    void document.fonts.ready.then(measure);
    return () => {
      seen.disconnect();
      changed.disconnect();
    };
  }, []);
  return ref;
}

export function Stage(p: RoomProps) {
  const { V, desk, data, goBank } = p;
  const ref = useFit();
  const { view } = desk;
  return (
    <div className="vr-hall">
      <div className="vr-stage" ref={ref} data-view={view.at}>
        <h1 className="sr-only">Smart Exam Room</h1>
        <Left {...p} />
        {view.at === "front" ? <Front {...p} /> : <Panel {...p} />}
        {view.at === "set" ? <Summary {...p} /> : <Environment {...p} />}
        <div className="vr-floor">
          {view.at === "front" && <Unfinished desk={desk} data={data} />}
          <button type="button" className="v-next" onClick={goBank} data-testid="go-bank">
            <small>{fill(V.page, { n: 2 })}</small> {V.pages[1]} <ArrowDown aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}

function Left({ V, desk }: RoomProps) {
  const { view, setView } = desk;
  const set = view.at === "set";
  const names = set ? V.sets : V.info;
  const icons = set ? SET_ICON : INFO_ICON;
  const tips = set ? V.howList : V.tipList;
  return (
    <nav aria-label={set ? V.setTitle : V.prepTitle}>
      <I of={set ? Settings2 : BookOpen} x={109} y={197} s={56} k={0.07} w={1.8} c="#8fe6ff" />
      <P x={160} y={203} s={24} k={0.103} m={186}>{set ? V.setTitle : V.prepTitle}</P>
      <Ja desk={desk} x={159} y={227.5} s={16.6} k={0.09}>{set ? JA.setTitle : JA.prepTitle}</Ja>
      {LEFT.map((r, i) => {
        const on = view.at !== "front" && view.n === i;
        return (
          <button key={i} type="button" className="vb is-row" aria-pressed={on} style={box(65, r.by, 322, r.bh, r.bk)} onClick={() => setView({ at: set ? "set" : "info", n: i })} data-testid={set ? `rules-${["exam", "source", "time", "help", "guard"][i]}` : `info-${i}`}>
            <span className="sr-only">{names[i]}</span>
          </button>
        );
      })}
      <div aria-hidden className="v-pass">
        {LEFT.map((r, i) => (
          <span key={i}>
            <I of={icons[i]} x={r.ix} y={r.iy} s={r.is} k={r.k} w={2} />
            <P x={147} y={desk.locale === "ja" ? r.y + 11 : r.y} s={18.5} k={r.k} m={205}>{names[i]}</P>
            <Ja desk={desk} x={147} y={r.jy} s={15} k={r.k}>{(set ? JA.sets : JA.info)[i]}</Ja>
            <svg className="v-arrow" viewBox="0 0 12 18" style={box(362, [285, 342, 399, 456, 514][i], 11, 17)}>
              <path d="M2 2l8 7l-8 7" />
            </svg>
          </span>
        ))}
      </div>
      <P x={140} y={605} s={21} k={-0.036} m={210}>{set ? V.how : V.tips}</P>
      <Ja desk={desk} x={140} y={628} s={15.8} k={-0.03}>{set ? JA.how : JA.tips}</Ja>
      {tips.map((x, i) => (
        <span key={x}>
          <Check aria-hidden className="vi" strokeWidth={4} style={{ ...box(101, TIPS[i][2], 0, 0), "--s": 20, "--k": "0deg", color: "#ffd83d" } as React.CSSProperties} />
          <P x={124} y={TIPS[i][0]} s={15.6} k={TIPS[i][1]} m={236} w={500} data-g="tips">{x}</P>
        </span>
      ))}
    </nav>
  );
}

function Front({ V, desk, checks }: RoomProps) {
  const { act, pickAct, face, custom, S, setView } = desk;
  return (
    <section aria-label={V.pages[0]} data-testid="exam-ticket">
      <div role="group" aria-label={V.category}>
        {ACTS.map((a, i) => {
          const Icon = ACT_ICON[a];
          return (
            <button key={a} type="button" className="vb is-act" aria-pressed={a === act} style={box(478 + i * 182, 194, 172, 48)} onClick={() => pickAct(a)} data-testid={`pick-act-${a}`}>
              <Icon aria-hidden />
              <span>
                <b>{V.acts[a]}</b>
                {desk.locale !== "ja" && <small lang="ja">{JA.acts[a]}</small>}
              </span>
            </button>
          );
        })}
      </div>
      <P x={494} y={304} s={26} m={306} data-testid="ticket-name">{face.name}</P>
      <P x={494} y={323.5} s={13.5} ja w={600} m={300}>{face.ja}</P>
      <button type="button" className="vb is-gold-line" style={box(812, 288, 146, 33)} onClick={() => setView({ at: "set", n: 0 })} data-testid="exam-options">
        <Settings2 aria-hidden /> {V.setTitle}
        {custom && (
          <span className="v-dot" data-testid="ticket-mine">
            <span className="sr-only">{S.mine}</span>
          </span>
        )}
      </button>
      {facts(V, desk).map((f, i) => (
        <span key={f.label}>
          <I of={f.icon} x={[539, 769, 1001][i]} y={369} s={46} w={1.8} />
          <P x={[578, 808, 1042][i]} y={361.5} s={16.5} w={500} m={140}>{f.label}</P>
          <P x={[578, 808, 1042][i]} y={386} s={19} m={[148, 150, 150][i]} data-testid={f.testId}>{f.value}</P>
        </span>
      ))}
      <I of={ShieldCheck} x={537} y={446} s={50} c="#8fe6ff" />
      <P x={579} y={441} s={19.5} m={270}>{V.check}</P>
      <Ja desk={desk} x={579} y={462.7} s={16.8}>{JA.check}</Ja>
      <button type="button" className="vb is-line" style={box(866, 432, 108, 27)} onClick={checks.again} data-testid="check-again">
        <RefreshCw aria-hidden /> {V.recheck}
      </button>
      {checkRows(V, checks, false).map((r, i) => {
        const [y, cy] = CHECK[i];
        return (
          <span key={r.id} data-testid={`check-${r.id}`} data-good={String(r.good)}>
            <I of={r.icon} x={538} y={cy} s={34} w={2} />
            <P x={577} y={y} s={16.2} m={158}>{V.checks[r.id]}</P>
            <Ja desk={desk} x={738} y={y - 0.5} s={13.5}>{JA.checks[r.id]}</Ja>
            {r.act ? (
              <button type="button" className="vb is-check" style={box(846, cy - 14, 130, 28)} onClick={r.act} data-testid="exam-bell-test">
                <Mark good={r.good} /> <span className={r.good ? "is-ok" : r.good === false ? "is-low" : undefined}>{r.text}</span>
              </button>
            ) : (
              <span className="vb is-check" style={box(846, cy - 14, 130, 28)}>
                <Mark good={r.good} />{" "}
                <span className={r.good ? "is-ok" : r.good === false ? "is-low" : undefined}>
                  {r.text} {r.more && <small>{r.more}</small>}
                </span>
              </span>
            )}
          </span>
        );
      })}
      <EnterButton V={V} desk={desk} className="vb is-door">
        {(label, busy) => (
          <>
            <Play aria-hidden /> {label} {busy ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowRight aria-hidden />}
          </>
        )}
      </EnterButton>
      <div className="vr-foot">
        <Foot V={V} desk={desk} checks={checks} />
      </div>
    </section>
  );
}

/** Layar pengaturan dan info di panel tengah. */
function Panel(p: RoomProps) {
  const { V, desk } = p;
  const { view, set, setView } = desk;
  const setting = view.at === "set";
  return (
    <section aria-label={setting ? V.setTitle : V.prepTitle}>
      <div className="vr-mid" aria-hidden />
      <div className="vr-panel mnb-scroll" key={view.at + (view.at === "front" ? "" : view.n)}>{setting ? <Settings {...p} /> : <Info {...p} />}</div>
      {setting ? (
        <button type="button" className={set.changes ? "vb is-door" : "vb is-door is-saved"} disabled={!set.changes || !!set.block} onClick={set.save} data-testid="rules-save">
          <Check aria-hidden /> {set.changes ? V.save : V.saved}
        </button>
      ) : (
        <button type="button" className="vb is-door" onClick={() => setView({ at: "front" })} data-testid="info-close">
          {V.leave} <ArrowRight aria-hidden />
        </button>
      )}
      <div className="vr-foot">{setting ? <SaveLinks V={V} desk={desk} /> : <p className="v-foot">{V.foot}</p>}</div>
    </section>
  );
}

function Environment({ V, desk, checks }: RoomProps) {
  return (
    <aside aria-label={V.room}>
      <I of={MonitorCheck} x={1324} y={233} s={56} k={-0.09} w={1.8} c="#8fe6ff" />
      <P x={1367} y={223.5} s={23} k={-0.128} m={244}>{V.room}</P>
      <Ja desk={desk} x={1368} y={247} s={16.9} k={-0.1}>{JA.room}</Ja>
      <P x={1362} y={423.7} s={15.5} k={-0.02} m={170} className="is-ok">{V.roomGood}</P>
      <I of={ShieldCheck} x={1318} y={479} s={50} c="#8fe6ff" />
      <P x={1361} y={474} s={21} m={240}>{V.security}</P>
      <Ja desk={desk} x={1361} y={496.5} s={16}>{JA.security}</Ja>
      {securityRows(desk, checks, V).map((r, i) => {
        const [y, jy, cy] = RIGHT[i];
        return (
          <span key={r.name}>
            <I of={r.icon} x={1311} y={cy} s={30} w={2} />
            <P x={1349} y={desk.locale === "ja" ? y + 7 : y} s={15} m={184}>{r.name}</P>
            <Ja desk={desk} x={1349.5} y={jy} s={12.8}>{r.ja}</Ja>
            <span className="vb is-pill" style={box(1535, cy - 13, 78, 26)}>
              {r.on === null ? <GuardSwitch V={V} desk={desk} /> : <span className={r.on ? "v-pill" : "v-pill is-none"}>{r.on ? <Mark good /> : null} {r.on ? V.active : V.inactive}</span>}
            </span>
          </span>
        );
      })}
      <P x={1374} y={713} s={19} k={0.027} m={220}>{V.practice}</P>
      <Ja desk={desk} x={1375} y={735} s={15.7} k={0.032}>{JA.practice}</Ja>
    </aside>
  );
}

/** Kartu ujian dan ringkasan pilihan selama pengaturannya dibuka. */
function Summary({ V, desk }: RoomProps) {
  const { set, act } = desk;
  const [time, total] = facts(V, desk, true);
  return (
    <aside aria-label={V.ticket}>
      <div className="vr-side" aria-hidden />
      <I of={TicketIcon} x={1324} y={233} s={50} k={-0.09} w={1.8} c="#8fe6ff" />
      <P x={1367} y={223.5} s={23} k={-0.128} m={240}>{V.ticket}</P>
      <Ja desk={desk} x={1368} y={247} s={16.9} k={-0.1}>{JA.ticket}</Ja>
      <P x={1306} y={310} s={27} k={-0.07} m={292} data-testid="set-name">{set.face.name}</P>
      <P x={1306} y={338} s={18} k={-0.06} w={600} m={290}>{V.acts[act]}</P>
      <P x={1306} y={376} s={17} k={-0.045} w={600} m={290} className="is-gold" data-testid="set-total">{total.value}</P>
      <P x={1306} y={402} s={17} k={-0.035} w={600} m={290} className="is-gold">{time.value}</P>
      <I of={ListChecks} x={1318} y={479} s={46} c="#8fe6ff" />
      <P x={1361} y={474} s={21} m={240}>{V.choices}</P>
      <Ja desk={desk} x={1361} y={496.5} s={16}>{JA.choices}</Ja>
      {choiceRows(V, desk).map((r, i) => {
        const [y, jy, cy] = RIGHT[i];
        return (
          <span key={r.name}>
            <I of={r.icon} x={1311} y={cy} s={30} w={2} />
            <P x={1349} y={y} s={13} w={500} m={258} className="is-soft">{r.name}</P>
            <P x={1349} y={jy + 1} s={15.5} m={258}>{r.value}</P>
          </span>
        );
      })}
      <P x={1374} y={713} s={19} k={0.027} m={225} data-testid="rules-state">{unsaved(V, set.changes)}</P>
      <Ja desk={desk} x={1375} y={735} s={15.7} k={0.032}>{set.changes ? JA.unsaved : JA.saved}</Ja>
    </aside>
  );
}
