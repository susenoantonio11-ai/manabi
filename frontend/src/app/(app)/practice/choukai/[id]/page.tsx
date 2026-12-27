import { redirect } from "next/navigation";

/** Rute lama detail materi: learner dibawa ke workspace Listening Studio dengan materi terpilih. Review admin
 * pindah ke Content Studio (/resources/content-studio/choukai/[id]). */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/practice/choukai/learning/class?material=${encodeURIComponent(id)}`);
}
