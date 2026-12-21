"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { ChartOptions, Plugin } from "chart.js";
import { DataDashboard, DataField, DataFilterGrid } from "./DataDashboard";
import DataChart from "./DataChart";
import { supabase } from "@/lib/supabase/supabaseClient";
import SpinnerLoading from "../SpinnerLoading";
import ChartDataTable from "./ChartDataTable";

type Bin = {
  lower: number;
  upper: number;
  frequency: number;
};

type RpcResult = {
  options?: {
    subwpp?: string[];
    year?: Array<string | number>;
    species?: string[];
  };
  bins?: Bin[];
  statistics?: {
    count?: number;
    mean?: number;
    min?: number;
    max?: number;
    belowLmPercent?: number;
  };
  parameters?: {
    lm?: number;
    lopt?: number;
    linf?: number;
  };
};

const referenceLines: Plugin<"bar"> = {
  id: "lengthReferenceLines",
  afterDatasetsDraw(chart) {
    const parameters = (
      chart.data.datasets[0] as unknown as {
        lengthReferenceParameters?: {
          lm?: number;
          lopt?: number;
          linf?: number;
        };
      }
    )?.lengthReferenceParameters;
    if (!parameters) return;

    const xScale = chart.scales.x;
    const yScale = chart.scales.y;
    const labels = chart.data.labels ?? [];
    const ctx = chart.ctx;

    const xPosition = (length: number) => {
      let closestIndex = 0;
      let closestDistance = Number.POSITIVE_INFINITY;
      labels.forEach((label, index) => {
        const match = String(label).match(/^(-?\d+(?:\.\d+)?)\s*[–-]\s*/);
        const lower = match ? Number(match[1]) : index;
        const distance = Math.abs(lower - length);
        if (distance < closestDistance) {
          closestDistance = distance;
          closestIndex = index;
        }
      });
      return xScale.getPixelForValue(closestIndex);
    };

    const lines = [
      { value: parameters.lm, label: "Lm", color: "#dc2626" },
      { value: parameters.lopt, label: "Lopt", color: "#eab308" },
      { value: parameters.linf, label: "Linf", color: "#16a34a" },
    ].filter((line) => Number.isFinite(line.value));

    ctx.save();
    ctx.font = "700 12px sans-serif";
    ctx.textBaseline = "bottom";
    lines.forEach((line) => {
      const x = xPosition(Number(line.value));
      ctx.beginPath();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = line.color;
      ctx.lineWidth = 2;
      ctx.moveTo(x, yScale.top);
      ctx.lineTo(x, yScale.bottom);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = line.color;
      if (chart.width >= 900)
        ctx.fillText(
          `${line.label} ${Number(line.value).toFixed(2)}`,
          x + 4,
          yScale.top + 14,
        );
    });
    ctx.restore();
  },
};

