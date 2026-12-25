/** Render jawaban dengan aman: hanya **tebal** dan `kode`, semua lewat elemen React (tanpa HTML mentah). */
export function SafeText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("**") && p.endsWith("**") && p.length > 4 ? (
          <strong key={i}>{p.slice(2, -2)}</strong>
        ) : p.startsWith("`") && p.endsWith("`") && p.length > 2 ? (
          <code key={i}>{p.slice(1, -1)}</code>
        ) : (
          p
        ),
      )}
    </>
  );
}

/** Jawaban tanpa tanda ** dan `, untuk papan tulis, catatan, dan suara. */
export const plainText = (text: string) => text.replace(/\*\*([^*\n]+)\*\*|`([^`\n]+)`/g, "$1$2");
