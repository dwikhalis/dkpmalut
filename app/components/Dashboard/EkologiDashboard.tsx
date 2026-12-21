"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DownChevron } from "@/public/icons/iconSets";
import type { EcologyFeature, EcologyStats } from "@/lib/ekologi/regions";
import { ecologyUrl, type Ecosystem } from "@/app/datanew/routes";
import { DataDashboard } from "./DataDashboard";
import {
  areaFillOpacity,
  areaStyles,
  selectionColor,
  featureValues,
  fieldNames,
  type Selection,
} from "./ekologiDisplay";

const EkologiMap = dynamic(() => import("./EkologiMap"), {
  ssr: false,
  loading: () => (
    <div
      role="status"
      className="grid h-full place-items-center text-sm text-sky-900"
    >
      Memuat peta…
    </div>
  ),
});

const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat("id-ID", {
  style: "percent",
  maximumFractionDigits: 2,
});

function MermaidCard({ link }: { link?: string | null }) {
  const logo = (
    <Image
      src="/assets/mermaid_logo.svg"
      width={158}
      height={37}
      alt="MERMAID"
      className="h-auto w-32 min-w-0 xl:w-[158px]"
    />
  );
  const card =
    "flex min-h-16 min-w-0 items-center justify-center gap-3 rounded-xl bg-sky-800 px-3 py-3 text-xs font-semibold text-white lg:gap-4 lg:px-4 lg:text-sm";
  const action =
    "inline-flex shrink-0 items-center gap-1.5 border-l border-white/30 py-1 pl-3 lg:pl-4";
  if (!link?.startsWith("https://explore.datamermaid.org/")) {
    return (
      <div className={card}>
        {logo}
        <span className={action}>Belum tersedia</span>
      </div>
    );
  }
  return (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Buka data MERMAID di tab baru"
      className={
        card +
        " transition-colors hover:bg-sky-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-800"
      }
    >
      {logo}
      <span className={action}>
        Buka data
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 12 12 4M5 4h7v7" />
        </svg>
      </span>
    </a>
  );
}

const statColumns = {
  Lamun:
    "md:grid-cols-5 max-md:[&>div:first-child]:col-span-2 max-md:[&>div:first-child]:flex max-md:[&>div:first-child]:items-baseline max-md:[&>div:first-child]:justify-between",
  Mangrove: "sm:grid-cols-3 lg:grid-cols-6",
  "Terumbu Karang": "md:col-span-2",
};

type Props = {
  ecosystem: Ecosystem;
  regions: { label: string; value: string }[];
  kkpd: string;
  features: EcologyFeature[];
  surveys: EcologyStats[];
  offline: boolean;
};

