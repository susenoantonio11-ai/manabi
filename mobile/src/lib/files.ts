/** Berkas suara yang disimpan di ponsel. */
import { Directory, File, Paths } from "expo-file-system";

const dir = () => {
  const d = new Directory(Paths.document, "suara");
  if (!d.exists) d.create({ intermediates: true });
  return d;
};
export function kept(name: string): string | null {
  const f = new File(dir(), name);
  return f.exists && (f.size ?? 0) > 0 ? f.uri : null;
}
export async function keep(name: string, res: Response): Promise<string> {
  const bytes = new Uint8Array(await res.arrayBuffer());
  const f = new File(dir(), name);
  if (f.exists) f.delete();
  f.create();
  f.write(bytes);
  return f.uri;
}
export const keptBytes = () => dir().size ?? 0;
export const dropFiles = () => {
  const d = dir();
  if (d.exists) d.delete();
};
