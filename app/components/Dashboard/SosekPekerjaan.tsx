"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { ChartOptions, Plugin } from "chart.js";
import { DataDashboard, DataField } from "./DataDashboard";
import DataChart from "./DataChart";
import { supabase } from "@/lib/supabase/supabaseClient";
import SpinnerLoading from "../SpinnerLoading";
import ChartDataTable from "./ChartDataTable";

const JOB_COLUMNS = [
  "Budidaya",
  "Informal",
  "Karyawan",
  "Lainnya",
  "Nelayan",
  "Pariwisata",
  "Perkebunan",
  "Pertanian",
  "UKM",
] as const;

const outsidePercentageLabels: Plugin<"pie"> = {
  id: "outsidePercentageLabels",
  afterDatasetsDraw(chart) {
    if (chart.width < 900) return;
    const meta = chart.getDatasetMeta(0);
    const dataset = chart.data.datasets[0];
    const values = (dataset?.data ?? []) as number[];
    const total = values.reduce((sum, value) => sum + Number(value), 0);
    if (!total) return;

    const ctx = chart.ctx;
    const chartArea = chart.chartArea;

    const createSideLabels = (rightSide: boolean) => {
      const labels = meta.data
        .map((element, index) => {
          const arc = element.getProps(
            ["x", "y", "outerRadius", "startAngle", "endAngle"],
            true,
          );
          const value = Number(values[index] ?? 0);
          if (!Number.isFinite(value) || value <= 0) return null;

          const angle = (arc.startAngle + arc.endAngle) / 2;
          const isRight = Math.cos(angle) >= 0;
          if (isRight !== rightSide) return null;

          const targetX = arc.x + Math.cos(angle) * arc.outerRadius;
          const targetY = arc.y + Math.sin(angle) * arc.outerRadius;
          const elbowX = arc.x + (isRight ? 1 : -1) * arc.outerRadius * 1.13;
          const labelX = arc.x + (isRight ? 1 : -1) * arc.outerRadius * 1.28;

          return {
            desiredY: targetY,
            y: targetY,
            targetX,
            targetY,
            elbowX,
            labelX,
            isRight,
            text: `${((value / total) * 100).toFixed(2)}%`,
          };
        })
        .filter((label): label is NonNullable<typeof label> => label !== null)
        .sort((a, b) => a.desiredY - b.desiredY);

      const minY = chartArea.top + 8;
      const maxY = chartArea.bottom - 8;
      const gap = 21;

      for (let index = 0; index < labels.length; index += 1) {
        labels[index].y = Math.max(
          labels[index].desiredY,
          index === 0 ? minY : labels[index - 1].y + gap,
        );
      }
      for (let index = labels.length - 1; index >= 0; index -= 1) {
        if (labels[index].y > maxY) {
          labels[index].y = maxY;
        }
        if (index > 0) {
          labels[index - 1].y = Math.min(
            labels[index - 1].y,
            labels[index].y - gap,
          );
        }
      }

      for (const label of labels) {
        label.y = Math.max(minY, Math.min(maxY, label.y));
      }

      ctx.save();
      ctx.font = "700 14px sans-serif";
      ctx.textBaseline = "middle";
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1;
      ctx.fillStyle = "#0f172a";

      for (const label of labels) {
        ctx.beginPath();
        ctx.moveTo(label.targetX, label.targetY);
        ctx.lineTo(label.elbowX, label.y);
        ctx.lineTo(label.labelX + (label.isRight ? -3 : 3), label.y);
        ctx.stroke();
        ctx.textAlign = label.isRight ? "left" : "right";
        ctx.fillText(label.text, label.labelX, label.y);
      }
      ctx.restore();
    };

    createSideLabels(true);
    createSideLabels(false);
  },
};

type JobColumn = (typeof JOB_COLUMNS)[number];

type PekerjaanRow = {
  Tahun: number | string;
  KKPD?: string | null;
} & Partial<Record<JobColumn, number | string | null>>;

const normalizeYear = (value: number | string | null | undefined) =>
  String(value ?? "")
    .trim()
    .replace(/\.0$/, "");

const normalizeRegion = (value: string | null | undefined) =>
  String(value ?? "")
    .trim()
    .toLowerCase();

