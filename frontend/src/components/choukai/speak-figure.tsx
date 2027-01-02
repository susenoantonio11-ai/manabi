/** Tokoh bergambar dan tulisan berfurigana kelas bicara, dipakai di kelas 話す (docs/249) dan di halaman programnya (docs/252). */
import { CAST, CAST_BOX } from "./speak-cast";
import { WHO_JA, type Glyph, type Who } from "./speak-data";
import "./speak-figure.css";

export function Ruby({ glyphs: list }: { glyphs: Glyph[] }) {
  return (
    <>
      {list.map((g, i) =>
        g.ruby ? (
          <ruby key={i}>
            {g.text}
            <rt>{g.ruby}</rt>
          </ruby>
        ) : g.mark ? (
          <mark key={i}>{g.text}</mark>
        ) : (
          <span key={i}>{g.text}</span>
        ),
      )}
    </>
  );
}

/** Satu tokoh bergambar. Hanya mulut yang sedang berbicara yang bergerak, badan dan kepalanya diam. */
export function Figure({ who, talking, left }: { who: Who; talking?: boolean; left?: boolean }) {
  return <svg className={`sp-fig${talking ? " is-talking" : ""}${left ? " is-left" : ""}`} viewBox={CAST_BOX} role="img" aria-label={WHO_JA[who]} dangerouslySetInnerHTML={{ __html: CAST[who] }} />;
}
