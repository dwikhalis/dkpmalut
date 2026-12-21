import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Ecosystem } from "@/app/datanew/routes";
import type {
  Feature,
  FeatureCollection,
  MultiPolygon,
  Polygon,
} from "geojson";

type Properties = { MPA: string; Luas: number; Sumber: string; Tahun: string };
export type EcologyFeature = Feature<Polygon | MultiPolygon, Properties>;
export type EcologyStats = {
  region?: { name: string } | null;
  Tahun: string | null;
  KKPD: string;
  Luas: number | null;
  "Jumlah Jenis"?: number | null;
  Tutupan?: number | null;
  Kerapatan?: number | null;
  Kondisi?: string | null;
  Link?: string | null;
};

const pataniSayafi = "Patani-Bicoli & Pulau Sayafi";
type SourceProperties =
  | (Omit<Properties, "Sumber"> & { Sumber: string | null })
  | (Omit<Properties, "Luas"> & { LuasKws: number })
  | { LSMGR: number; SMBRDT: string; THNBUAT: string };
const cache = new Map<Ecosystem, Map<string, EcologyFeature[]>>();

// Match legacy survey rows, map labels and saved links to the same MPA.
function mpaName(kkpd: string) {
  if (kkpd === "Patani-Bicoli dan Pulau Sayafi") return pataniSayafi;
  return kkpd === "Pulau Makian & Moti" ? "Pulau Makian & Pulau Moti" : kkpd;
}

function mapProperties(source: SourceProperties): Properties {
  // The Patani-Sayafi mangrove export has no MPA field.
  if ("LSMGR" in source) {
    return {
      MPA: pataniSayafi,
      Luas: source.LSMGR,
      Sumber: source.SMBRDT,
      Tahun: source.THNBUAT,
    };
  }
  return {
    MPA: mpaName(source.MPA),
    Luas: "LuasKws" in source ? source.LuasKws : source.Luas,
    Sumber: source.Sumber ?? "—",
    Tahun: /^\d{4}$/.test(source.Tahun) ? source.Tahun : "—",
  };
}

function polygonsByKkpd(ecosystem: Ecosystem) {
  const cached = cache.get(ecosystem);
  if (cached) return cached;

  const groups = new Map<string, EcologyFeature[]>();
  for (const suffix of [".geojson", "_patsay.geojson"]) {
    const path = join(
      process.cwd(),
      "public/assets/geojson",
      ecosystem.toLowerCase() + suffix,
    );
    const polygons: FeatureCollection<
      Polygon | MultiPolygon,
      SourceProperties
    > = JSON.parse(readFileSync(path, "utf8"));
    for (const feature of polygons.features) {
      const properties = mapProperties(feature.properties);
      const group = groups.get(properties.MPA) ?? [];
      group.push({ type: "Feature", geometry: feature.geometry, properties });
      groups.set(properties.MPA, group);
    }
  }
  cache.set(ecosystem, groups);
  return groups;
}

export function getEcologyRegion(
  ecosystem: Ecosystem,
  requested?: string,
  rows: EcologyStats[] = [],
) {
  const groups = polygonsByKkpd(ecosystem);
  const mapped = [...groups.keys()].sort((a, b) => a.localeCompare(b, "id"));
  const labels = new Map(mapped.map((name) => [name, name]));
  for (const { KKPD, region } of rows) {
    if (!KKPD) continue;
    const name = mpaName(KKPD);
    labels.set(name, region?.name || name);
  }
  const regions = Array.from(labels, ([value, label]) => ({
    value,
    label,
  })).sort((a, b) => a.label.localeCompare(b.label, "id"));
  const name = requested && mpaName(requested);
  const kkpd = name && labels.has(name) ? name : mapped[0];
  // The offline CSV is not ordered. Keep one survey per year, newest first.
  const byYear = new Map<string, EcologyStats>();
  for (const row of rows) {
    if (mpaName(row.KKPD) !== kkpd) continue;
    const year = row.Tahun?.trim() ?? "";
    if (!byYear.has(year)) byYear.set(year, { ...row, Tahun: year || null });
  }
  const surveys = [...byYear.values()].sort((a, b) =>
    (b.Tahun ?? "").localeCompare(a.Tahun ?? "", "id", { numeric: true }),
  );
  const features = groups.get(kkpd) ?? [];

  return { ecosystem, kkpd, features, regions, surveys };
}
