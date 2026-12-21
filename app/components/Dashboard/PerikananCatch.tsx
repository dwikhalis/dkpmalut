"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { ChartOptions } from "chart.js";
import {
  DataDashboard,
  DataField,
  DataChartCard,
  DataFilterGrid,
} from "./DataDashboard";
import DataChart from "./DataChart";
import { supabase } from "@/lib/supabase/supabaseClient";
import SpinnerLoading from "../SpinnerLoading";
import ChartDataTable from "./ChartDataTable";

type CatchRow = {
  Tahun?: number | string | null;
  Subwpp?: string | null;
  Family?: string | null;
  Species?: string | null;
  "Alat Tangkap"?: string | null;
  "Total Tangkapan"?: number | string | null;
};

const ALL = "Semua";
const clean = (value: unknown) => String(value ?? "").trim();

export default function PerikananCatch() {
  const searchParams = useSearchParams();
  const requestedSubwpp = searchParams.get("subwpp");
  const [rows, setRows] = useState<CatchRow[]>([]);
  const [subwppOptions, setSubwppOptions] = useState<string[]>([]);
  const [selectedSubwpp, setSelectedSubwpp] = useState(
    requestedSubwpp?.trim() ?? "",
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [pieYear, setPieYear] = useState("");
  const [pieGear, setPieGear] = useState(ALL);
  const [barYear, setBarYear] = useState("");
  const [barGear, setBarGear] = useState(ALL);
  const [barFamily, setBarFamily] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "value">("value");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    let active = true;

    const fetchRows = async () => {
      setLoading(true);
      setError("");
      const allRows: CatchRow[] = [];

      try {
        const pageSize = 1000;
        for (let from = 0; ; from += pageSize) {
          const { data, error: fetchError } = await supabase
            .from("perikanan_catch")
            .select("*")
            .range(from, from + pageSize - 1);
          if (fetchError) throw fetchError;
          const page = (data ?? []) as unknown as CatchRow[];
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
      ).sort((a, b) => Number(b) - Number(a)),
    [subwppRows],
  );

  useEffect(() => {
    if (years.length === 0) {
      setPieYear("");
      setBarYear("");
      return;
    }
    setPieYear((current) => (years.includes(current) ? current : years[0]));
    setBarYear((current) => (years.includes(current) ? current : years[0]));
  }, [years]);

  const pieGears = useMemo(
    () =>
      Array.from(
        new Set(
          subwppRows
            .filter((row) => !pieYear || clean(row.Tahun) === pieYear)
            .map((row) => clean(row["Alat Tangkap"]))
            .filter(Boolean),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [subwppRows, pieYear],
  );
  const barGears = useMemo(
    () =>
      Array.from(
        new Set(
          subwppRows
            .filter((row) => !barYear || clean(row.Tahun) === barYear)
            .map((row) => clean(row["Alat Tangkap"]))
            .filter(Boolean),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [subwppRows, barYear],
  );

  useEffect(() => {
    setPieGear((current) =>
      current === ALL || pieGears.includes(current) ? current : ALL,
    );
  }, [pieGears]);

  useEffect(() => {
    setBarGear((current) =>
      current === ALL || barGears.includes(current) ? current : ALL,
    );
  }, [barGears]);

  const families = useMemo(
    () =>
      Array.from(
        new Set(
          subwppRows
            .filter((row) => !barYear || clean(row.Tahun) === barYear)
            .filter(
              (row) =>
                barGear === ALL || clean(row["Alat Tangkap"]) === barGear,
            )
            .map((row) => clean(row.Family))
            .filter(Boolean),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [subwppRows, barYear, barGear],
  );

  useEffect(() => {
    setBarFamily((current) =>
      families.includes(current) ? current : (families[0] ?? ""),
    );
  }, [families]);

  const pieItems = useMemo(() => {
    const totals = new Map<string, number>();
    subwppRows.forEach((row) => {
      if (pieYear && clean(row.Tahun) !== pieYear) return;
      if (pieGear !== ALL && clean(row["Alat Tangkap"]) !== pieGear) return;
      const family = clean(row.Family);
      if (!family) return;
      totals.set(
        family,
        (totals.get(family) ?? 0) + (Number(row["Total Tangkapan"] ?? 0) || 0),
      );
    });
    return Array.from(totals, ([label, value]) => ({ label, value }))
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [subwppRows, pieYear, pieGear]);

  const familyData = {
    labels: pieItems.map((item) => item.label),
    datasets: [
      {
        label: "Total Tangkapan",
        data: pieItems.map((item) => item.value),
        backgroundColor: "#075985",
        borderColor: "#075985",
        borderRadius: 4,
      },
    ],
  };
  const familyOptions: ChartOptions<"bar"> = {
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (context) =>
            `Total Tangkapan: ${Number(context.parsed.y).toLocaleString("en-US")} kg`,
        },
      },
      datalabels: {
        display: true,
        anchor: "end",
        align: "top",
        rotation: 0,
        clamp: true,
        color: "#0f172a",
        font: { weight: "bold", size: 14 },
        formatter: (value: unknown) => Number(value).toLocaleString("en-US"),
      },
    },
    scales: {
      x: {
        title: {
          display: true,
          text: "Family",
          font: { size: 16, weight: "bold" },
        },
        ticks: { font: { size: 14 }, maxRotation: 45, minRotation: 45 },
      },
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: "Kilogram",
          font: { size: 16, weight: "bold" },
        },
        ticks: {
          font: { size: 14 },
          callback: (value) => `${Number(value).toLocaleString("en-US")} kg`,
        },
      },
    },
  };

  const barItems = useMemo(() => {
    const totals = new Map<string, number>();
    subwppRows.forEach((row) => {
      if (barYear && clean(row.Tahun) !== barYear) return;
      if (barGear !== ALL && clean(row["Alat Tangkap"]) !== barGear) return;
      if (barFamily && clean(row.Family) !== barFamily) return;
      const species = clean(row.Species);
      if (!species) return;
      totals.set(
        species,
        (totals.get(species) ?? 0) + (Number(row["Total Tangkapan"] ?? 0) || 0),
      );
    });
    const items = Array.from(totals, ([label, value]) => ({ label, value }));
    items.sort((a, b) => {
      const comparison =
        sortBy === "name" ? a.label.localeCompare(b.label) : a.value - b.value;
      return sortDirection === "asc" ? comparison : -comparison;
    });
    return items;
  }, [subwppRows, barYear, barGear, barFamily, sortBy, sortDirection]);

  const barData = {
    labels: barItems.map((item) => item.label),
    datasets: [
      {
        label: "Total Tangkapan",
        data: barItems.map((item) => item.value),
        backgroundColor: "#075985",
        borderColor: "#075985",
        borderRadius: 4,
      },
    ],
  };
  const barOptions: ChartOptions<"bar"> = {
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (context) =>
            `Total Tangkapan: ${Number(context.parsed.y).toLocaleString("en-US")} kg`,
        },
      },
      datalabels: {
        display: true,
        anchor: "end",
        align: "top",
        rotation: 0,
        clamp: true,
        color: "#0f172a",
        font: { weight: "bold", size: 14 },
        formatter: (value: unknown) => Number(value).toLocaleString("en-US"),
      },
    },
    scales: {
      x: {
        title: {
          display: true,
          text: "Spesies",
          font: { size: 16, weight: "bold" },
        },
        ticks: { font: { size: 14 }, maxRotation: 45, minRotation: 45 },
      },
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: "Kilogram",
          font: { size: 16, weight: "bold" },
        },
        ticks: {
          font: { size: 14 },
          callback: (value) => `${Number(value).toLocaleString("en-US")} kg`,
        },
      },
    },
  };

  return (
    <DataDashboard
      group="Kakap Kerapu"
      page="Catch"
      adminFilters={{
        Tahun: pieYear === barYear ? pieYear : "",
        "Alat Tangkap": pieGear === barGear ? pieGear : "",
      }}
      region={selectedSubwpp}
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
          <DataChartCard>
            <DataFilterGrid>
              <DataField wide>
                <span>Tahun</span>
                <select
                  value={pieYear}
                  onChange={(event) => setPieYear(event.target.value)}
                >
                  {years.map((year) => (
                    <option key={year}>{year}</option>
                  ))}
                </select>
              </DataField>
              <DataField wide>
                <span>Alat Tangkap</span>
                <select
                  value={pieGear}
                  onChange={(event) => setPieGear(event.target.value)}
                >
                  <option>{ALL}</option>
                  {pieGears.map((gear) => (
                    <option key={gear}>{gear}</option>
                  ))}
                </select>
              </DataField>
            </DataFilterGrid>
            {pieItems.length ? (
              <DataChart
                title={"Total Tangkapan per Family"}
                type="bar"
                height={440}
                className="mt-4"
                categoryWidth={42}
                data={familyData}
                options={familyOptions}
              />
            ) : (
              <div className="mt-4 rounded-lg bg-stone-50 p-4 text-sm text-stone-700">
                Tidak ada data Family chart.
              </div>
            )}
            <ChartDataTable
              columns={["Family", "Total Tangkapan (kg)"]}
              rows={pieItems.map((item) => [
                item.label,
                Number(item.value.toFixed(2)),
              ])}
            />
          </DataChartCard>

          <DataChartCard>
            <DataFilterGrid>
              <DataField wide>
                <span>Tahun</span>
                <select
                  value={barYear}
                  onChange={(event) => setBarYear(event.target.value)}
                >
                  {years.map((year) => (
                    <option key={year}>{year}</option>
                  ))}
                </select>
              </DataField>
              <DataField wide>
                <span>Alat Tangkap</span>
                <select
                  value={barGear}
                  onChange={(event) => setBarGear(event.target.value)}
                >
                  <option>{ALL}</option>
                  {barGears.map((gear) => (
                    <option key={gear}>{gear}</option>
                  ))}
                </select>
              </DataField>
              <DataField wide>
                <span>Family</span>
                <select
                  value={barFamily}
                  onChange={(event) => setBarFamily(event.target.value)}
                >
                  {families.map((family) => (
                    <option key={family}>{family}</option>
                  ))}
                </select>
              </DataField>
              <DataField>
                <span>Urutkan</span>
                <select
                  value={sortBy}
                  onChange={(event) =>
                    setSortBy(event.target.value as "name" | "value")
                  }
                >
                  <option value="name">By Name</option>
                  <option value="value">By Value</option>
                </select>
              </DataField>
              <DataField>
                <span>Arah</span>
                <select
                  value={sortDirection}
                  onChange={(event) =>
                    setSortDirection(event.target.value as "asc" | "desc")
                  }
                >
                  <option value="asc">Ascending</option>
                  <option value="desc">Descending</option>
                </select>
              </DataField>
            </DataFilterGrid>
            {barItems.length ? (
              <DataChart
                title={"Total Tangkapan per Spesies"}
                type="bar"
                height={480}
                className="mt-4"
                categoryWidth={42}
                data={barData}
                options={barOptions}
              />
            ) : (
              <div className="mt-4 rounded-lg bg-stone-50 p-4 text-sm text-stone-700">
                Tidak ada data bar chart.
              </div>
            )}
            <ChartDataTable
              columns={["Spesies", "Total Tangkapan (kg)"]}
              rows={barItems.map((item) => [
                item.label,
                Number(item.value.toFixed(2)),
              ])}
            />
          </DataChartCard>
        </>
      )}
    </DataDashboard>
  );
}
