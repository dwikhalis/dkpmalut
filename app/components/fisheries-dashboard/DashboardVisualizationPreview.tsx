"use client";

import { useEffect, useMemo, useState } from "react";
import BarCharts from "../Charts/BarCharts";
import { supabase } from "@/lib/supabase/supabaseClient";
import type { DashboardTab } from "@/lib/fisheries-dashboard/config";

type Props = { tab: DashboardTab; userId?: string; appearanceControls?: boolean; showStatistics?: boolean };
type RpcPayload = { options?: Record<string, Array<string | number>>; series?: Record<string, unknown>[] };
const FILTERS = [
  ["location", "Lokasi"], ["year", "Tahun"],
  ["gear", "Alat Tangkap"], ["area", "Area Penangkapan"],
  ["family", "Family"], ["species", "Species"],
] as const;

export default function DashboardVisualizationPreview({ tab, userId, appearanceControls = true, showStatistics = false }: Props) {
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [submittedFilters, setSubmittedFilters] = useState<Record<string, string> | null>(null);
  const [options, setOptions] = useState<Record<string, Array<string | number>>>({});
  const [series, setSeries] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true); const [message, setMessage] = useState("");
  const [binWidth, setBinWidth] = useState(1);
  const [submittedBinWidth, setSubmittedBinWidth] = useState<number | null>(null);
  const [chartColor, setChartColor] = useState("#0369a1"); const [showLegend, setShowLegend] = useState(true);

  const mandatoryFiltersSelected = Boolean(filters.location && filters.gear && filters.family);
  const visibleFilters = tab === "lengthfrequency"
    ? FILTERS.filter(([key]) => key !== "area")
    : FILTERS;

  useEffect(() => {
    setFilters({});
    setSubmittedFilters(null);
    setSubmittedBinWidth(null);
    setSeries([]);
  }, [tab, userId]);

  useEffect(() => {
    if (!userId) { setLoading(false); setMessage("User sumber dashboard belum tersedia."); return; }
    let active = true; setLoading(true); setMessage("");
    const requestedFilters = submittedFilters ?? {};
    const requestedBinWidth = submittedBinWidth ?? 1;
    const request = tab === "lengthfrequency"
      ? supabase.rpc("get_fisheries_length_frequency_chart", {
          p_user_id: userId, p_filters: requestedFilters,
          p_bin_width: requestedBinWidth, p_measurement: "TL",
        })
      : supabase.rpc("get_fisheries_trip_dashboard_chart", {
          p_user_id: userId, p_tab: tab, p_filters: requestedFilters,
          p_bin_width: requestedBinWidth, p_measurement: "TL",
        });
    void request.then(({ data, error }) => {
      if (!active) return;
      if (error) { setMessage(error.message); setSeries([]); }
      else { const payload = (data ?? {}) as RpcPayload; setOptions(payload.options ?? {}); setSeries(payload.series ?? []); }
      setLoading(false);
    });
    return () => { active = false; };
  }, [submittedBinWidth, submittedFilters, userId, tab]);

  useEffect(() => {
    if (!userId || !Object.values(filters).some(Boolean)) return;
    let active = true;
    const optionFilters = { ...filters, _options_only: "true" };
    const request = tab === "lengthfrequency"
      ? supabase.rpc("get_fisheries_length_frequency_chart", {
          p_user_id: userId, p_filters: optionFilters,
          p_bin_width: 1, p_measurement: "TL",
        })
      : supabase.rpc("get_fisheries_trip_dashboard_chart", {
          p_user_id: userId, p_tab: tab, p_filters: optionFilters,
          p_bin_width: 1, p_measurement: "TL",
        });
    void request.then(({ data, error }) => {
      if (!active || error) return;
      const payload = (data ?? {}) as RpcPayload;
      setOptions(payload.options ?? {});
    });
    return () => { active = false; };
  }, [filters, tab, userId]);

  const controls = <div className="grid gap-3 rounded-xl border border-stone-200 bg-stone-50 p-4 sm:grid-cols-2 lg:grid-cols-3">
    {visibleFilters.map(([key, label]) => { if (key === "species" && !filters.family) return null; const mandatory = key === "location" || key === "gear" || key === "family"; return <label key={key} className="flex flex-col gap-1 text-sm font-semibold"><span>{label}{mandatory && <span className="ml-1 text-rose-600" aria-label="wajib">*</span>}</span><select value={filters[key] ?? ""} onChange={(event) => setFilters((current) => ({ ...current, [key]: event.target.value, ...(key === "family" ? { species: "" } : {}) }))} className="rounded border bg-white px-3 py-2 font-normal"><option value="">{mandatory ? `Pilih ${label}` : "Semua"}</option>{(options[key] ?? []).map((option) => <option key={String(option)} value={String(option)}>{String(option)}</option>)}</select></label>; })}
    {appearanceControls && <label className="flex items-center gap-2 text-sm font-semibold">Warna<input type="color" value={chartColor} onChange={(event) => setChartColor(event.target.value)} /></label>}
    {appearanceControls && <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={showLegend} onChange={(event) => setShowLegend(event.target.checked)} />Tampilkan legenda</label>}
    <button type="button" disabled={!mandatoryFiltersSelected || loading} onClick={() => { setSubmittedBinWidth(binWidth); setSubmittedFilters({ ...filters }); }} className="rounded-lg bg-sky-800 px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:bg-stone-300">Tampilkan Data</button>
  </div>;

  const chart = useMemo(() => {
    if (tab === "cpue") return { labels: series.map((row) => String(row.month)), datasets: [{ label: "CPUE", values: series.map((row) => Number(row.cpue ?? 0)), backgroundColor: chartColor }], title: "CPUE Bulanan", histogram: false };
    if (tab === "totallanding") return { labels: series.map((row) => String(row.month)), datasets: [{ label: "Total Landing", values: series.map((row) => Number(row.totalKg ?? 0)), backgroundColor: chartColor }], title: "Total Landing Bulanan", histogram: false };
    const months = Array.from(new Set(series.map((row) => String(row.month)))).sort();
    if (tab === "composition") {
      const species = Array.from(new Set(series.map((row) => String(row.species))));
      return { labels: months, datasets: species.map((name) => ({ label: name, values: months.map((month) => Number(series.find((row) => row.month === month && row.species === name)?.totalKg ?? 0)) })), title: "Komposisi Tangkapan Bulanan", histogram: false };
    }
    const bins = Array.from(new Set(series.map((row) => Number(row.lower)))).sort((a, b) => a - b);
    const renderedBinWidth = submittedBinWidth ?? binWidth;
    return { labels: bins.map((lower) => `${lower}-${lower + renderedBinWidth}`), datasets: months.map((month) => ({ label: month, values: bins.map((lower) => Number(series.find((row) => row.month === month && Number(row.lower) === lower)?.frequency ?? 0)) })), title: "Frekuensi Panjang Bulanan", histogram: true };
  }, [binWidth, chartColor, series, submittedBinWidth, tab]);

  const statistics = useMemo(() => {
    const format = (value: number, maximumFractionDigits = 2) => new Intl.NumberFormat("id-ID", { maximumFractionDigits }).format(value);
    if (!series.length) return [];
    if (tab === "cpue") {
      const catchKg = series.reduce((sum, row) => sum + Number(row.catchKg ?? 0), 0);
      const trips = series.reduce((sum, row) => sum + Number(row.tripCount ?? 0), 0);
      return [
        ["Total tangkapan", `${format(catchKg)} kg`],
        ["Jumlah trip", format(trips, 0)],
        ["Rata-rata CPUE", `${format(trips ? catchKg / trips : 0)} kg/trip`],
        ["Periode", `${series.length} bulan`],
      ];
    }
    if (tab === "totallanding") {
      const values = series.map((row) => Number(row.totalKg ?? 0));
      const total = values.reduce((sum, value) => sum + value, 0);
      const peakIndex = values.indexOf(Math.max(...values));
      return [
        ["Total pendaratan", `${format(total)} kg`],
        ["Rata-rata bulanan", `${format(total / values.length)} kg`],
        ["Pendaratan tertinggi", `${format(values[peakIndex])} kg`],
        ["Bulan tertinggi", String(series[peakIndex]?.month ?? "-")],
      ];
    }
    if (tab === "composition") {
      const bySpecies = new Map<string, number>();
      series.forEach((row) => { const species = String(row.species ?? "Tidak diketahui"); bySpecies.set(species, (bySpecies.get(species) ?? 0) + Number(row.totalKg ?? 0)); });
      const ranked = Array.from(bySpecies).sort((a, b) => b[1] - a[1]);
      const total = ranked.reduce((sum, entry) => sum + entry[1], 0);
      return [
        ["Total tangkapan", `${format(total)} kg`],
        ["Jumlah spesies", format(ranked.length, 0)],
        ["Spesies dominan", ranked[0]?.[0] ?? "-"],
        ["Proporsi dominan", `${format(total ? ranked[0][1] / total * 100 : 0)}%`],
      ];
    }
    const frequencies = series.map((row) => Number(row.frequency ?? 0));
    const sampleCount = frequencies.reduce((sum, value) => sum + value, 0);
    const weightedLength = series.reduce((sum, row) => sum + ((Number(row.lower) + Number(row.upper)) / 2) * Number(row.frequency ?? 0), 0);
    const modalIndex = frequencies.indexOf(Math.max(...frequencies));
    const minimum = Math.min(...series.map((row) => Number(row.lower)));
    const maximum = Math.max(...series.map((row) => Number(row.upper)));
    return [
      ["Jumlah sampel", format(sampleCount, 0)],
      ["Rata-rata panjang", `${format(sampleCount ? weightedLength / sampleCount : 0)} cm`],
      ["Rentang panjang", `${format(minimum)}–${format(maximum)} cm`],
      ["Kelas modus", `${format(Number(series[modalIndex]?.lower))}–${format(Number(series[modalIndex]?.upper))} cm`],
    ];
  }, [series, tab]);

  return <div className="space-y-4">{controls}{tab === "lengthfrequency" && <label className="text-sm">Lebar bin <input type="number" min="0.1" step="0.1" value={binWidth} onChange={(event) => setBinWidth(Number(event.target.value))} className="ml-2 w-24 rounded border px-2 py-1" /></label>}{loading ? <p className="p-6 text-sm">Memuat data…</p> : message ? <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{message}</p> : !submittedFilters ? <p className="rounded-xl bg-sky-50 p-4 text-sm text-sky-900">Pilih Lokasi, Alat Tangkap, dan Family, lalu klik Tampilkan Data.</p> : series.length ? <><BarCharts labels={chart.labels} datasets={chart.datasets} stacked={tab === "composition"} chartTitle={chart.title} histogram={chart.histogram} showLegend={showLegend} heightClassName="h-96" />{showStatistics && <dl className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{statistics.map(([label, value]) => <div key={label} className="rounded-xl border border-stone-200 bg-stone-50 p-4"><dt className="text-xs font-semibold uppercase tracking-wide text-stone-500">{label}</dt><dd className="mt-1 text-lg font-bold text-stone-900">{value}</dd></div>)}</dl>}</> : <p className="rounded-xl bg-amber-50 p-4 text-sm">Tidak ada data untuk filter yang dipilih.</p>}</div>;
}
