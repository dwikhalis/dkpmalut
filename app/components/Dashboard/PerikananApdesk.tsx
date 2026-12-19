"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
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

const COUNTIES = [
  "HALMAHERA BARAT",
  "HALMAHERA SELATAN",
  "HALMAHERA TENGAH",
  "HALMAHERA TIMUR",
  "HALMAHERA UTARA",
  "KEPULAUAN SULA",
  "KOTA TERNATE",
  "KOTA TIDORE KEPULAUAN",
  "PULAU MOROTAI",
  "PULAU TALIABU",
] as const;

const ALL = "Semua";

type ApdeskRow = {
  Tahun?: number | string | null;
  Landing?: string | null;
  Ikan?: string | null;
} & Partial<Record<(typeof COUNTIES)[number], number | string | null>>;

const clean = (value: unknown) => String(value ?? "").trim();
const numberValue = (value: unknown) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

export default function PerikananApdesk({
  landing: initialLanding,
}: {
  landing: "Pelabuhan" | "Non-pelabuhan";
}) {
  const searchParams = useSearchParams();
  const requestedLanding = searchParams.get("landing");
  const [landing, setLanding] = useState(
    requestedLanding === "Pelabuhan" || requestedLanding === "Non-pelabuhan"
      ? requestedLanding
      : initialLanding,
  );
  const [rows, setRows] = useState<ApdeskRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [countyYear, setCountyYear] = useState("");
  const [countyFish, setCountyFish] = useState("");
  const [speciesYear, setSpeciesYear] = useState("");
  const [speciesCounty, setSpeciesCounty] = useState<
    (typeof COUNTIES)[number] | typeof ALL
  >(ALL);
  const [sortBy, setSortBy] = useState<"value" | "name">("value");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [topLimit, setTopLimit] = useState<number | "all">(10);

  useEffect(() => {
    let active = true;

    const fetchRows = async () => {
      setLoading(true);
      setError("");
      const { data, error: fetchError } = await supabase
        .from("perikanan_apdesk")
        .select("*");

      if (!active) return;
      if (fetchError) {
        setError(fetchError.message);
        setRows([]);
      } else {
        setRows((data ?? []) as unknown as ApdeskRow[]);
      }
      setLoading(false);
    };

    void fetchRows();
    return () => {
      active = false;
    };
  }, []);

  const landingRows = useMemo(
    () => rows.filter((row) => clean(row.Landing) === landing),
    [rows, landing],
  );

  const years = useMemo(
    () =>
      Array.from(
        new Set(landingRows.map((row) => clean(row.Tahun)).filter(Boolean)),
      ).sort((a, b) => Number(b) - Number(a)),
    [landingRows],
  );

  const countyFishOptions = useMemo(
    () =>
      Array.from(
        new Set(
          landingRows
            .filter((row) => !countyYear || clean(row.Tahun) === countyYear)
            .map((row) => clean(row.Ikan))
            .filter(Boolean),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [landingRows, countyYear],
  );

  const availableCountyFishOptions = useMemo(
    () =>
      countyFishOptions.filter((fish) =>
        landingRows
          .filter(
            (row) =>
              (!countyYear || clean(row.Tahun) === countyYear) &&
              clean(row.Ikan) === fish,
          )
          .some((row) =>
            COUNTIES.some((county) => numberValue(row[county]) !== 0),
          ),
      ),
    [countyFishOptions, landingRows, countyYear],
  );

  useEffect(() => {
    if (years.length === 0) {
      setCountyYear("");
      setSpeciesYear("");
      return;
    }
    setCountyYear((current) => (years.includes(current) ? current : years[0]));
    setSpeciesYear((current) => (years.includes(current) ? current : years[0]));
  }, [years]);

  useEffect(() => {
    setCountyFish((current) =>
      availableCountyFishOptions.includes(current)
        ? current
        : (availableCountyFishOptions[0] ?? ""),
    );
  }, [availableCountyFishOptions]);

  const countyRows = useMemo(
    () =>
      landingRows.filter(
        (row) =>
          (!countyYear || clean(row.Tahun) === countyYear) &&
          (!countyFish || clean(row.Ikan) === countyFish),
      ),
    [landingRows, countyYear, countyFish],
  );

  const countyChartItems = useMemo(
    () =>
      COUNTIES.map((county) => ({
        label: county,
        value: countyRows.reduce(
          (sum, row) => sum + numberValue(row[county]),
          0,
        ),
      })).filter((item) => item.value !== 0),
    [countyRows],
  );

  const countyOptions = useMemo(
    () =>
      COUNTIES.filter((county) =>
        landingRows.some(
          (row) =>
            (!speciesYear || clean(row.Tahun) === speciesYear) &&
            numberValue(row[county]) !== 0,
        ),
      ),
    [landingRows, speciesYear],
  );

  useEffect(() => {
    setSpeciesCounty((current) =>
      current === ALL || countyOptions.includes(current) ? current : ALL,
    );
  }, [countyOptions]);

  const speciesChartItems = useMemo(() => {
    const totals = new Map<string, number>();
    landingRows
      .filter((row) => !speciesYear || clean(row.Tahun) === speciesYear)
      .forEach((row) => {
        const fish = clean(row.Ikan);
        if (!fish) return;
        const value =
          speciesCounty === ALL
            ? COUNTIES.reduce(
                (sum, county) => sum + numberValue(row[county]),
                0,
              )
            : numberValue(row[speciesCounty]);
        totals.set(fish, (totals.get(fish) ?? 0) + value);
      });

    const items = Array.from(totals, ([label, value]) => ({
      label,
      value,
    })).filter((item) => item.value !== 0);

    items.sort((a, b) => {
      const comparison =
        sortBy === "name" ? a.label.localeCompare(b.label) : a.value - b.value;
      return sortDirection === "asc" ? comparison : -comparison;
    });

    return topLimit === "all" ? items : items.slice(0, topLimit);
  }, [
    landingRows,
    speciesYear,
    speciesCounty,
    sortBy,
    sortDirection,
    topLimit,
  ]);

  const countyChartData = {
    labels: countyChartItems.map((item) => item.label),
    datasets: [
      {
        label: "Nilai",
        data: countyChartItems.map((item) => item.value),
        backgroundColor: "#075985",
        borderColor: "#075985",
        borderRadius: 4,
      },
    ],
  };

  const countyChartOptions: ChartOptions<"bar"> = {
    plugins: {
      legend: { display: false },
      datalabels: {
        display: true,
        anchor: "end",
        align: "top",
        rotation: 0,
        clamp: true,
        color: "#0f172a",
        font: { weight: "bold", size: 12 },
        formatter: (value: unknown) =>
          Number(value).toLocaleString("en-US", {
            maximumFractionDigits: 2,
          }),
      },
      tooltip: {
        callbacks: {
          label: (context) =>
            `${context.label}: ${Number(context.parsed.y).toLocaleString(
              "en-US",
              {
                maximumFractionDigits: 2,
              },
            )}`,
        },
      },
    },
    scales: {
      x: {
        title: {
          display: true,
          text: "Kabupaten/Kota",
          font: { size: 16, weight: "bold" },
        },
        ticks: { font: { size: 12 }, maxRotation: 45, minRotation: 45 },
      },
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: "Kg",
          font: { size: 16, weight: "bold" },
        },
        ticks: {
          font: { size: 14 },
          callback: (value) => `${Number(value).toLocaleString("en-US")} kg`,
        },
      },
    },
  };

  const speciesChartData = {
    labels: speciesChartItems.map((item) => item.label),
    datasets: [
      {
        label: "Nilai",
        data: speciesChartItems.map((item) => item.value),
        backgroundColor: "#075985",
        borderColor: "#075985",
        borderRadius: 4,
      },
    ],
  };

  const speciesChartOptions: ChartOptions<"bar"> = {
    plugins: {
      legend: { display: false },
      datalabels: {
        display: true,
        anchor: "end",
        align: "top",
        rotation: topLimit === "all" || topLimit === 30 ? -90 : 0,
        clamp: true,
        color: "#0f172a",
        font: { weight: "bold", size: 12 },
        formatter: (value: unknown) =>
          Number(value).toLocaleString("en-US", {
            maximumFractionDigits: 2,
          }),
      },
      tooltip: {
        callbacks: {
          label: (context) =>
            `${context.label}: ${Number(context.parsed.y).toLocaleString(
              "en-US",
              {
                maximumFractionDigits: 2,
              },
            )}`,
        },
      },
    },
    scales: {
      x: {
        title: {
          display: true,
          text: "Ikan",
          font: { size: 16, weight: "bold" },
        },
        ticks: { font: { size: 12 }, maxRotation: 45, minRotation: 45 },
      },
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: "Kg",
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
    <DataDashboard group="Tangkap Apdesk" page={landing} onLanding={setLanding}>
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
            <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-start lg:justify-between">
              <DataFilterGrid>
                <DataField wide>
                  <span>Tahun</span>
                  <select
                    value={countyYear}
                    onChange={(event) => setCountyYear(event.target.value)}
                  >
                    {years.map((year) => (
                      <option key={year}>{year}</option>
                    ))}
                  </select>
                </DataField>
                <DataField wide>
                  <span>Ikan</span>
                  <select
                    value={countyFish}
                    onChange={(event) => setCountyFish(event.target.value)}
                  >
                    {availableCountyFishOptions.map((fish) => (
                      <option key={fish}>{fish}</option>
                    ))}
                  </select>
                </DataField>
              </DataFilterGrid>
              <DataTotal title="Total Berat">
                {countyChartItems
                  .reduce((sum, item) => sum + item.value, 0)
                  .toLocaleString("en-US", {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 2,
                  })}{" "}
                kg
              </DataTotal>
            </div>
            <DataChart
              title={"Data Perikanan Tangkap per Kabupaten"}
              type="bar"
              height={480}
              className="mt-4"
              categoryWidth={42}
              data={countyChartData}
              options={countyChartOptions}
            />
            <ChartDataTable
              columns={["Kabupaten/Kota", "Berat (kg)"]}
              rows={countyChartItems.map((item) => [
                item.label,
                item.value.toLocaleString("en-US", {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 2,
                }),
              ])}
              footer={[
                "Total Berat",
                countyChartItems
                  .reduce((sum, item) => sum + item.value, 0)
                  .toLocaleString("en-US", {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 2,
                  }),
              ]}
            />
          </DataChartCard>

          <DataChartCard>
            <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-start lg:justify-between">
              <DataFilterGrid>
                <DataField wide>
                  <span>Tahun</span>
                  <select
                    value={speciesYear}
                    onChange={(event) => setSpeciesYear(event.target.value)}
                  >
                    {years.map((year) => (
                      <option key={year}>{year}</option>
                    ))}
                  </select>
                </DataField>
                <DataField wide>
                  <span>Kabupaten/Kota</span>
                  <select
                    value={speciesCounty}
                    onChange={(event) =>
                      setSpeciesCounty(
                        event.target.value as
                          | (typeof COUNTIES)[number]
                          | typeof ALL,
                      )
                    }
                  >
                    <option>{ALL}</option>
                    {countyOptions.map((county) => (
                      <option key={county}>{county}</option>
                    ))}
                  </select>
                </DataField>
                <DataField>
                  <span>Sort</span>
                  <select
                    value={sortBy}
                    onChange={(event) =>
                      setSortBy(event.target.value as "value" | "name")
                    }
                  >
                    <option value="value">By Value</option>
                    <option value="name">By Name</option>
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
                    <option value="desc">Descending</option>
                    <option value="asc">Ascending</option>
                  </select>
                </DataField>
                <DataField wide>
                  <span>Tampilkan</span>
                  <select
                    value={topLimit}
                    onChange={(event) =>
                      setTopLimit(
                        event.target.value === "all"
                          ? "all"
                          : Number(event.target.value),
                      )
                    }
                  >
                    <option value="all">Semua</option>
                    {[30, 10, 5].map((limit) => (
                      <option key={limit} value={limit}>
                        Top {limit}
                      </option>
                    ))}
                  </select>
                </DataField>
              </DataFilterGrid>
              <DataTotal title="Total Berat">
                {speciesChartItems
                  .reduce((sum, item) => sum + item.value, 0)
                  .toLocaleString("en-US", {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 2,
                  })}{" "}
                kg
              </DataTotal>
            </div>
            <DataChart
              title={"Data Perikanan Tangkap per Spesies"}
              type="bar"
              height={480}
              className="mt-4"
              categoryWidth={42}
              data={speciesChartData}
              options={speciesChartOptions}
            />
            <ChartDataTable
              columns={["Ikan", "Berat (kg)"]}
              rows={speciesChartItems.map((item) => [
                item.label,
                item.value.toLocaleString("en-US", {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 2,
                }),
              ])}
              footer={[
                "Total Berat",
                speciesChartItems
                  .reduce((sum, item) => sum + item.value, 0)
                  .toLocaleString("en-US", {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 2,
                  }),
              ]}
            />
          </DataChartCard>
        </>
      )}
    </DataDashboard>
  );
}
