"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { ChartOptions } from "chart.js";
import { DataDashboard, DataField } from "./DataDashboard";
import DataChart from "./DataChart";
import { supabase } from "@/lib/supabase/supabaseClient";
import SpinnerLoading from "../SpinnerLoading";
import ChartDataTable from "./ChartDataTable";

const ALL = "Semua";
const colors = [
  "#075985",
  "#16a34a",
  "#ea580c",
  "#7c3aed",
  "#dc2626",
  "#0891b2",
  "#65a30d",
  "#ca8a04",
  "#db2777",
  "#4f46e5",
];

type CpueRow = {
  Tahun?: number | string | null;
  Subwpp?: string | null;
  Family?: string | null;
  Species?: string | null;
  CPUE?: number | string | null;
};

const clean = (value: unknown) => String(value ?? "").trim();

export default function PerikananCpue() {
  const searchParams = useSearchParams();
  const requestedSubwpp = searchParams.get("subwpp");
  const [rows, setRows] = useState<CpueRow[]>([]);
  const [subwppOptions, setSubwppOptions] = useState<string[]>([]);
  const [selectedSubwpp, setSelectedSubwpp] = useState(
    requestedSubwpp?.trim() ?? "",
  );
  const [selectedSpecies, setSelectedSpecies] = useState(ALL);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const fetchRows = async () => {
      setLoading(true);
      setError("");
      const allRows: CpueRow[] = [];

      try {
        const pageSize = 1000;
        for (let from = 0; ; from += pageSize) {
          const { data, error: fetchError } = await supabase
            .from("perikanan_cpue")
            .select("*")
            .range(from, from + pageSize - 1);
          if (fetchError) throw fetchError;
          const page = (data ?? []) as unknown as CpueRow[];
          allRows.push(...page);
          if (page.length < pageSize) break;
        }
      } catch (fetchError) {
        if (!active) return;
        setError(
          fetchError instanceof Error
            ? fetchError.message
            : "Gagal memuat data",
        );
        setRows([]);
        setLoading(false);
        return;
      }

      if (!active) return;
      setRows(allRows);
      const subwpps = Array.from(
        new Set(allRows.map((row) => clean(row.Subwpp)).filter(Boolean)),
      ).sort((a, b) => a.localeCompare(b));
      setSubwppOptions(subwpps);
      setSelectedSubwpp((current) =>
        subwpps.includes(current)
          ? current
          : (requestedSubwpp ?? subwpps[0] ?? ""),
      );
      setLoading(false);
    };

    void fetchRows();
    return () => {
      active = false;
    };
  }, [requestedSubwpp]);

  const subwppRows = useMemo(
    () => rows.filter((row) => clean(row.Subwpp) === selectedSubwpp),
    [rows, selectedSubwpp],
  );

  const speciesOptions = useMemo(
    () =>
      Array.from(
        new Set(subwppRows.map((row) => clean(row.Species)).filter(Boolean)),
      ).sort((a, b) => a.localeCompare(b)),
    [subwppRows],
  );

  useEffect(() => {
    setSelectedSpecies((current) =>
      current === ALL || speciesOptions.includes(current) ? current : ALL,
    );
  }, [speciesOptions]);

  const chartRows = useMemo(
    () =>
      subwppRows.filter(
        (row) =>
          selectedSpecies === ALL || clean(row.Species) === selectedSpecies,
      ),
    [subwppRows, selectedSpecies],
  );

  const years = useMemo(
    () =>
      Array.from(
        new Set(chartRows.map((row) => clean(row.Tahun)).filter(Boolean)),
      ).sort((a, b) => Number(a) - Number(b)),
    [chartRows],
  );

  const chartSpecies = useMemo(
    () =>
      Array.from(
        new Set(chartRows.map((row) => clean(row.Species)).filter(Boolean)),
      ).sort((a, b) => a.localeCompare(b)),
    [chartRows],
  );

  const chartData = useMemo(
    () => ({
      labels: years,
      datasets: chartSpecies.map((species, index) => ({
        label: species,
        data: years.map((year) => {
          const row = chartRows.find(
            (item) =>
              clean(item.Tahun) === year && clean(item.Species) === species,
          );
          return Number(row?.CPUE ?? 0);
        }),
        borderColor: colors[index % colors.length],
        backgroundColor: colors[index % colors.length],
        pointRadius: 4,
        pointHoverRadius: 6,
        tension: 0.25,
      })),
    }),
    [years, chartSpecies, chartRows],
  );

  const chartOptions: ChartOptions<"line"> = {
    plugins: {
      legend: {
        position: "bottom",
        labels: {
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
        title: {
          display: true,
          text: "CPUE",
          font: { size: 16, weight: "bold" },
        },
        ticks: { font: { size: 14 } },
      },
    },
  };

  const tableRows = chartRows
    .slice()
    .sort(
      (a, b) =>
        Number(clean(a.Tahun)) - Number(clean(b.Tahun)) ||
        clean(a.Species).localeCompare(clean(b.Species)),
    )
    .map((row) => [
      clean(row.Tahun),
      clean(row.Species),
      Number(row.CPUE ?? 0).toFixed(2),
    ]);

  return (
    <DataDashboard
      group="Kakap Kerapu"
      page="CPUE"
      region={selectedSubwpp}
      adminFilters={{ Species: selectedSpecies }}
      regions={subwppOptions}
      onRegion={setSelectedSubwpp}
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
      ) : (
        <>
          <DataField wide>
            <span>Species</span>
            <select
              value={selectedSpecies}
              onChange={(event) => setSelectedSpecies(event.target.value)}
            >
              <option>{ALL}</option>
              {speciesOptions.map((species) => (
                <option key={species}>{species}</option>
              ))}
            </select>
          </DataField>
          {chartRows.length > 0 ? (
            <>
              <DataChart
                title={"CPUE per Species"}
                type="line"
                height={480}
                className="mt-5"
                data={chartData}
                options={chartOptions}
              />
              <ChartDataTable
                columns={["Tahun", "Species", "CPUE"]}
                rows={tableRows}
              />
            </>
          ) : (
            <div className="mt-5 rounded-lg bg-stone-50 p-4 text-sm text-stone-700">
              Tidak ada data CPUE.
            </div>
          )}
        </>
      )}
    </DataDashboard>
  );
}
