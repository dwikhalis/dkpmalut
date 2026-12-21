import {
  apdesk,
  budidaya,
  ekologi,
  kakap,
  rantaiDingin,
  sosek,
} from "@/app/datanew/routes";
import { facilities } from "@/lib/fisheries-dashboard/rantaiDingin";

export type Field = {
  key: string;
  label?: string;
  required?: boolean;
  kind?: "number" | "year" | "url" | "integer";
  min?: number;
  max?: number;
  options?: string[];
  group?: string;
};
export type Dataset = {
  slug: string;
  table: string;
  title: string;
  category: string;
  visualization?: string;
  fields: Field[];
  showAllColumns?: boolean;
  identity: string[];
  filters: string[];
  ecosystem?: string;
};
export type Row = Record<string, string | number | null>;
export const base = "/profile/kelola-data";
export const frequency = kakap["Length Frequency"];
export const parameters = "perikanan-kakap-length-parameters";
export const counties = [
  "HALMAHERA BARAT",
  "HALMAHERA SELATAN",
  "HALMAHERA TENGAH",
  "HALMAHERA TIMUR",
  "HALMAHERA UTARA",
  "KEPULAUAN SULA",
  "KOTA TERNATE",
  "KOTA TIDORE KEPULAUAN",
  "PULAU MOROTAI",
  "PULAU TALIABU",
];
const required = (key: string): Field => ({ key, required: true });
const year: Field = { ...required("Tahun"), kind: "year" };
const metric = (key: string, options: Partial<Field> = {}): Field => ({
  key,
  kind: "number",
  min: 0,
  ...options,
});
const ratio = (key: string) =>
  metric(key, {
    max: 1,
    label: (key === "Aturan Sepesies" ? "Aturan Spesies" : key) + " (0–1)",
  });
