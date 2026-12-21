"use client";

import { useEffect, useMemo, useState } from "react";
import type { ChartOptions } from "chart.js";
import {
  DataDashboard,
  DataField,
  DataChartCard,
  DataFilterGrid,
  DataTotal,
} from "./DataDashboard";
import DataChart from "./DataChart";
import { supabase } from "@/lib/supabase/supabaseClient";
import SpinnerLoading from "../SpinnerLoading";
import ChartDataTable from "./ChartDataTable";

type BudidayaRow = {
  Tahun?: number | string | null;
  Kabupaten?: string | null;
  "Jumlah RTP"?: number | string | null;
  Pembudidaya?: number | string | null;
  "Luas Lahan"?: number | string | null;
  "Total Produksi"?: number | string | null;
};

const clean = (value: unknown) => String(value ?? "").trim();
const numberValue = (value: unknown) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const formatNumber = (value: number) =>
  value.toLocaleString("en-US", {
    maximumFractionDigits: 2,
  });

const series = [
  { key: "Jumlah RTP", label: "Jumlah RTP", color: "#075985" },
  { key: "Pembudidaya", label: "Pembudidaya", color: "#16a34a" },
] as const;

const ALL = "Semua";

type BudidayaPage = "Pembudidaya" | "Luas Lahan" | "Produksi";

