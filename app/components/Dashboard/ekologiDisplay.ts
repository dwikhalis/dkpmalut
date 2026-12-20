import type { EcologyFeature } from "@/lib/ekologi/regions";

export const selectionColor = "#38d5ff";
export const areaFillOpacity = 0.55;
export const areaStyles = {
  Lamun: { label: "Padang lamun", stroke: "#65a30d", fill: "#a3e635" },
  Mangrove: { label: "Hutan mangrove", stroke: "#14532d", fill: "#166534" },
  "Terumbu Karang": {
    label: "Terumbu karang",
    stroke: "#db2777",
    fill: "#f472b6",
  },
};
export const fieldNames = ["MPA", "Luas (ha)", "Sumber", "Tahun"] as const;
export type Selection = { index: number; point?: [number, number] } | null;

const area = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});
export function featureValues({ properties }: EcologyFeature) {
  const { MPA, Luas, Sumber, Tahun } = properties;
  return [
    MPA,
    Luas > 0 && Luas < 0.0001 ? "< 0,0001" : area.format(Luas),
    Sumber || "—",
    Tahun,
  ];
}
