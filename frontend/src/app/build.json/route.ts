// Nomor versi situs yang sedang disajikan. Tab yang masih memakai versi lama membandingkannya dengan versinya sendiri
// (UpdateNotice). Berakhiran .json supaya tidak melewati pemeriksaan login di proxy.ts.
export function GET() {
  return Response.json({ build: process.env.BUILD_STAMP }, { headers: { "Cache-Control": "no-store" } });
}
