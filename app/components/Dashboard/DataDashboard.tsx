"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LeftChevron } from "@/public/icons/iconSets";

import {
  apdesk,
  budidaya,
  ekologi,
  kakap,
  rantaiDingin,
  sosek,
  explorerBase,
} from "@/app/datanew/routes";

const fisheries = {
  "Kakap Kerapu": kakap.Catch,
  "Tangkap Apdesk": apdesk.Pelabuhan + "?landing=Pelabuhan",
  Budidaya: budidaya.Pembudidaya,
  "Rantai Dingin": rantaiDingin,
};
const pages = {
  "Kakap Kerapu": kakap,
  "Tangkap Apdesk": apdesk,
  Budidaya: budidaya,
  "Sosial Ekonomi": sosek,
  Ekologi: ekologi,
};

type Region = {
  region: string;
  regions: (string | { label: string; value: string })[];
  regionPending?: boolean;
  onRegion: (value: string) => void;
};
type Navigation =
  | { group: "Rantai Dingin" }
  | ({ group: "Kakap Kerapu"; page: keyof typeof kakap } & Region)
  | ({ group: "Sosial Ekonomi"; page: keyof typeof sosek } & Region)
  | ({ group: "Ekologi"; page: keyof typeof ekologi } & Region)
  | { group: "Budidaya"; page: keyof typeof budidaya }
  | {
      group: "Tangkap Apdesk";
      page: keyof typeof apdesk;
      onLanding: (value: keyof typeof apdesk) => void;
    };

function DataDashboardControls(props: Navigation) {
  const router = useRouter();
  const usesKkpd =
    props.group === "Sosial Ekonomi" || props.group === "Ekologi";
  const routes: Record<string, string> =
    "page" in props ? pages[props.group] : {};

  function changePage(value: string) {
    const url = explorerBase + routes[value];
    if (props.group === "Tangkap Apdesk") {
      if (value !== "Pelabuhan" && value !== "Non-pelabuhan") return;
      props.onLanding(value);
      router.replace(url + "?landing=" + encodeURIComponent(value));
    } else if ("region" in props) {
      router.push(
        url +
          (usesKkpd ? "?kkpd=" : "?subwpp=") +
          encodeURIComponent(props.region),
      );
    } else {
      router.push(url);
    }
  }

  return (
    <div className="grid min-w-0 gap-2 min-[480px]:grid-cols-2 md:grid-flow-col md:auto-cols-fr md:grid-cols-none lg:flex lg:flex-wrap lg:items-center lg:before:content-['–'] lg:[&>label+label]:before:content-['–'] [&>label]:flex [&>label]:min-w-0 [&>label]:flex-col [&>label]:gap-1 [&>label]:text-xs [&>label]:font-medium [&>label]:text-stone-700 lg:[&>label]:flex-row lg:[&>label]:items-center lg:[&>label]:gap-2 lg:[&_span]:sr-only">
      {!usesKkpd && (
        <label
          className={
            props.group === "Kakap Kerapu"
              ? "min-[480px]:col-span-2 md:col-auto"
              : ""
          }
        >
          <span>Dataset Perikanan</span>
          <select
            value={props.group}
            onChange={(event) =>
              router.push(
                explorerBase +
                  fisheries[event.target.value as keyof typeof fisheries],
              )
            }
          >
            {Object.keys(fisheries).map((label) => (
              <option key={label}>{label}</option>
            ))}
          </select>
        </label>
      )}
      {"region" in props && (
        <label>
          <span>{usesKkpd ? "KKPD" : "Subwpp"}</span>
          <select
            value={props.region}
            disabled={props.regionPending}
            onChange={(event) => props.onRegion(event.target.value)}
          >
            {props.regions.map((region) => {
              const { label, value } =
                typeof region === "string"
                  ? { label: region, value: region }
                  : region;
              return (
                <option key={value} value={value}>
                  {label}
                </option>
              );
            })}
          </select>
        </label>
      )}
      {"page" in props && (
        <label>
          <span>
            {props.group === "Tangkap Apdesk"
              ? "Lokasi pendaratan"
              : "Visualisasi"}
          </span>
          <select
            value={props.page}
            onChange={(event) => changePage(event.target.value)}
          >
            {Object.keys(routes).map((label) => (
              <option key={label}>{label}</option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

export function DataDashboard({
  children,
  ...navigation
}: Navigation & { children: ReactNode }) {
  const router = useRouter();
  const title = navigation.group in fisheries ? "Perikanan" : navigation.group;
  return (
    <section
      data-explorer
      className="min-w-0 w-full rounded-xl border border-stone-200 bg-white p-2 shadow-md min-[360px]:p-3 sm:rounded-2xl sm:p-4 lg:p-6"
    >
      <header className="mb-4 flex min-w-0 flex-col gap-3 border-b border-stone-200 pb-4 lg:mb-5 lg:flex-row lg:flex-wrap lg:items-center lg:border-0 lg:pb-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/#data-explorer")}
            aria-label="Kembali ke Data"
            className="grid size-11 shrink-0 place-items-center rounded-lg border border-sky-800 bg-white text-sky-900 hover:bg-sky-50 lg:h-10"
          >
            <LeftChevron className="size-5" />
          </button>
          <h1 className="text-base font-semibold text-stone-950 min-[360px]:text-lg lg:text-xl">
            {title}
          </h1>
        </div>
        <DataDashboardControls {...navigation} />
      </header>
      {children}
    </section>
  );
}

export function DataFilterGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-w-0 grid-cols-2 gap-2 min-[480px]:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))] sm:gap-3 lg:flex lg:flex-wrap lg:items-end">
      {children}
    </div>
  );
}

export function DataField({
  children,
  wide = false,
}: {
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <label
      className={`flex min-w-0 max-w-full flex-col gap-1 text-xs font-medium text-stone-700 sm:text-sm ${wide ? "col-span-full min-[480px]:col-auto" : ""}`}
    >
      {children}
    </label>
  );
}

export function DataChartCard({ children }: { children: ReactNode }) {
  return (
    <div className="mt-4 min-w-0 rounded-xl border border-stone-200 p-1.5 min-[360px]:p-2.5 sm:mt-6 sm:p-4">
      {children}
    </div>
  );
}

export function DataTotal({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 max-w-full rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 sm:px-4 sm:py-3 sm:text-right">
      <div className="text-xs font-semibold uppercase tracking-wide text-sky-900">
        {title}
      </div>
      <div className="mt-1 text-base font-bold text-sky-950 tabular-nums [overflow-wrap:anywhere] sm:text-lg">
        {children}
      </div>
    </div>
  );
}
