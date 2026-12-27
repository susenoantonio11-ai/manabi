const urls = new Map<string, [url: string, size: number]>();
export const kept = (name: string): string | null => urls.get(name)?.[0] ?? null;
export async function keep(name: string, res: Response): Promise<string> {
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  urls.set(name, [url, blob.size]);
  return url;
}
export const keptBytes = () => [...urls.values()].reduce((n, x) => n + x[1], 0);
export const dropFiles = () => urls.clear();
