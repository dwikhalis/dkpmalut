"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { ChartOptions, Plugin } from "chart.js";
import { DataDashboard, DataField } from "./DataDashboard";
import DataChart from "./DataChart";
import { supabase } from "@/lib/supabase/supabaseClient";
import SpinnerLoading from "../SpinnerLoading";
import ChartDataTable from "./ChartDataTable";

const speciesColors = [
  "#334155",
  "#db2777",
  "#2563eb",
  "#7c3aed",
  "#ea580c",
  "#0e7490",
  "#be185d",
  "#1d4ed8",
  "#9333ea",
  "#c2410c",
];

type SprRow = {
  Tahun?: number | string | null;
  Subwpp?: string | null;
  Species?: string | null;
  SPR?: number | string | null;
};

const clean = (value: unknown) => String(value ?? "").trim();

const ALL = "Semua";

const sprThresholdBackground: Plugin<"line"> = {
  id: "sprThresholdBackground",
  beforeDraw(chart) {
    const yScale = chart.scales.y;
    if (!yScale) return;

    const { left, right, top, bottom } = chart.chartArea;
    const pixelAt = (value: number) =>
      Math.max(top, Math.min(bottom, yScale.getPixelForValue(value)));
    const zero = pixelAt(0);
    const redLimit = pixelAt(0.2);
    const yellowLimit = pixelAt(0.3);

    const ctx = chart.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, right - left, bottom - top);
    ctx.clip();
    ctx.fillStyle = "rgba(220, 38, 38, 0.28)";
    ctx.fillRect(left, redLimit, right - left, zero - redLimit);
    ctx.fillStyle = "rgba(234, 179, 8, 0.30)";
    ctx.fillRect(left, yellowLimit, right - left, redLimit - yellowLimit);
    ctx.fillStyle = "rgba(22, 163, 74, 0.28)";
    ctx.fillRect(left, top, right - left, yellowLimit - top);
    ctx.restore();
  },
};

