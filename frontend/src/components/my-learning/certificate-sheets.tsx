"use client";

/**
 * Sertifikat kelulusan, satu lembar 修了証書 untuk semua program (docs/136). Isinya disalin server saat terbit. Yang tidak dimiliki MANABI (alamat, nama perwakilan, kewarganegaraan) tidak ditulis.
 */
import { fill } from "@/components/course/jlpt-text";
import { INTL_LOCALE, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { formatDay, type Certificate } from "@/lib/my-learning";
import { PROGRAM_TEXT, type ProgramSlug } from "@/lib/programs";
import { kanjiDigits, kanjiNumber, Qr, Seal, Sheet } from "./paper";
import "./paper.css";

const programLabel = (locale: AuthLocale, p: { program: string; level: string | null }) => `${PROGRAM_TEXT[locale][p.program as ProgramSlug]?.name ?? p.program}${p.level ? ` ${p.level}` : ""}`;

/** Nama program di dokumen berbahasa Jepang. */
const COURSE_JA: Record<string, string> = { jlpt: "JLPT試験対策課程", jft: "JFT試験対策課程", daily: "日常日本語課程", business: "ビジネス日本語課程", kanji: "漢字課程" };

const TEXT = {
  id: {
    name: "Sertifikat Kelulusan",
    first: "Dengan ini diterangkan bahwa {name} telah mempelajari seluruh materi {program} dan lulus ujian akhir. {date}.",
    number: "Nomor {n}.",
    by: "Diterbitkan MANABI, bukan sertifikat resmi JLPT atau JFT.",
    blank: "Belum terbit. Keterangannya terisi setelah program ini diselesaikan.",
    scan: "Pindai untuk memeriksa keasliannya",
  },
  en: {
    name: "Certificate of Completion",
    first: "This certifies that {name} has studied all the material of {program} and passed the final exam. {date}.",
    number: "Number {n}.",
    by: "Issued by MANABI, not an official JLPT or JFT certificate.",
    blank: "Not issued yet. The details are filled in once this program is completed.",
    scan: "Scan to check that this is genuine",
  },
} as const;

type Lang = keyof typeof TEXT;
/** Tanpa `certificate` = belum lulus: kertasnya sama, keterangannya kosong, dan baru terisi saat program diselesaikan (user 2026-12-26 10.10 WIB). */
type Props = { certificate?: Certificate | null; locale: AuthLocale };

/** Tempat yang masih kosong di tulisan tegak, panjangnya dalam huruf. */
const Gap = ({ n }: { n: number }) => <i className="mlp-gap" style={{ height: `${n}em` }} />;

/** Bahasa kedua di dokumen. Untuk tampilan bahasa Jepang dipakai Inggris, supaya selalu ada dua bahasa. */
const second = (locale: AuthLocale): Lang => (locale === "id" ? "id" : "en");

export function CertificateFront({ certificate: c, locale }: Props) {
  const lang = second(locale);
  const T = TEXT[lang];
  const x = c?.content;
  const program = x && programLabel(lang, x);
  const courseJa = x ? (COURSE_JA[x.program] ?? x.program) : "";
  const [y, m, d] = c ? c.issued_on.split("-").map(Number) : [];
  const latin = courseJa.match(/^[A-Z]+/)?.[0] ?? "";
  const size = x ? Math.min(44, Math.floor(500 / (x.name_kana.length * 1.12))) : 44;
  return (
    <Sheet shape="landscape" label={`${T.name}, ${program ?? T.blank}`} lang="ja">
      <div className="mlp-cert">
        <div className="mlp-up">
          <p className="is-no">第{c ? kanjiDigits(c.number.replace(/\D/g, "")) : <Gap n={7} />}号</p>
          <h1>修了証書</h1>
          <p className="is-who">
            <b style={{ fontSize: size }}>{x ? x.name_kana : <Gap n={9} />}</b>
            {c?.birth_date && (
              <span>
                {kanjiDigits(c.birth_date.slice(0, 4))}年{kanjiNumber(Number(c.birth_date.slice(5, 7)))}月{kanjiNumber(Number(c.birth_date.slice(8)))}日生
              </span>
            )}
          </p>
          <p className="is-body">
            右の者は<span className="is-upright">MANABI</span>所定の
            <br />
            {latin && <span className="is-upright">{latin}</span>}
            {x ? courseJa.slice(latin.length) : <Gap n={7} />}
            {x?.level && (
              <>
                （<span className="is-pair">{x.level}</span>）
              </>
            )}
            の
            <br />
            教材をすべて学習し修了試験に
            <br />
            合格したので　ここに修了を証する
          </p>
          <p className="is-date">
            令和{c ? (y === 2019 ? "元" : kanjiNumber(y - 2018)) : <Gap n={2} />}年{c ? kanjiNumber(m) : <Gap n={2} />}月{c ? kanjiNumber(d) : <Gap n={2} />}日
          </p>
          <p className="is-by">
            <span className="is-upright">MANABI</span>
            {c && <Seal size={96} />}
          </p>
        </div>
        <div className="mlp-line" lang={lang}>
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG statis */}
          <img src="/brand/manabi-primary-logo.svg" alt="MANABI" />
          <p>
            <b>{T.name}</b>
            {c && x && program ? fill(T.first, { name: x.name, program, date: formatDay(c.issued_on, INTL_LOCALE[lang], { day: "numeric", month: "long", year: "numeric" }) }) : T.blank}
          </p>
          <p>
            {c && fill(T.number, { n: c.number })} {T.by}
          </p>
          {c && <Qr code={c.qr} label={T.scan} />}
        </div>
      </div>
    </Sheet>
  );
}
