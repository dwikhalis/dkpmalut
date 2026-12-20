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

type SourceProperties =
  | Properties
  | (Omit<Properties, "Luas"> & { LuasKws: number });
const cache = new Map<Ecosystem, Map<string, EcologyFeature[]>>();

function polygonsByKkpd(ecosystem: Ecosystem) {
  const cached = cache.get(ecosystem);
  if (cached) return cached;

  const path = join(
    process.cwd(),
    "public/assets/geojson",
    ecosystem.toLowerCase() + ".geojson",
  );
  const polygons: FeatureCollection<Polygon | MultiPolygon, SourceProperties> =
    JSON.parse(readFileSync(path, "utf8"));
  const groups = new Map<string, EcologyFeature[]>();
  for (const { geometry, properties } of polygons.features) {
    const { MPA, Sumber, Tahun } = properties;
    // The Mangrove map spells out the second island. Preserve its MPA for display.
    const key =
      MPA === "Pulau Makian & Pulau Moti" ? "Pulau Makian & Moti" : MPA;
    const group = groups.get(key) ?? [];
    group.push({
      type: "Feature",
      geometry,
      properties: {
        MPA,
        Luas: "LuasKws" in properties ? properties.LuasKws : properties.Luas,
        Sumber,
        Tahun: /^\d{4}$/.test(Tahun) ? Tahun : "—",
      },
    });
    groups.set(key, group);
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
    if (KKPD) labels.set(KKPD, region?.name || KKPD);
  }
  const regions = Array.from(labels, ([value, label]) => ({
    value,
    label,
  })).sort((a, b) => a.label.localeCompare(b.label, "id"));
  const kkpd = requested && labels.has(requested) ? requested : mapped[0];
  const stats = rows.find((row) => row.KKPD === kkpd) ?? null;
  const features = groups.get(kkpd) ?? [];

  return { ecosystem, kkpd, features, regions, stats };
}