export default function PerikananSpr() {
  const searchParams = useSearchParams();
  const requestedSubwpp = searchParams.get("subwpp");
  const [rows, setRows] = useState<SprRow[]>([]);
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
      const allRows: SprRow[] = [];

      try {
        const pageSize = 1000;
        for (let from = 0; ; from += pageSize) {
          const { data, error: fetchError } = await supabase
            .from("perikanan_spr")
            .select("*")
            .range(from, from + pageSize - 1);
          if (fetchError) throw fetchError;
          const page = (data ?? []) as unknown as SprRow[];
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

  const years = useMemo(
    () =>
      Array.from(
        new Set(subwppRows.map((row) => clean(row.Tahun)).filter(Boolean)),
      ).sort((a, b) => Number(a) - Number(b)),
    [subwppRows],
  );

  const species = useMemo(
    () =>
      Array.from(
        new Set(subwppRows.map((row) => clean(row.Species)).filter(Boolean)),
      ).sort((a, b) => a.localeCompare(b)),
    [subwppRows],
  );

  useEffect(() => {
    setSelectedSpecies((current) =>
      current === ALL || species.includes(current) ? current : ALL,
    );
  }, [species]);

  const filteredSpecies =
    selectedSpecies === ALL
      ? species
      : species.filter((name) => name === selectedSpecies);

  const filteredRows = useMemo(
    () =>
      subwppRows.filter(
        (row) =>
          selectedSpecies === ALL || clean(row.Species) === selectedSpecies,
      ),
    [subwppRows, selectedSpecies],
  );

  const chartData = useMemo(
    () => ({
      labels: years,
      datasets: filteredSpecies.map((name) => {
        const values = years.map((year) => {
          const row = subwppRows.find(
            (item) =>
              clean(item.Tahun) === year && clean(item.Species) === name,
          );
          return row?.SPR == null || clean(row.SPR) === ""
            ? null
            : Number(row.SPR);
        });

        const speciesIndex = species.indexOf(name);
        const lineColor = speciesColors[speciesIndex % speciesColors.length];

        return {
          label: name,
          data: values,
          borderColor: lineColor,
          backgroundColor: lineColor,
          pointBackgroundColor: values.map((value) =>
            value === null ? "#d1d5db" : lineColor,
          ),
          pointBorderColor: values.map((value) =>
            value === null ? "#d1d5db" : lineColor,
          ),
          pointRadius: 5,
          pointHoverRadius: 7,
          pointBorderWidth: 2,
          tension: 0.25,
        };
      }),
    }),
    [years, filteredSpecies, subwppRows, species],
  );

  const chartOptions: ChartOptions<"line"> = {
    plugins: {
      legend: {
        position: "bottom",
        labels: {
          font: { size: 14 },
          padding: 16,
          usePointStyle: false,
          generateLabels: (chart) =>
            chart.data.datasets.map((dataset, datasetIndex) => ({
              text: String(dataset.label ?? ""),
              fillStyle: String(dataset.backgroundColor ?? "#94a3b8"),
              strokeStyle: String(dataset.borderColor ?? "#94a3b8"),
              lineWidth: 3,
              hidden: false,
              datasetIndex,
              lineDash: [],
              lineDashOffset: 0,
            })),
        },
      },
      tooltip: {
        callbacks: {
          label: (context) =>
            context.parsed.y == null
              ? `${context.dataset.label}: N/A`
              : `${context.dataset.label}: ${Number(context.parsed.y).toFixed(2)}`,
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
          text: "SPR",
          font: { size: 16, weight: "bold" },
        },
        ticks: { font: { size: 14 } },
      },
    },
  };

  const tableRows = filteredRows
    .slice()
    .sort(
      (a, b) =>
        Number(clean(a.Tahun)) - Number(clean(b.Tahun)) ||
        clean(a.Species).localeCompare(clean(b.Species)),
    )
    .map((row) => [
      clean(row.Tahun),
      clean(row.Species),
      row.SPR == null || clean(row.SPR) === ""
        ? "N/A"
        : Number(row.SPR).toFixed(2),
    ]);

  return (
    <DataDashboard
      group="Kakap Kerapu"
      page="SPR"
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
      ) : subwppRows.length > 0 ? (
        <>
          <DataField wide>
            <span>Species</span>
            <select
              value={selectedSpecies}
              onChange={(event) => setSelectedSpecies(event.target.value)}
            >
              <option>{ALL}</option>
              {species.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </DataField>
          <DataChart
            title={"Nilai SPR per Species"}
            type="line"
            height={480}
            className="mt-4"
            data={chartData}
            options={chartOptions}
            plugins={[sprThresholdBackground]}
          />
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:gap-4 sm:text-sm text-stone-700">
            <span className="font-semibold">Batas SPR:</span>
            <span>
              <i className="mr-1 inline-block h-3 w-3 rounded-full bg-red-600" />
              &lt; 0.2
            </span>
            <span>
              <i className="mr-1 inline-block h-3 w-3 rounded-full bg-yellow-500" />
              0.2 - 0.3
            </span>
            <span>
              <i className="mr-1 inline-block h-3 w-3 rounded-full bg-green-600" />
              &gt; 0.3
            </span>
          </div>
          <ChartDataTable
            columns={["Tahun", "Species", "SPR"]}
            rows={tableRows}
            getCellClassName={(value, column) => {
              if (column !== "SPR" || value === "N/A") return "";
              const spr = Number(value);
              if (!Number.isFinite(spr)) return "";
              if (spr < 0.2) return "bg-red-200 font-semibold";
              if (spr <= 0.3) return "bg-yellow-200 font-semibold";
              return "bg-green-200 font-semibold";
            }}
          />
        </>
      ) : (
        <div className="rounded-lg bg-stone-50 p-4 text-sm text-stone-700">
          Tidak ada data SPR.
        </div>
      )}
    </DataDashboard>
  );
}
