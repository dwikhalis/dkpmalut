import { getRegionNames } from "@/lib/ekologi/survey";
import { ekologi, type Ecosystem } from "@/app/datanew/routes";

export async function GET() {
  const surveys = await Promise.all(
    (Object.keys(ekologi) as Ecosystem[]).map(getRegionNames),
  );
  const labels = new Map<string, string>();
  for (const { KKPD, region } of surveys.flat()) {
    if (KKPD) labels.set(KKPD, region?.name || labels.get(KKPD) || KKPD);
  }
  if (!labels.size) return Response.json([], { status: 503 });
  const options = Array.from(labels, ([value, label]) => ({
    value,
    label,
  })).sort((a, b) => a.label.localeCompare(b.label, "id"));
  return Response.json(options, {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
