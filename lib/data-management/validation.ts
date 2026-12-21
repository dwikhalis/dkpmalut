import Papa from "papaparse";
import { type Dataset, type Row, fieldLabel, maxBatch, uuid } from "./registry";

export type References = Record<string, string>;
export type Change = {
  id?: string;
  revision?: number;
  values?: Row;
  previous?: Row;
};
export function parseCsv(d: Dataset, text: string) {
  const parsed = Papa.parse<Record<string, string>>(
    text.replace(/^\uFEFF/, ""),
    {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (s) => s.trim(),
    },
  );
  const headers = parsed.meta.fields ?? [];
  const allowed = ["id", "dkp_revision", ...d.fields.map((f) => f.key)];
  const extra = headers.filter((k) => !allowed.includes(k));
  const missing = d.fields.filter((f) => !headers.includes(f.key));
  if (parsed.errors.length)
    throw Error("CSV tidak valid. " + parsed.errors[0].message);
  if (extra.length || missing.length)
    throw Error(
      "Gunakan kolom sesuai templat. " +
        (extra.length
          ? "Tidak dikenal: " + extra.join(", ")
          : "Kurang: " + missing.map((f) => f.key).join(", ")),
    );
  if (!parsed.data.length || parsed.data.length > maxBatch)
    throw Error("Gunakan 1–" + maxBatch + " baris per berkas.");
  return parsed.data;
}
export function csvText(d: Dataset, rows: Row[]) {
  const fields = ["id", "dkp_revision", ...d.fields.map((f) => f.key)];
  return Papa.unparse(
    { fields, data: rows.map((row) => fields.map((k) => row[k] ?? "")) },
    { escapeFormulae: true },
  );
}
export function recordRef(row: Row) {
  const id = String(row.id ?? "").trim();
  const revision = Number(row.dkp_revision);
  if (!uuid.test(id) || !Number.isSafeInteger(revision) || revision < 1)
    throw Error("ID atau versi tidak valid. Ekspor ulang data.");
  return { id: id.toLowerCase(), revision };
}
export function validate(d: Dataset, row: Row, refs: References): Change {
  const values: Row = {};
  for (const f of d.fields) {
    const raw = row[f.key];
    if (raw != null && typeof raw !== "string" && typeof raw !== "number")
      throw Error(fieldLabel(f) + " tidak valid.");
    const v = String(raw ?? "").trim();
    if (!v) {
      if (f.required) throw Error(fieldLabel(f) + " wajib diisi.");
      values[f.key] = null;
      continue;
    }
    if (v.length > 2000 || v.includes("\0"))
      throw Error(fieldLabel(f) + " terlalu panjang atau tidak valid.");
    if (f.options && !f.options.includes(v))
      throw Error(fieldLabel(f) + " tidak dikenal.");
    if (f.kind === "year" && !/^[12]\d{3}$/.test(v)) {
      const period =
        d.table === "perikanan_spr" &&
        /^[12]\d{3}-[12]\d{3}$/.test(v) &&
        v.slice(0, 4) < v.slice(5);
      if (!period) throw Error(fieldLabel(f) + " tidak valid.");
    }
    if (f.kind === "url" && (!/^https?:\/\//i.test(v) || !URL.canParse(v)))
      throw Error("Gunakan URL http atau https.");
    if (f.kind === "number" || f.kind === "integer") {
      const n = Number(v);
      if (
        !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(v) ||
        !Number.isFinite(n) ||
        (f.kind === "integer" && !Number.isSafeInteger(n)) ||
        n < (f.min ?? -Infinity) ||
        n > (f.max ?? Infinity)
      )
        throw Error(
          fieldLabel(f) + " di luar rentang atau format angka tidak sesuai.",
        );
      values[f.key] = n;
    } else values[f.key] = v;
  }
  if ((values.lat == null) !== (values.lon == null))
    throw Error("Lengkapi kedua koordinat.");
  if (d.ecosystem) values.Ekosistem = d.ecosystem;
  for (const key of ["KKPD", "Subwpp"]) {
    const value = values[key];
    if (typeof value === "string") {
      if (!Object.hasOwn(refs, value)) throw Error(key + " tidak terdaftar.");
      values[key.toLowerCase() + "_id"] = refs[value];
    }
  }
  if (row.id) return { ...recordRef(row), values };
  if (row.dkp_revision)
    throw Error("Kosongkan ID dan versi untuk menambah data.");
  return { values };
}