export default function PerikananLengthFrequency() {
  const searchParams = useSearchParams();
  const requestedSubwpp = searchParams.get("subwpp");
  const [result, setResult] = useState<RpcResult>({});
  const [subwppOptions, setSubwppOptions] = useState<string[]>([]);
  const [yearOptions, setYearOptions] = useState<string[]>([]);
  const [speciesOptions, setSpeciesOptions] = useState<string[]>([]);
  const [selectedSubwpp, setSelectedSubwpp] = useState(
    requestedSubwpp?.trim() ?? "",
  );
  const [selectedYear, setSelectedYear] = useState("");
  const [selectedSpecies, setSelectedSpecies] = useState("");
  const [binWidth, setBinWidth] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const fetchOptions = async () => {
      setError("");
      const { data, error: rpcError } = await supabase.rpc(
        "get_perikanan_length_frequency_chart",
        {
          p_subwpp: selectedSubwpp || null,
          p_species: selectedSpecies || null,
          p_year: selectedYear || null,
          p_bin_width: binWidth,
          p_relative: false,
        },
      );
      if (!active) return;
      if (rpcError) {
        setError(rpcError.message);
        setLoading(false);
        return;
      }
      const next = (data ?? {}) as RpcResult;
      setResult(next);
      const subwpps = (next.options?.subwpp ?? []).map(String).filter(Boolean);
      const years = (next.options?.year ?? []).map(String).filter(Boolean);
      const species = (next.options?.species ?? []).map(String).filter(Boolean);
      setSubwppOptions(subwpps);
      setYearOptions(years);
      setSpeciesOptions(species);
      setSelectedSubwpp((current) =>
        subwpps.includes(current) ? current : (subwpps[0] ?? ""),
      );
      setSelectedYear((current) => (years.includes(current) ? current : ""));
      setSelectedSpecies((current) =>
        species.includes(current) ? current : (species[0] ?? ""),
      );
      setLoading(false);
    };
    void fetchOptions();
    return () => {
      active = false;
    };
  }, [selectedSubwpp, selectedSpecies, selectedYear, binWidth]);

  const bins = useMemo(
    () =>
      (result.bins ?? []).map((bin) => ({
        ...bin,
        frequency: Number(bin.frequency),
      })),
    [result.bins],
  );

  const labels = bins.map(
    (bin) =>
      `${Number(bin.lower).toFixed(bin.lower % 1 ? 1 : 0)}–${Number(bin.upper).toFixed(bin.upper % 1 ? 1 : 0)}`,
  );
  const parameters = result.parameters ?? {};
  const chartData = {
    labels,
    datasets: [
      {
        label: "Frequency",
        data: bins.map((bin) => bin.frequency),
        backgroundColor: "#075985",
        borderColor: "#075985",
        barPercentage: 1,
        categoryPercentage: 1,
        lengthReferenceParameters: parameters,
      },
    ],
  };

  const chartOptions: ChartOptions<"bar"> = {
    plugins: {
      legend: { display: false },
      datalabels: { display: false },
      tooltip: {
        callbacks: {
          title: (items) => String(items[0]?.label ?? ""),
          label: (context) =>
            `Frequency: ${Number(context.parsed.y).toLocaleString("en-US")}`,
        },
      },
    },
    scales: {
      x: {
        title: {
          display: true,
          text: "Fish Length (cm)",
          font: { size: 16, weight: "bold" },
        },
        ticks: { font: { size: 12 }, maxRotation: 45, minRotation: 45 },
        grid: { display: false },
      },
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: "Frequency",
          font: { size: 16, weight: "bold" },
        },
        ticks: { font: { size: 14 } },
      },
    },
  };

  const statistics = result.statistics ?? {};
  const tableRows = bins.map((bin) => [
    `${bin.lower}–${bin.upper} cm`,
    Number(bin.frequency),
  ]);

  return (
    <DataDashboard
      group="Kakap Kerapu"
      page="Length Frequency"
      region={selectedSubwpp}
      adminFilters={{ Species: selectedSpecies, Tahun: selectedYear }}
      regions={subwppOptions}
      onRegion={setSelectedSubwpp}
    >
      <DataFilterGrid>
        <DataField>
          Tahun
          <select
            value={selectedYear}
            onChange={(event) => setSelectedYear(event.target.value)}
          >
            <option value="">Semua</option>
            {yearOptions.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </DataField>
        <DataField>
          Bin Size
          <select
            value={binWidth}
            onChange={(event) => setBinWidth(Number(event.target.value))}
          >
            {[0.5, 1, 2, 5].map((value) => (
              <option key={value} value={value}>
                {value} cm
              </option>
            ))}
          </select>
        </DataField>
        <DataField wide>
          <span>Species</span>
          <select
            value={selectedSpecies}
            onChange={(event) => setSelectedSpecies(event.target.value)}
          >
            {speciesOptions.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </DataField>
      </DataFilterGrid>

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
      ) : bins.length === 0 ? (
        <div className="mt-5 rounded-lg bg-stone-50 p-4 text-sm">
          Tidak ada data.
        </div>
      ) : (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-2 text-balance [&>div:last-child]:col-span-2 sm:gap-3 md:grid-cols-3 md:[&>div:last-child]:col-auto xl:grid-cols-5">
            {[
              ["Sample Size (n)", statistics.count ?? 0],
              ["Mean Length (cm)", Number(statistics.mean ?? 0).toFixed(2)],
              ["Maximum Length (cm)", Number(statistics.max ?? 0).toFixed(2)],
              ["Minimum Length (cm)", Number(statistics.min ?? 0).toFixed(2)],
              [
                "Individuals Below Lm (%)",
                statistics.belowLmPercent == null
                  ? "N/A"
                  : `${Number(statistics.belowLmPercent).toFixed(2)}%`,
              ],
            ].map(([label, value]) => (
              <div
                key={String(label)}
                className="min-w-0 rounded-xl border border-stone-200 bg-stone-50 p-2 sm:p-4"
              >
                <dt className="text-xs font-semibold text-stone-600 sm:uppercase sm:tracking-wide">
                  {label}
                </dt>
                <dd className="mt-1 text-base font-bold text-stone-900 tabular-nums sm:text-lg [overflow-wrap:anywhere]">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <DataChart
            title={"Length Frequency"}
            type="bar"
            height={480}
            className="mt-5"
            data={chartData}
            options={chartOptions}
            plugins={[referenceLines]}
          />
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs sm:gap-4 sm:text-sm">
            {parameters.lm != null && (
              <span>
                <i className="mr-1 inline-block h-3 w-3 rounded-full bg-red-600" />
                Lm {Number(parameters.lm).toFixed(2)}
              </span>
            )}
            {parameters.lopt != null && (
              <span>
                <i className="mr-1 inline-block h-3 w-3 rounded-full bg-yellow-500" />
                Lopt {Number(parameters.lopt).toFixed(2)}
              </span>
            )}
            {parameters.linf != null && (
              <span>
                <i className="mr-1 inline-block h-3 w-3 rounded-full bg-green-600" />
                Linf {Number(parameters.linf).toFixed(2)}
              </span>
            )}
          </div>
          <ChartDataTable
            columns={["Interval (cm)", "Frequency"]}
            rows={tableRows}
          />
        </>
      )}
    </DataDashboard>
  );
}
