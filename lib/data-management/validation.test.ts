import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { datasets, datasetFor, regionValue, frequency, type Row } from "./registry";
import { csvText, parseCsv, validate } from "./validation";

const id = "00000000-0000-4000-8000-000000000001";
const cold = datasetFor("perikanan-rantai-dingin")!;
const site = {
  Nama: "PT, Contoh",
  Tipe: "UPTD",
  "Tahun Survey": "2025",
  "Kabupaten/Kota": "TERNATE",
  lat: -1.2,
  lon: 127.43,
  cs: 0,
  id,
  dkp_revision: 1,
};
describe("Explorer sources", () => {
  it("registers all editable tables and consistent identity columns", () => {
    const sql = readFileSync(
      "migrations/20261221000000_explorer_management.sql",
      "utf8",
    );
    expect(new Set(datasets.map((d) => d.table)).size).toBe(14);
    for (const d of datasets) {
      expect(sql).toContain("'" + d.table + "'");
      const keys = d.fields.map((f) => f.key);
      expect(new Set(keys).size).toBe(keys.length);
      expect(keys).toEqual(expect.arrayContaining(d.identity));
      expect(csvText(d, [])).toContain("id,dkp_revision,");
    }
    expect(datasetFor(frequency)?.identity).toEqual([]);
  });
  it("round trips exported CSV including decimal coordinates and nulls", () => {
    const [r] = parseCsv(cold, csvText(cold, [site]));
    expect(validate(cold, r, {})).toMatchObject({
      id,
      revision: 1,
      values: { Nama: site.Nama, lat: -1.2, cs: 0, cpf: null },
    });
    expect(() => parseCsv(cold, "Nama,unknown\nA,B")).toThrow(/templat/);
    expect(csvText(cold, [{ ...site, Nama: "=2+2" }])).toContain("'=2+2");
  });
  it("enforces paired coordinates and typed inputs", () => {
    const invalid: Row[] = [
      { lon: null },
      { lat: 91 },
      { Tipe: "bad" },
      { cs_jum_unit: "1.2" },
      { dkp_revision: null },
      { cs: "Infinity" },
    ];
    for (const bad of invalid) {
      expect(() => validate(cold, { ...site, ...bad }, {})).toThrow();
    }
  });
  it("resolves regional aliases and derives ecosystem and FK on the server", () => {
    const d = datasetFor("ekologi-mangrove")!;
    const KKPD = regionValue(d, "Pulau Makian & Pulau Moti");
    const row = {
      KKPD,
      Tahun: 2025,
      Tutupan: 0.5,
      Ekosistem: "bad",
      kkpd_id: "bad",
      other: "bad",
    };
    const result = validate(d, row, { [KKPD]: id });
    expect(result.values).toMatchObject({
      Ekosistem: "Mangrove",
      KKPD: "Pulau Makian & Moti",
      kkpd_id: id,
    });
    expect(result.values).not.toHaveProperty("other");
    expect(() => validate(d, row, {})).toThrow(/KKPD/);
    expect(() => validate(d, { ...row, Tutupan: 50 }, { [KKPD]: id })).toThrow(
      /Tutupan/,
    );
    expect(regionValue(datasetFor("sosek-kap")!, "Pulau Mare")).toBe("Mare");
  });
  it("accepts multi-year SPR surveys with missing measurements", () => {
    expect(
      validate(
        datasetFor("perikanan-kakap-spr")!,
        { Species: "A", Tahun: "2021-2022", Subwpp: "B" },
        { B: id },
      ).values,
    ).toMatchObject({ SPR: null, subwpp_id: id });
  });
});