export default function SosekPekerjaan() {
  const searchParams = useSearchParams();
  const requestedKkpd = searchParams.get("kkpd");
  const [rows, setRows] = useState<PekerjaanRow[]>([]);
  const [kkpdOptions, setKkpdOptions] = useState<string[]>([]);
  const [selectedKkpd, setSelectedKkpd] = useState(requestedKkpd?.trim() || "");
  const [selectedYear, setSelectedYear] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const fetchRows = async () => {
      setLoading(true);
      setError("");

      const { data, error: fetchError } = await supabase
        .from("sosek_pekerjaan")
        .select("*");

      if (!active) return;

      if (fetchError) {
        setError(fetchError.message);
        setRows([]);
      } else {
        const allRows = (data ?? []) as unknown as PekerjaanRow[];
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

        const years = Array.from(
          new Set(
            allRows
              .map((row) => normalizeYear(row.Tahun))
              .filter((year) => year !== ""),
          ),
        ).sort((a, b) => Number(b) - Number(a));
        setSelectedYear((current) =>
          years.includes(current) ? current : (years[0] ?? ""),
        );
      }

      setLoading(false);
    };

    void fetchRows();
    return () => {
      active = false;
    };
  }, []);

  const kkpdRows = useMemo(
    () =>
      rows.filter(
        (row) => normalizeRegion(row.KKPD) === normalizeRegion(selectedKkpd),
      ),
    [rows, selectedKkpd],
  );

  const years = useMemo(
    () =>
      Array.from(
        new Set(
          kkpdRows
            .map((row) => normalizeYear(row.Tahun))
            .filter((year) => year !== ""),
        ),
      ).sort((a, b) => Number(b) - Number(a)),
    [kkpdRows],
  );

  useEffect(() => {
    setSelectedYear((current) =>
      years.includes(current) ? current : (years[0] ?? ""),
    );
  }, [years]);

  const chartItems = useMemo(() => {
    const row = kkpdRows.find(
      (item) => normalizeYear(item.Tahun) === selectedYear,
    );
    if (!row) return [];

    return JOB_COLUMNS.map((column) => ({
      label: column,
      value: Number(row[column] ?? 0),
    })).filter((item) => Number.isFinite(item.value) && item.value > 0);
  }, [kkpdRows, selectedYear]);

  const total = chartItems.reduce((sum, item) => sum + item.value, 0);

  const data = {
    labels: chartItems.map((item) => item.label),
    datasets: [
      {
        data: chartItems.map((item) => item.value),
        backgroundColor: [
          "#075985",
          "#0369a1",
          "#0e7490",
          "#0f766e",
          "#16a34a",
          "#65a30d",
          "#ca8a04",
          "#ea580c",
          "#dc2626",
        ].slice(0, chartItems.length),
        borderColor: "#ffffff",
        borderWidth: 1,
      },
    ],
  };

  const options: ChartOptions<"pie"> = {
    layout: { padding: { top: 30, right: 55, bottom: 35, left: 55 } },
    plugins: {
      legend: {
        position: "bottom",
        labels: { font: { size: 14 }, padding: 16, usePointStyle: true },
      },
      tooltip: {
        callbacks: {
          label: (context) => {
            const value = Number(context.parsed);
            const percentage = total > 0 ? (value / total) * 100 : 0;
            return `${context.label}: ${percentage.toFixed(2)}%`;
          },
        },
      },
      datalabels: {
        display: false,
        formatter: (value: unknown) => {
          const numberValue = Number(value);
          if (!Number.isFinite(numberValue) || total <= 0) return "";
          return `${((numberValue / total) * 100).toFixed(2)}%`;
        },
      },
    },
  };

  return (
    <DataDashboard
      group="Sosial Ekonomi"
      page="Pekerjaan"
      region={selectedKkpd}
      adminFilters={{ Tahun: selectedYear }}
      regions={kkpdOptions}
      onRegion={(value) => {
        setSelectedKkpd(value);
        setSelectedYear("");
      }}
    >
      <DataField>
        <span>Tahun</span>
        <select
          value={selectedYear}
          onChange={(event) => setSelectedYear(event.target.value)}
          disabled={loading || years.length === 0}
        >
          {years.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
      </DataField>
      {loading ? (
        <div className="flex min-h-48 sm:min-h-80 items-center justify-center">
          <SpinnerLoading size="sm" color="black" />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          Gagal memuat data: {error}
        </div>
      ) : chartItems.length === 0 ? (
        <div className="mt-5 rounded-lg border border-stone-200 bg-stone-50 p-4 text-sm text-stone-700">
          Tidak ada data untuk tahun {selectedYear}.
        </div>
      ) : (
        <>
          <DataChart
            title={`Persentase Jenis Pekerjaan KKPD ${selectedKkpd}`}
            type="pie"
            height={420}
            className="mt-5"
            data={data}
            options={options}
            plugins={[outsidePercentageLabels]}
          />
          <ChartDataTable
            columns={["Jenis Pekerjaan", "Persentase"]}
            rows={chartItems.map((item) => [
              item.label,
              `${total > 0 ? ((item.value / total) * 100).toFixed(2) : "0.00"}%`,
            ])}
          />
        </>
      )}
    </DataDashboard>
  );
}