export default function PerikananBudidaya({ page }: { page: BudidayaPage }) {
  const [rows, setRows] = useState<BudidayaRow[]>([]);
  const [selectedYear, setSelectedYear] = useState("");
  const [selectedKabupaten, setSelectedKabupaten] = useState(ALL);
  const [selectedMetrics, setSelectedMetrics] = useState<string[]>([
    "Jumlah RTP",
    "Pembudidaya",
  ]);
  const [luasYear, setLuasYear] = useState("");
  const [productionYear, setProductionYear] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const fetchRows = async () => {
      setLoading(true);
      setError("");
      const { data, error: fetchError } = await supabase
        .from("perikanan_budidaya")
        .select("*");

      if (!active) return;
      if (fetchError) {
        setError(fetchError.message);
        setRows([]);
      } else {
        setRows((data ?? []) as unknown as BudidayaRow[]);
      }
      setLoading(false);
    };

    void fetchRows();
    return () => {
      active = false;
    };
  }, []);

  const years = useMemo(
    () =>
      Array.from(
        new Set(rows.map((row) => clean(row.Tahun)).filter(Boolean)),
      ).sort((a, b) => Number(b) - Number(a)),
    [rows],
  );

  useEffect(() => {
    setSelectedYear((current) =>
      years.includes(current) ? current : (years[0] ?? ""),
    );
    setLuasYear((current) =>
      years.includes(current) ? current : (years[0] ?? ""),
    );
    setProductionYear((current) =>
      years.includes(current) ? current : (years[0] ?? ""),
    );
  }, [years]);

  const kabupatenOptions = useMemo(
    () =>
      Array.from(
        new Set(rows.map((row) => clean(row.Kabupaten)).filter(Boolean)),
      ).sort((a, b) => a.localeCompare(b)),
    [rows],
  );

  const filteredRows = useMemo(
    () =>
      rows
        .filter((row) => !selectedYear || clean(row.Tahun) === selectedYear)
        .filter(
          (row) =>
            selectedKabupaten === ALL ||
            clean(row.Kabupaten) === selectedKabupaten,
        ),
    [rows, selectedYear, selectedKabupaten],
  );

  const chartData = useMemo(
    () => ({
      labels: filteredRows.map((row) => clean(row.Kabupaten)),
      datasets: series
        .filter((item) => selectedMetrics.includes(item.label))
        .map((item) => ({
          label: item.label,
          data: filteredRows.map((row) =>
            numberValue(row[item.key as keyof BudidayaRow]),
          ),
          backgroundColor: item.color,
          borderColor: item.color,
          borderRadius: 3,
        })),
    }),
    [filteredRows, selectedMetrics],
  );

  const chartOptions: ChartOptions<"bar"> = {
    plugins: {
      legend: {
        position: "bottom",
        labels: { font: { size: 14 }, padding: 16, usePointStyle: true },
      },
      datalabels: { display: false },
      tooltip: {
        callbacks: {
          label: (context) => {
            const key = String(context.dataset.label);
            const value = Number(context.parsed.y);
            if (key === "Total Produksi")
              return `${key}: ${formatNumber(value)} kg`;
            return `${key}: ${formatNumber(value)}`;
          },
        },
      },
    },
    scales: {
      x: {
        title: {
          display: true,
          text: "Kabupaten",
          font: { size: 16, weight: "bold" },
        },
        ticks: { font: { size: 12 }, maxRotation: 45, minRotation: 45 },
      },
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: "Nilai",
          font: { size: 16, weight: "bold" },
        },
        ticks: { font: { size: 14 } },
      },
    },
  };

  const stats = useMemo(
    () => ({
      "Jumlah RTP": filteredRows.reduce(
        (sum, row) => sum + numberValue(row["Jumlah RTP"]),
        0,
      ),
      Pembudidaya: filteredRows.reduce(
        (sum, row) => sum + numberValue(row.Pembudidaya),
        0,
      ),
    }),
    [filteredRows],
  );

  const tableRows = filteredRows.map((row) => [
    clean(row.Kabupaten),
    ...series
      .filter((item) => selectedMetrics.includes(item.label))
      .map((item) =>
        numberValue(row[item.key as keyof BudidayaRow]).toLocaleString("en-US"),
      ),
  ]);

  const luasRows = useMemo(
    () => rows.filter((row) => !luasYear || clean(row.Tahun) === luasYear),
    [rows, luasYear],
  );
  const luasChartRows = luasRows.map((row) => ({
    kabupaten: clean(row.Kabupaten),
    value: numberValue(row["Luas Lahan"]),
  }));
  const luasTotal = luasChartRows.reduce((sum, row) => sum + row.value, 0);
  const luasData = {
    labels: luasChartRows.map((row) => row.kabupaten),
    datasets: [
      {
        label: "Luas Lahan",
        data: luasChartRows.map((row) => row.value),
        backgroundColor: "#ea580c",
        borderColor: "#ea580c",
        borderRadius: 3,
      },
    ],
  };
  const luasOptions: ChartOptions<"bar"> = {
    plugins: {
      legend: { display: false },
      datalabels: { display: false },
      tooltip: {
        callbacks: {
          label: (context) =>
            `Luas Lahan: ${Number(context.parsed.y).toLocaleString("en-US")} m²`,
        },
      },
    },
    scales: {
      x: {
        title: {
          display: true,
          text: "Kabupaten",
          font: { size: 16, weight: "bold" },
        },
      },
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: "m²",
          font: { size: 16, weight: "bold" },
        },
        ticks: {
          callback: (value) => `${Number(value).toLocaleString("en-US")} m²`,
        },
      },
    },
  };

  const productionRows = rows
    .filter((row) => !productionYear || clean(row.Tahun) === productionYear)
    .map((row) => ({
      kabupaten: clean(row.Kabupaten),
      value: numberValue(row["Total Produksi"]),
    }));
  const productionTotal = productionRows.reduce(
    (sum, row) => sum + row.value,
    0,
  );
  const productionData = {
    labels: productionRows.map((row) => row.kabupaten),
    datasets: [
      {
        label: "Total Produksi",
        data: productionRows.map((row) => row.value),
        backgroundColor: "#7c3aed",
        borderColor: "#7c3aed",
        borderRadius: 3,
      },
    ],
  };
  const productionOptions: ChartOptions<"bar"> = {
    plugins: {
      legend: { display: false },
      datalabels: { display: false },
      tooltip: {
        callbacks: {
          label: (context) =>
            `Total Produksi: ${Number(context.parsed.y).toLocaleString("en-US")} kg`,
        },
      },
    },
    scales: {
      x: {
        title: {
          display: true,
          text: "Kabupaten",
          font: { size: 16, weight: "bold" },
        },
      },
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: "Kg",
          font: { size: 16, weight: "bold" },
        },
        ticks: {
          callback: (value) => `${Number(value).toLocaleString("en-US")} kg`,
        },
      },
    },
  };

  return (
    <DataDashboard
      group="Budidaya"
      page={page}
      adminFilters={
        page === "Pembudidaya"
          ? { Tahun: selectedYear, Kabupaten: selectedKabupaten }
          : { Tahun: page === "Luas Lahan" ? luasYear : productionYear }
      }
    >
      {page === "Pembudidaya" && (
        <DataFilterGrid>
          <DataField wide>
            <span>Tahun</span>
            <select
              value={selectedYear}
              onChange={(event) => setSelectedYear(event.target.value)}
            >
              {years.map((year) => (
                <option key={year}>{year}</option>
              ))}
            </select>
          </DataField>
          <DataField wide>
            <span>Kabupaten</span>
            <select
              value={selectedKabupaten}
              onChange={(event) => setSelectedKabupaten(event.target.value)}
            >
              <option>{ALL}</option>
              {kabupatenOptions.map((kabupaten) => (
                <option key={kabupaten}>{kabupaten}</option>
              ))}
            </select>
          </DataField>
        </DataFilterGrid>
      )}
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
      ) : (
        <>
          {page === "Pembudidaya" && (
            <dl className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-2">
              {[
                ["Jumlah RTP", `${formatNumber(stats["Jumlah RTP"])}`],
                ["Pembudidaya", `${formatNumber(stats.Pembudidaya)}`],
              ].map(([label, value]) => {
                const selected = selectedMetrics.includes(String(label));
                return (
                  <button
                    type="button"
                    key={String(label)}
                    onClick={() =>
                      setSelectedMetrics((current) =>
                        selected
                          ? current.filter((item) => item !== String(label))
                          : [...current, String(label)],
                      )
                    }
                    className="min-w-0 rounded-xl border border-stone-200 bg-stone-50 p-2 sm:p-4 text-left"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <dt className="text-xs font-semibold text-stone-600 sm:uppercase sm:tracking-wide">
                          {label}
                        </dt>
                        <dd className="mt-1 text-base font-bold text-stone-900 tabular-nums sm:text-lg [overflow-wrap:anywhere]">
                          {value}
                        </dd>
                      </div>
                      <input
                        type="checkbox"
                        readOnly
                        checked={selected}
                        className="mt-1 h-4 w-4"
                        aria-label={`${label} ditampilkan`}
                      />
                    </div>
                  </button>
                );
              })}
            </dl>
          )}

          {page === "Pembudidaya" && (
            <DataChartCard>
              <DataChart
                title={"Data Pembudidaya"}
                type="bar"
                height={480}
                categoryWidth={42}
                data={chartData}
                options={chartOptions}
              />
              <ChartDataTable
                columns={[
                  "Kabupaten",
                  ...series
                    .filter((item) => selectedMetrics.includes(item.label))
                    .map((item) => item.label),
                ]}
                rows={tableRows}
                footer={[
                  "Total",
                  ...series
                    .filter((item) => selectedMetrics.includes(item.label))
                    .map((item) =>
                      formatNumber(stats[item.label as keyof typeof stats]),
                    ),
                ]}
              />
            </DataChartCard>
          )}

          {page === "Luas Lahan" && (
            <DataChartCard>
              <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-start lg:justify-between">
                <DataField wide>
                  <span>Tahun</span>
                  <select
                    value={luasYear}
                    onChange={(event) => setLuasYear(event.target.value)}
                  >
                    {years.map((year) => (
                      <option key={year}>{year}</option>
                    ))}
                  </select>
                </DataField>
                <DataTotal title="Total Luas Lahan">
                  {formatNumber(luasTotal)} m²
                </DataTotal>
              </div>
              <DataChart
                title={"Luas Lahan Budidaya"}
                type="bar"
                height={480}
                className="mt-4"
                categoryWidth={42}
                data={luasData}
                options={luasOptions}
              />
              <ChartDataTable
                columns={["Kabupaten", "Luas Lahan (m²)"]}
                rows={luasChartRows.map((row) => [
                  row.kabupaten,
                  formatNumber(row.value),
                ])}
                footer={["Total", formatNumber(luasTotal)]}
              />
            </DataChartCard>
          )}

          {page === "Produksi" && (
            <DataChartCard>
              <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-start lg:justify-between">
                <DataField wide>
                  <span>Tahun</span>
                  <select
                    value={productionYear}
                    onChange={(event) => setProductionYear(event.target.value)}
                  >
                    {years.map((year) => (
                      <option key={year}>{year}</option>
                    ))}
                  </select>
                </DataField>
                <DataTotal title="Total Produksi">
                  {formatNumber(productionTotal)} kg
                </DataTotal>
              </div>
              <DataChart
                title={"Total Produksi Perikanan Budidaya"}
                type="bar"
                height={480}
                className="mt-4"
                categoryWidth={42}
                data={productionData}
                options={productionOptions}
              />
              <ChartDataTable
                columns={["Kabupaten", "Total Produksi (kg)"]}
                rows={productionRows.map((row) => [
                  row.kabupaten,
                  formatNumber(row.value),
                ])}
                footer={["Total", formatNumber(productionTotal)]}
              />
            </DataChartCard>
          )}
        </>
      )}
    </DataDashboard>
  );
}