const fish = [
  required("Subwpp"),
  required("Species"),
  { key: "Komoditas" },
  { key: "Lokasi" },
];
const fishId = ["Subwpp", "Species", "Tahun", "Lokasi", "Komoditas"];
const fishFilters = ["Subwpp", "Tahun", "Species"];
const category = "Perikanan";
const social = (title: keyof typeof sosek, fields: Field[]): Dataset => ({
  slug: sosek[title],
  title,
  category: "Sosial Ekonomi",
  table: "sosek_" + title.toLowerCase(),
  fields: [required("KKPD"), year, ...fields],
  identity: ["KKPD", "Tahun"],
  filters: ["KKPD", "Tahun"],
});
const ecology = (
  title: keyof typeof ekologi,
  table: string,
  fields: Field[],
): Dataset => ({
  slug: ekologi[title],
  title,
  category: "Ekologi",
  table,
  ecosystem: title === "Terumbu Karang" ? "Terumbu karang" : title,
  fields: [
    required("KKPD"),
    year,
    metric("Luas", { label: "Luas (ha)" }),
    ...fields,
  ],
  identity: ["KKPD", "Tahun"],
  filters: ["KKPD", "Tahun"],
});
const cover = [
  metric("Jumlah Jenis", { kind: "integer" }),
  ratio("Tutupan"),
  { key: "Kondisi" },
];
export const datasets: Dataset[] = [
  {
    slug: rantaiDingin,
    title: "Rantai Dingin",
    category,
    table: "perikanan_rantai_dingin",
    filters: ["Tipe", "Kabupaten/Kota", "Tahun Survey", "Fasilitas"],
    identity: ["Nama", "Tipe", "Kabupaten/Kota", "Tahun Survey", "Alamat"],
    fields: [
      required("Nama"),
      { ...required("Tipe"), options: ["Korporasi", "UPTD"] },
      required("Kabupaten/Kota"),
      { ...year, key: "Tahun Survey" },
      { key: "Kecamatan" },
      { key: "Kelurahan/Desa" },
      { key: "Alamat" },
      { key: "desc", label: "Keterangan" },
      metric("lat", {
        label: "Lintang",
        min: -90,
        max: 90,
        group: "Koordinat",
      }),
      metric("lon", {
        label: "Bujur",
        min: -180,
        max: 180,
        group: "Koordinat",
      }),
      ...facilities.flatMap(({ key, description: group }) => [
        metric(key, { label: "Kapasitas", group }),
        metric(key + "_jum_unit", {
          label: "Jumlah unit",
          kind: "integer",
          group,
        }),
        { key: key + "_kondisi", label: "Kondisi", group },
        { key: key + "_tahun", label: "Tahun", kind: "year" as const, group },
      ]),
    ],
  },
  {
    slug: "perikanan-budidaya",
    title: "Budidaya",
    category,
    table: "perikanan_budidaya",
    visualization: budidaya.Pembudidaya,
    filters: ["Kabupaten", "Tahun"],
    identity: ["Kabupaten", "Tahun"],
    fields: [
      required("Kabupaten"),
      year,
      metric("Jumlah RTP", { kind: "integer" }),
      metric("Pembudidaya", { kind: "integer" }),
      metric("Luas Lahan"),
      metric("Total Produksi"),
    ],
  },
  {
    slug: "perikanan-apdesk",
    title: "Tangkap Apdesk",
    category,
    table: "perikanan_apdesk",
    visualization: apdesk.Pelabuhan,
    filters: ["Landing", "Tahun", "Ikan"],
    identity: ["Landing", "Ikan", "Tahun"],
    fields: [
      required("Ikan"),
      { ...required("Landing"), options: Object.keys(apdesk) },
      year,
      ...counties.map((key) => metric(key)),
    ],
  },
  {
    slug: kakap.Catch,
    title: "Kakap Kerapu · Catch",
    category,
    table: "perikanan_catch",
    filters: [...fishFilters, "Alat Tangkap"],
    identity: [...fishId, "Family", "Alat Tangkap"],
    fields: [
      year,
      ...fish,
      required("Family"),
      required("Alat Tangkap"),
      metric("Total Tangkapan", { required: true }),
    ],
  },
  {
    slug: kakap.CPUE,
    title: "Kakap Kerapu · CPUE",
    category,
    table: "perikanan_cpue",
    filters: fishFilters,
    identity: [...fishId, "Family"],
    fields: [
      year,
      ...fish,
      required("Family"),
      metric("CPUE", { required: true }),
    ],
  },
  {
    slug: kakap.SPR,
    title: "Kakap Kerapu · SPR",
    category,
    table: "perikanan_spr",
    filters: fishFilters,
    identity: fishId,
    fields: [
      { ...year, label: "Tahun atau periode (YYYY-YYYY)" },
      ...fish,
      ratio("SPR"),
    ],
  },
  // Identical lengths are independent observations. Only an explicit ID identifies a duplicate.
  {
    slug: frequency,
    title: "Kakap Kerapu · Length Frequency",
    category,
    table: "perikanan_length_frequency",
    filters: fishFilters,
    identity: [],
    fields: [year, ...fish, metric("Panjang", { required: true })],
  },
  {
    slug: parameters,
    title: "Kakap Kerapu · Parameter panjang",
    category,
    table: "perikanan_length_parameters",
    showAllColumns: true,
    visualization: frequency,
    filters: ["Subwpp", "Species"],
    identity: fishId.filter((k) => k !== "Tahun"),
    fields: [...fish, metric("Lm"), metric("Lopt"), metric("Linf")],
  },
  social(
    "Pekerjaan",
    [
      "Budidaya",
      "Informal",
      "Karyawan",
      "Lainnya",
      "Nelayan",
      "Pariwisata",
      "Perkebunan",
      "Pertanian",
      "UKM",
    ].map(ratio),
  ),
  social(
    "KAP",
    [
      "Aturan Alat Tangkap",
      "Aturan Lokasi",
      "Aturan Sepesies",
      "Aturan Waktu",
      "Dukungan",
      "Partisipasi",
      "Pengetahuan Kawasan Konservasi",
    ].map(ratio),
  ),
  social("Ekonomi", [
    metric("Pendapatan"),
    metric("Pengeluaran"),
    { key: "Net income", kind: "number" },
    ratio("Kualitas hidup"),
  ]),
  ecology("Lamun", "ekologi_lamun", cover),
  ecology("Mangrove", "ekologi_mangrove", [...cover, metric("Kerapatan")]),
  ecology("Terumbu Karang", "ekologi_karang", [{ key: "Link", kind: "url" }]),
];
export const datasetFor = (slug: string) =>
  datasets.find((d) => d.slug === slug);
export const fieldLabel = (f: Field) => f.label || f.key;
// A review item can contain a full import plus the previous versions.
export const rowsPerPage = (view: string) => (view === "requests" ? 1 : 25);
export const maxBatch = 500;
export const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
export const socialNames: Record<string, string> = {
  "Pulau Mare": "Mare",
  "Kepulauan Guraici": "Guraici",
  "Pulau Makian & Pulau Moti": "Makian Moti",
  "Pulau Rao - Tanjung Dehegila": "Morotai",
  "Kepulauan Widi": "Widi",
};
export function regionValue(d: Dataset, name: string) {
  if (d.category === "Sosial Ekonomi") return socialNames[name] ?? name;
  if (name === "Pulau Makian & Pulau Moti") return "Pulau Makian & Moti";
  if (name === "Patani-Bicoli & Pulau Sayafi")
    return "Patani-Bicoli dan Pulau Sayafi";
  return name;
}
