"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { ChartOptions } from "chart.js";
import { DataDashboard } from "./DataDashboard";
import DataChart from "./DataChart";
import { supabase } from "@/lib/supabase/supabaseClient";
import SpinnerLoading from "../SpinnerLoading";
import ChartDataTable from "./ChartDataTable";

const MONEY_COLUMNS = ["Pendapatan", "Pengeluaran", "Net income"] as const;
const colors = ["#075985", "#ea580c", "#16a34a"];

const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const formatRupiahAxis = (value: number) => {
  if (value >= 1_000_000_000) {
    return `Rp ${Number((value / 1_000_000_000).toFixed(1))} Miliar`;
  }
  if (value >= 1_000_000) {
    return `Rp ${Number((value / 1_000_000).toFixed(1))} Juta`;
  }
  if (value >= 1_000) {
    return `Rp ${Number((value / 1_000).toFixed(1))} Ribu`;
  }
  return rupiahFormatter.format(value);
};

type EkonomiRow = {
  KKPD?: string | null;
  Tahun?: number | string | null;
  Pendapatan?: number | string | null;
  Pengeluaran?: number | string | null;
  "Net income"?: number | string | null;
  "Kualitas hidup"?: number | string | null;
};

const normalizeYear = (value: number | string | null | undefined) =>
  String(value ?? "")
    .trim()
    .replace(/\.0$/, "");

const normalizeRegion = (value: string | null | undefined) =>
  String(value ?? "")
    .trim()
    .toLowerCase();

export default function SosekEkonomi() {
  const searchParams = useSearchParams();
  const requestedKkpd = searchParams.get("kkpd");
  const [rows, setRows] = useState<EkonomiRow[]>([]);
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
        .from("sosek_ekonomi")
        .select("*");

      if (!active) return;

      if (fetchError) {
        setError(fetchError.message);
        setRows([]);
      } else {
        const allRows = (data ?? []) as unknown as EkonomiRow[];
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

  const chartRows = useMemo(
    () =>
      [...rows]
        .filter(
          (row) => normalizeRegion(row.KKPD) === normalizeRegion(selectedKkpd),
        )
        .filter((row) => normalizeYear(row.Tahun) !== "")
        .sort(
          (a, b) =>
            Number(normalizeYear(a.Tahun)) - Number(normalizeYear(b.Tahun)),
        ),
    [rows, selectedKkpd],
  );

  const years = chartRows.map((row) => normalizeYear(row.Tahun));
  const qualityRows = chartRows.filter(
    (row) =>
      normalizeYear(row.Tahun) !== "2016" &&
      Number(row["Kualitas hidup"] ?? 0) !== 0,
  );
  const qualityYears = qualityRows.map((row) => normalizeYear(row.Tahun));

  const moneyOptions: ChartOptions<"line"> = {
    plugins: {
      legend: {
        position: "bottom",
        labels: { font: { size: 14 }, padding: 16, usePointStyle: true },
      },
      datalabels: { display: false },
      tooltip: {
        callbacks: {
          label: (context) =>
            `${context.dataset.label}: ${rupiahFormatter.format(Number(context.parsed.y))}`,
        },
      },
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
        title: {
          display: true,
          text: "Nilai",
          font: { size: 16, weight: "bold" },
        },
        ticks: {
          font: { size: 14 },
          callback: (value) => formatRupiahAxis(Number(value)),
        },
      },
    },
  };

  const moneyData = {
    labels: years,
    datasets: MONEY_COLUMNS.map((column, index) => ({
      label: column,
      data: chartRows.map((row) => Number(row[column] ?? 0)),
      borderColor: colors[index],
      backgroundColor: colors[index],
      pointRadius: 4,
      pointHoverRadius: 6,
      tension: 0.25,
    })),
  };

  const qualityOptions: ChartOptions<"bar"> = {
    plugins: {
      legend: { display: false },
      datalabels: {
        display: true,
        anchor: "end",
        align: "top",
        formatter: (value: unknown) => `${Number(value).toFixed(0)}%`,
      },
      tooltip: {
        callbacks: {
          label: (context) =>
            `${context.dataset.label}: ${Number(context.parsed.y).toFixed(0)}%`,
        },
      },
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
        max: 100,
        title: {
          display: true,
          text: "Persentase",
          font: { size: 16, weight: "bold" },
        },
        ticks: {
          font: { size: 14 },
          callback: (value) => `${value}%`,
        },
      },
    },
  };

  const qualityData = {
    labels: qualityYears,
    datasets: [
      {
        label: "Kualitas hidup",
        data: qualityRows.map(
          (row) => Number(row["Kualitas hidup"] ?? 0) * 100,
        ),
        backgroundColor: "#075985",
        borderColor: "#075985",
        borderRadius: 4,
      },
    ],
  };

  return (
    <DataDashboard
      group="Sosial Ekonomi"
      page="Ekonomi"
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
      ) : chartRows.length === 0 ? (
        <div className="rounded-lg border border-stone-200 bg-stone-50 p-4 text-sm text-stone-700">
          Data Ekonomi {selectedKkpd || "KKPD"} tidak tersedia.
        </div>
      ) : (
        <>
          <DataChart
            title={"Pendapatan, Pengeluaran, dan Net Income"}
            type="line"
            height={420}
            data={moneyData}
            options={moneyOptions}
          />
          <ChartDataTable
            columns={["Tahun", ...MONEY_COLUMNS]}
            rows={chartRows.map((row) => [
              normalizeYear(row.Tahun),
              ...MONEY_COLUMNS.map((column) =>
                rupiahFormatter.format(Number(row[column] ?? 0)),
              ),
            ])}
          />
          <DataChart
            title={"Kualitas Hidup (%)"}
            type="bar"
            height={420}
            className="mt-8"
            data={qualityData}
            options={qualityOptions}
          />
          <ChartDataTable
            columns={["Tahun", "Kualitas Hidup (%)"]}
            rows={qualityRows.map((row) => [
              normalizeYear(row.Tahun),
              `${(Number(row["Kualitas hidup"] ?? 0) * 100).toFixed(0)}%`,
            ])}
          />
        </>
      )}
    </DataDashboard>
  );
}
