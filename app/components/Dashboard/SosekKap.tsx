"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { ChartOptions } from "chart.js";
import { DataDashboard } from "./DataDashboard";
import DataChart from "./DataChart";
import { supabase } from "@/lib/supabase/supabaseClient";
import SpinnerLoading from "../SpinnerLoading";
import ChartDataTable from "./ChartDataTable";

const RULE_COLUMNS = [
  "Aturan Alat Tangkap",
  "Aturan Lokasi",
  "Aturan Sepesies",
  "Aturan Waktu",
] as const;

const SUPPORT_COLUMNS = [
  "Dukungan",
  "Partisipasi",
  "Pengetahuan Kawasan Konservasi",
] as const;

type KapRow = {
  KKPD?: string | null;
  Tahun?: number | string | null;
} & Partial<
  Record<
    (typeof RULE_COLUMNS)[number] | (typeof SUPPORT_COLUMNS)[number],
    number | string | null
  >
>;

const colors = [
  "#075985",
  "#16a34a",
  "#ea580c",
  "#7c3aed",
  "#dc2626",
  "#0891b2",
  "#65a30d",
];

const normalizeYear = (value: number | string | null | undefined) =>
  String(value ?? "")
    .trim()
    .replace(/\.0$/, "");

const normalizeRegion = (value: string | null | undefined) =>
  String(value ?? "")
    .trim()
    .toLowerCase();

export default function SosekKap() {
  const searchParams = useSearchParams();
  const requestedKkpd = searchParams.get("kkpd");
  const [rows, setRows] = useState<KapRow[]>([]);
  const [kkpdOptions, setKkpdOptions] = useState<string[]>([]);
  const [selectedKkpd, setSelectedKkpd] = useState(requestedKkpd?.trim() || "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const fetchRows = async () => {
      setLoading(true);
      setError("");

      const { data, error: fetchError } = await supabase
        .from("sosek_kap")
        .select("*");

      if (!active) return;

      if (fetchError) {
        setError(fetchError.message);
        setRows([]);
      } else {
        const allRows = (data ?? []) as unknown as KapRow[];
        setRows(allRows);
        const regions = Array.from(
          new Set(
            allRows
              .map((row) => String(row.KKPD ?? "").trim())
              .filter((region) => region !== ""),
          ),
        ).sort((a, b) => a.localeCompare(b));
        setKkpdOptions(regions);
        setSelectedKkpd((current) => {
          if (regions.includes(current)) return current;
          return (
            regions.find(
              (region) =>
                region.localeCompare("Gurici", undefined, {
                  sensitivity: "base",
                }) === 0,
            ) ??
            regions[0] ??
            ""
          );
        });
      }

      setLoading(false);
    };

    void fetchRows();
    return () => {
      active = false;
    };
  }, []);

  const chartData = useMemo(() => {
    const sortedRows = [...rows]
      .filter(
        (row) => normalizeRegion(row.KKPD) === normalizeRegion(selectedKkpd),
      )
      .filter((row) => normalizeYear(row.Tahun) !== "")
      .sort(
        (a, b) =>
          Number(normalizeYear(a.Tahun)) - Number(normalizeYear(b.Tahun)),
      );

    return {
      labels: sortedRows.map((row) => normalizeYear(row.Tahun)),
      rows: sortedRows,
    };
  }, [rows, selectedKkpd]);

  const createChart = (title: string, columns: readonly string[]) => {
    const options: ChartOptions<"line"> = {
      plugins: {
        legend: {
          position: "bottom",
          labels: {
            boxWidth: 12,
            font: { size: 14 },
            padding: 16,
            usePointStyle: true,
          },
        },
        tooltip: {
          callbacks: {
            label: (context) =>
              `${context.dataset.label}: ${Number(context.parsed.y).toFixed(2)}`,
          },
        },
        datalabels: { display: false },
      },
      scales: {
        x: {
          title: {
            display: true,
            text: "Tahun",
            font: { size: 16, weight: "bold" },
          },
          ticks: { font: { size: 14 } },
        },
        y: {
          beginAtZero: true,
          ticks: {
            font: { size: 14 },
            callback: (value) => Number(value).toFixed(2),
          },
          title: {
            display: true,
            text: "Nilai",
            font: { size: 16, weight: "bold" },
          },
        },
      },
    };

    const data = {
      labels: chartData.labels,
      datasets: columns.map((column, index) => ({
        label: column,
        data: chartData.rows.map((row) =>
          Number(row[column as keyof KapRow] ?? 0),
        ),
        borderColor: colors[index % colors.length],
        backgroundColor: colors[index % colors.length],
        pointRadius: 3,
        pointHoverRadius: 5,
        tension: 0.25,
      })),
    };

    return { data, options, title };
  };

  const rulesChart = createChart("Aturan Kawasan Konservasi", RULE_COLUMNS);
  const supportChart = createChart(
    "Faktor Pendukung Penerapan Kawasan Konservasi",
    SUPPORT_COLUMNS,
  );

  return (
    <DataDashboard
      group="Sosial Ekonomi"
      page="KAP"
      region={selectedKkpd}
      regions={kkpdOptions}
      onRegion={setSelectedKkpd}
    >
      {loading ? (
        <div className="flex min-h-48 sm:min-h-80 items-center justify-center">
          <SpinnerLoading size="sm" color="black" />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          Gagal memuat data: {error}
        </div>
      ) : chartData.rows.length === 0 ? (
        <div className="rounded-lg border border-stone-200 bg-stone-50 p-4 text-sm text-stone-700">
          Data KAP tidak tersedia.
        </div>
      ) : (
        <>
          <DataChart
            title={rulesChart.title}
            type="line"
            height={420}
            data={rulesChart.data}
            options={rulesChart.options}
          />
          <ChartDataTable
            columns={["Tahun", ...RULE_COLUMNS]}
            rows={chartData.rows.map((row) => [
              normalizeYear(row.Tahun),
              ...RULE_COLUMNS.map((column) =>
                Number(row[column as keyof KapRow] ?? 0),
              ),
            ])}
          />
          <DataChart
            title={supportChart.title}
            type="line"
            height={420}
            className="mt-8"
            data={supportChart.data}
            options={supportChart.options}
          />
          <ChartDataTable
            columns={["Tahun", ...SUPPORT_COLUMNS]}
            rows={chartData.rows.map((row) => [
              normalizeYear(row.Tahun),
              ...SUPPORT_COLUMNS.map((column) =>
                Number(row[column as keyof KapRow] ?? 0),
              ),
            ])}
          />
        </>
      )}
    </DataDashboard>
  );
}
