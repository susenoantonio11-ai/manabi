"use client";

/** Persiapan simulasi JFT dari buku soal yang ditayangkan admin (docs/104). Bentuk ujian: jpf.go.jp/jft-basic. */
import { GraduationCap, Info, SquareCheckBig } from "lucide-react";
import { useState } from "react";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import type { JftAvailability } from "@/lib/practice-schemas";
import { CardTitle } from "./exam-dashboard";
import { Choices, Row, StartButton } from "./exam-setup";
import { useStartExam, type JftPool } from "./use-exam";
import "./jlpt-simulation.css";

export const JFT_SECTIONS = ["script_vocabulary", "conversation_expression", "listening", "reading"] as const;
const RULES = ["time", "section", "listening", "result"] as const;

export function JftSetup({ pool, room }: { pool: JftPool; room: JftAvailability }) {
  const { t } = useI18n();
  const [book, setBook] = useState("mix");
  const { busy, start } = useStartExam();
  const chosen = room.books.find((b) => b.id === book);
  const total = chosen?.questions ?? pool.total;
  const go = () => start({ type: "jft", pool, categories: [], count: total, minutes: room.minutes, unverified: false, bookId: chosen?.id });
  return (
    <div className="exr-setup" data-testid="jft-setup">
      <section className="mcl-card exr-card" aria-labelledby="setup-title">
        <CardTitle id="setup-title" icon={GraduationCap} sub={t("jftSim.setupSub")}>
          {t("jftSim.title")}
        </CardTitle>
        <p className="exr-notice" role="note">
          <Info aria-hidden />
          <span>
            <b>{t("jftSim.notOfficial")}</b> {t("jftSim.source")}{" "}
            <a href="https://www.jpf.go.jp/jft-basic/e/about/index.html" target="_blank" rel="noreferrer" className="underline">
              jpf.go.jp
            </a>
          </span>
        </p>
        <Row title={t("jftSim.choose")} note={chosen ? undefined : t("jftSim.mixNote", { n: room.per_section })}>
          <Choices
            label={t("jftSim.choose")}
            options={["mix", ...room.books.map((b) => b.id)]}
            value={book}
            onPick={setBook}
            text={(id) => room.books.find((b) => b.id === id)?.title ?? t("jftSim.mix")}
            testId="jft-book"
          />
        </Row>
        <Row title={t("jftSim.rules")}>
          <ul className="sim-rules">
            {RULES.map((x) => (
              <li key={x}>{t(`jftSim.rule_${x}` as I18nKey, { n: room.minutes })}</li>
            ))}
          </ul>
        </Row>
      </section>
      <aside className="mcl-card exr-card exr-summary" aria-labelledby="summary-title" data-testid="setup-summary">
        <CardTitle id="summary-title" icon={SquareCheckBig}>
          {t("examRoom.summary")}
        </CardTitle>
        <dl className="exr-facts">
          <div>
            <dt>{t("mock.colQuestions")}</dt>
            <dd data-testid="setup-got">{total}</dd>
          </div>
          <div>
            <dt>{t("mock.colTime")}</dt>
            <dd>{t("jftSim.minutes", { n: room.minutes })}</dd>
          </div>
          <div>
            <dt>{t("examRoom.explanations")}</dt>
            <dd>{t("examRoom.afterSubmit")}</dd>
          </div>
          {!chosen &&
            JFT_SECTIONS.map((x) => (
              <div key={x}>
                <dt>{t(`examBooks.section.${x}`)}</dt>
                <dd>{room.by_section[x] ? Math.min(room.by_section[x], room.per_section) : t("jftSim.missing")}</dd>
              </div>
            ))}
        </dl>
        <StartButton busy={busy} disabled={!total} note={t("jftSim.notOfficial")} onClick={go} />
      </aside>
    </div>
  );
}
