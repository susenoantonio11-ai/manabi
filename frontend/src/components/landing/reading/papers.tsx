import type { ReactNode } from "react";
import type { PaperKind } from "./rc-data";

/** Gambar kecil di kertas, digambar sendiri. */
type Shape = [fill: string, d: string];
const Draw = ({ of }: { of: Shape[] }) => (
  <svg viewBox="0 0 60 60" aria-hidden>
    {of.map(([fill, d]) => (
      <path key={d} d={d} fill={fill} stroke="#111" strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />
    ))}
  </svg>
);
const BAG: Shape[] = [["#f3d27a", "M16 22Q8 38 12 52h36q4-14-4-30z"], ["#ffe7a3", "M16 22l-4-9 10 4 8-6 8 6 10-4-4 9z"]];
const CANS: Shape[] = [["#9fd3b4", "M14 54V28l4-7V9h8v12l4 7v26z"], ["#c9d6ea", "M36 54V26h16v28z"], ["none", "M36 33h16M36 47h16M40 26l3-4h3l3 4"]];
const PET: Shape[] = [["#cfe5f7", "M20 54V27q0-7 6-10v-4h8v4q6 3 6 10v27z"], ["#c71925", "M20 32h20v11H20z"], ["#fff", "M25 7h10v6H25z"]];
const BOX: Shape[] = [["#e9bf82", "M8 20l22-9 22 9v25l-22 9-22-9z"], ["none", "M8 20l22 9 22-9M30 29v25"], ["#fff3d6", "M19 15.500l22 9v8l-6-2v-4l-22-9z"]];
const PILL: Shape[] = [["#fff", "M18 20h12v20H18a10 10 0 0 1 0-20z"], ["#c71925", "M30 20h12a10 10 0 0 1 0 20H30z"]];

/** Lima kertas yang bentuknya seperti aslinya. line(i) = baris ke-i yang bisa ditekan. */
export function Paper({ kind, title, line, count }: { kind: PaperKind; title: string; line: (i: number) => ReactNode; count: number }) {
  const all = Array.from({ length: count }, (_, i) => line(i));
  const head = <h2 lang="ja">{title}</h2>;
  if (kind === "gomi")
    return (
      <div className="rc-doc is-gomi">
        {head}
        <div>
          {[BAG, CANS, PET].map((pic, i) => (
            <div key={i} className="rc-day">
              <Draw of={pic} />
              {all[i]}
            </div>
          ))}
          <div className="rc-foot">{all[3]}</div>
        </div>
      </div>
    );
  if (kind === "slip")
    return (
      <div className="rc-doc is-slip">
        {head}
        <div>
          <Draw of={BOX} />
          <div>{all.slice(0, 2)}</div>
        </div>
        <div className="rc-two">{all.slice(2, 4)}</div>
        <div>{all[4]}</div>
      </div>
    );
  if (kind === "drug")
    return (
      <div className="rc-doc is-drug">
        {head}
        <Draw of={PILL} />
        <table lang="ja" aria-hidden>
          <tbody>
            <tr>
              <th>朝</th>
              <th>昼</th>
              <th>夕</th>
            </tr>
            <tr>
              <td>1</td>
              <td>1</td>
              <td>1</td>
            </tr>
          </tbody>
        </table>
        <div>{all}</div>
      </div>
    );
  if (kind === "mail")
    return (
      <div className="rc-doc is-mail">
        <p aria-hidden>
          <i />
          <i />
          <i />
        </p>
        {head}
        <small lang="ja">総務部より</small>
        <div>{all}</div>
      </div>
    );
  return (
    <div className="rc-doc is-news" lang="ja">
      <div className="rc-mast" aria-hidden>
        <b>ニュース</b>
        <span>2025年4月13日</span>
      </div>
      <h2>
        大阪・関西万博
        <br />
        開会式開く
      </h2>
      <div>{all}</div>
    </div>
  );
}