export default function EkologiDashboard({
  ecosystem,
  regions,
  kkpd,
  features,
  surveys,
  offline,
}: Props) {
  const router = useRouter();
  const reef = ecosystem === "Terumbu Karang";
  const area = areaStyles[ecosystem];
  const name = ecosystem.toLowerCase();
  const [pending, startTransition] = useTransition();
  const yearId = useId();
  const [selectedYear, setSelectedYear] = useState<string>();
  const stats =
    surveys.find((row) => (row.Tahun ?? "") === selectedYear) ?? surveys[0];
  const [selection, select] = useState<Selection>(null);
  const [overview, setOverview] = useState(0);
  const viewport = useRef<HTMLDivElement>(null);
  const selectedRow = useRef<HTMLTableRowElement>(null);

  useEffect(() => {
    const panel = viewport.current;
    const row = selectedRow.current;
    if (!selection?.point || !panel || !row) return;
    // Only scroll the table, so the map and its pinned popup stay in view.
    const delta =
      row.getBoundingClientRect().top - panel.getBoundingClientRect().top;
    panel.scrollTop += delta - (panel.clientHeight - row.offsetHeight) / 2;
  }, [selection]);

  const indicators: [string, string | number][] = [
    [
      "Luas Kawasan (ha)",
      stats?.Luas == null ? "—" : number.format(stats.Luas),
    ],
  ];
  if (!reef) {
    indicators.push(
      ["Jumlah Jenis", stats?.["Jumlah Jenis"] ?? "—"],
      [
        "Tutupan (%)",
        stats?.Tutupan == null ? "—" : percent.format(stats.Tutupan),
      ],
    );
    if (ecosystem === "Mangrove") {
      indicators.push([
        "Kerapatan",
        stats?.Kerapatan == null ? "—" : number.format(stats.Kerapatan),
      ]);
    }
    indicators.push(["Kondisi", stats?.Kondisi || "—"]);
  }

  return (
    <DataDashboard
      group="Ekologi"
      page={ecosystem}
      adminFilters={{ Tahun: stats?.Tahun ?? "" }}
      region={kkpd}
      regions={regions}
      regionPending={pending}
      onRegion={(next) =>
        startTransition(() =>
          router.replace(ecologyUrl(ecosystem, next), { scroll: false }),
        )
      }
    >
      <section aria-label={"Statistik " + name} aria-busy={pending}>
        <p
          aria-live="polite"
          className="mb-2 text-xs font-medium text-stone-600 empty:mb-0 sm:text-sm"
        >
          {pending
            ? "Memuat data KKPD…"
            : !stats
              ? "Data survei belum tersedia untuk " + kkpd + "."
              : offline && "Salinan CSV"}
        </p>
        <div
          className={reef ? "grid gap-2 sm:gap-3 md:grid-cols-3" : undefined}
        >
          <dl
            className={`grid grid-cols-2 gap-2 sm:gap-3 ${statColumns[ecosystem]}`}
          >
            <div className="relative min-w-0 rounded-xl border border-stone-200 bg-stone-50 p-2 focus-within:ring-2 focus-within:ring-sky-700 has-[:enabled]:hover:border-sky-600 min-[360px]:p-3 lg:p-4">
              <dt className="text-xs font-semibold text-stone-600 sm:uppercase sm:tracking-wide">
                <label htmlFor={yearId}>Tahun Survey</label>
              </dt>
              <dd className="mt-1 flex min-w-0 items-center justify-between gap-2 text-base font-bold text-sky-950 tabular-nums [overflow-wrap:anywhere] sm:text-lg lg:text-xl">
                <span aria-hidden="true">
                  {stats ? stats.Tahun || "Tanpa tahun" : "—"}
                </span>
                {stats && (
                  <DownChevron aria-hidden="true" className="size-5 shrink-0" />
                )}
                <span className="absolute inset-0 overflow-hidden rounded-xl opacity-0">
                  <select
                    id={yearId}
                    className="h-full w-full cursor-pointer"
                    value={stats?.Tahun ?? ""}
                    disabled={pending || surveys.length === 0}
                    onChange={(event) => setSelectedYear(event.target.value)}
                  >
                    {!surveys.length && <option value="">—</option>}
                    {surveys.map((survey) => (
                      <option
                        key={survey.Tahun ?? ""}
                        value={survey.Tahun ?? ""}
                      >
                        {survey.Tahun || "Tanpa tahun"}
                      </option>
                    ))}
                  </select>
                </span>
              </dd>
            </div>
            {indicators.map(([label, value]) => (
              <div
                key={label}
                className="min-w-0 rounded-xl border border-stone-200 bg-stone-50 p-2 min-[360px]:p-3 lg:p-4"
              >
                <dt className="text-xs font-semibold text-stone-600 sm:uppercase sm:tracking-wide">
                  {label}
                </dt>
                <dd className="mt-1 text-base font-bold text-sky-950 tabular-nums [overflow-wrap:anywhere] sm:text-lg lg:text-xl">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          {reef && <MermaidCard link={stats?.Link} />}
        </div>
      </section>
      {!features.length ? (
        <p
          role="status"
          className="mt-4 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950"
        >
          Peta dan tabel area {name} belum tersedia untuk {kkpd}.
        </p>
      ) : (
        <>
          <section aria-label={"Peta sebaran " + name} className="mt-4 sm:mt-6">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h2 className="text-base font-semibold text-stone-950 sm:text-lg">
                Sebaran {ecosystem}
              </h2>
              <button
                type="button"
                onClick={() => {
                  select(null);
                  setOverview((current) => current + 1);
                }}
                className="min-h-11 rounded-lg border border-sky-800 px-3 text-xs font-semibold text-sky-900 hover:bg-sky-50 sm:text-sm"
              >
                Lihat semua
              </button>
            </div>
            <div className="relative isolate h-[clamp(21rem,54dvh,36rem)] w-full overflow-hidden rounded-xl border border-stone-200 bg-sky-50">
              <EkologiMap
                ecosystem={ecosystem}
                features={features}
                selection={selection}
                onSelect={select}
                overview={overview}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-700 sm:text-sm">
              <span className="flex items-center gap-1.5">
                <svg aria-hidden="true" className="size-3" viewBox="0 0 12 12">
                  <rect
                    x="0.5"
                    y="0.5"
                    width="11"
                    height="11"
                    rx="2"
                    stroke={area.stroke}
                    fill={area.fill}
                    fillOpacity={areaFillOpacity}
                  />
                </svg>
                {area.label}
              </span>
              <span className="flex items-center gap-1.5">
                <i
                  className="h-1 w-4 rounded-full"
                  style={{ backgroundColor: selectionColor }}
                />
                Area terpilih
              </span>
            </div>
          </section>
          <section className="mt-5">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-stone-950 sm:text-lg">
                Data Area {ecosystem}
              </h2>
              <span
                aria-live="polite"
                className="text-xs text-stone-600 sm:text-sm"
              >
                {selection
                  ? "Area " + (selection.index + 1) + " dari " + features.length
                  : features.length + " area"}
              </span>
            </div>
            <p className="mb-3 text-xs text-stone-600 sm:text-sm">
              Pilih area di peta atau tabel untuk melihat detailnya.
            </p>
            <div
              ref={viewport}
              role="region"
              aria-label={"Tabel area " + name}
              tabIndex={0}
              className="max-h-[min(23rem,52dvh)] overflow-auto overscroll-contain rounded-xl border border-stone-200"
            >
              <table className="w-full min-w-[29rem] border-separate border-spacing-0 text-left text-xs text-stone-800 tabular-nums sm:text-sm [&_th]:border-b [&_th]:border-stone-200 [&_th]:py-3 [&_td]:border-b [&_td]:border-stone-100 [&_td]:px-2 sm:[&_td]:px-4">
                <thead className="sticky top-0 z-10 bg-stone-100 text-stone-950">
                  <tr>
                    {fieldNames.map((field) => (
                      <th key={field} scope="col" className="px-2 sm:px-4">
                        {field}
                      </th>
                    ))}
                    <th
                      scope="col"
                      className="sticky right-0 bg-stone-100 text-center"
                    >
                      Pilih
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {features.map((feature, index) => {
                    const checked = selection?.index === index;
                    return (
                      <tr
                        key={index}
                        ref={checked ? selectedRow : null}
                        style={
                          checked
                            ? { backgroundColor: selectionColor }
                            : undefined
                        }
                        className="bg-white hover:bg-sky-50"
                      >
                        {featureValues(feature).map((value, i) => (
                          <td
                            key={fieldNames[i]}
                            className={i === 1 ? "whitespace-nowrap" : ""}
                          >
                            {value}
                          </td>
                        ))}
                        <td className="sticky right-0 w-14 bg-inherit">
                          <label className="flex min-h-11 cursor-pointer items-center justify-center">
                            <input
                              type="radio"
                              name={name + "-area"}
                              className="size-4 accent-sky-900"
                              aria-label={
                                "Pilih area " + (index + 1) + ", " + kkpd
                              }
                              checked={checked}
                              onChange={() => select({ index })}
                              onClick={() => {
                                if (checked) select({ index });
                              }}
                            />
                          </label>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </DataDashboard>
  );
}
