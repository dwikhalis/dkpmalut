import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import Papa from "papaparse";
import { supabaseAdmin } from "@/lib/supabase/supabaseAdmin";
import type { Ecosystem } from "@/app/datanew/routes";
import type { EcologyStats } from "./regions";

const sources = {
  Lamun: {
    table: "ekologi_lamun",
    ecosystem: "Lamun",
    columns: 'KKPD,Tahun,Luas,"Jumlah Jenis",Tutupan,Kondisi,region:kkpd(name)',
    csv: "lamun.csv",
  },
  Mangrove: {
    table: "ekologi_mangrove",
    ecosystem: "Mangrove",
    columns:
      'KKPD,Tahun,Luas,"Jumlah Jenis",Tutupan,Kerapatan,Kondisi,region:kkpd(name)',
    csv: "mangrove.csv",
  },
  "Terumbu Karang": {
    table: "ekologi_karang",
    ecosystem: "Terumbu karang",
    columns: "KKPD,Tahun,Luas,Link,region:kkpd(name)",
    csv: "karang.csv",
  },
};

export async function getRegionNames(ecosystem: Ecosystem) {
  const source = sources[ecosystem];
  const { data } = await supabaseAdmin
    .from(source.table)
    .select("KKPD,region:kkpd(name)")
    .eq("Ekosistem", source.ecosystem)
    .abortSignal(AbortSignal.timeout(6000))
    .returns<Pick<EcologyStats, "KKPD" | "region">[]>();
  return data ?? [];
}

export async function getSurveys(ecosystem: Ecosystem) {
  const source = sources[ecosystem];
  const { data, error } = await supabaseAdmin
    .from(source.table)
    .select(source.columns)
    .eq("Ekosistem", source.ecosystem)
    .order("Tahun", { ascending: false, nullsFirst: false })
    .abortSignal(AbortSignal.timeout(6000))
    .returns<EcologyStats[]>();
  if (!error) return { rows: data, offline: false };

  // Use the supplied survey snapshot only during an outage, never to
  // replace a missing region or missing individual indicators.
  const { data: rows } = Papa.parse<EcologyStats>(
    readFileSync(join(process.cwd(), "lib/ekologi", source.csv), "utf8"),
    {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: {
        Luas: true,
        "Jumlah Jenis": true,
        Tutupan: true,
        Kerapatan: true,
      },
    },
  );
  return { rows, offline: true };
}
