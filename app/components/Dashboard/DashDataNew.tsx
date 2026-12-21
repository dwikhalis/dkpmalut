"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  apdesk,
  budidaya,
  kakap,
  rantaiDingin,
  sosek,
  explorerBase,
  ecologyUrl,
  ekologi,
  type Ecosystem,
} from "@/app/datanew/routes";
import AccordionToggleIcon from "../AccordionToggleIcon";
import SpinnerLoading from "../SpinnerLoading";
import { supabase } from "@/lib/supabase/supabaseClient";

type CategoryId = "perikanan" | "social-ekonomi" | "ekologi";

const categories: { id: CategoryId; title: string }[] = [
  { id: "perikanan", title: "Perikanan" },
  { id: "social-ekonomi", title: "Sosial Ekonomi" },
  { id: "ekologi", title: "Ekologi" },
];

function DatasetButton({
  label,
  href,
  disabled = false,
}: {
  label: string;
  href: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      aria-busy={pending}
      disabled={disabled || pending}
      onClick={() => startTransition(() => router.push(href))}
      className={`flex w-full items-center justify-between gap-2 rounded-md border-l-2 px-3 py-2 text-left text-sm shadow-sm enabled:hover:bg-sky-50 ${
        pending
          ? "cursor-wait border-sky-800 bg-sky-50 text-sky-900"
          : "border-sky-700 bg-white text-stone-800 disabled:cursor-not-allowed disabled:border-stone-300 disabled:text-stone-500"
      }`}
    >
      <span>{label}</span>
      {pending && (
        <span className="size-5 shrink-0 text-sky-800" role="status">
          <SpinnerLoading size="sm" color="current" />
          <span className="sr-only">Memuat {label}…</span>
        </span>
      )}
    </button>
  );
}

function KkpdPanel({
  title,
  regions,
  selected,
  onChange,
  children,
}: {
  title: string;
  regions: { label: string; value: string }[];
  selected: string;
  onChange: (region: string) => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-stone-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 rounded-t-lg border-b border-stone-200 bg-stone-50 px-3 py-2 text-left"
      >
        <span className="min-w-0 flex-1 text-sm font-semibold text-stone-950">
          {title}
        </span>
        <AccordionToggleIcon open={open} size="sm" />
      </button>
      {open && (
        <div className="space-y-3 p-2 sm:p-3">
          <label className="flex flex-col gap-1 text-xs font-medium sm:flex-row sm:items-center sm:gap-2 text-stone-700">
            KKPD
            <select
              value={selected}
              disabled={!regions.length}
              onChange={(event) => onChange(event.target.value)}
              className="min-w-0 flex-1 text-sm text-stone-950"
            >
              {regions.map(({ label, value }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div className="space-y-1 [&_button[aria-busy=false]]:bg-stone-50">
            {children}
          </div>
        </div>
      )}
    </div>
  );
}

export default function DashDataNew() {
  const [openCategory, setOpenCategory] = useState<CategoryId | null>(null);
  const [ecologyRegions, setEcologyRegions] = useState<
    { label: string; value: string }[]
  >([]);
  const [ecologyKkpd, setEcologyKkpd] = useState("");
  const [ecologyError, setEcologyError] = useState(false);
  const [sosEkKkpds, setSosEkKkpds] = useState<string[]>([]);
  const [selectedSosEkKkpd, setSelectedSosEkKkpd] = useState("");
  const [perikananSubwpps, setPerikananSubwpps] = useState<string[]>([]);
  const [selectedPerikananSubwpp, setSelectedPerikananSubwpp] = useState("");
  const [openPerikananCommodity, setOpenPerikananCommodity] = useState("");
  const [openApdesk, setOpenApdesk] = useState(false);
  const [openBudidaya, setOpenBudidaya] = useState(false);
  const [openRantaiDingin, setOpenRantaiDingin] = useState(false);

  useEffect(() => {
    if (openCategory !== "ekologi" || ecologyRegions.length) return;
    const controller = new AbortController();
    async function loadRegions() {
      setEcologyError(false);
      try {
        const response = await fetch("/api/ekologi/kkpd", {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("KKPD");
        const options = await response.json();
        if (!options.length) throw new Error("KKPD");
        setEcologyRegions(options);
        setEcologyKkpd(options[0].value);
      } catch {
        if (!controller.signal.aborted) setEcologyError(true);
      }
    }
    void loadRegions();
    return () => controller.abort();
  }, [openCategory, ecologyRegions.length]);

  useEffect(() => {
    let active = true;
    const fetchKkpds = async () => {
      const { data } = await supabase.from("sosek_pekerjaan").select("KKPD");
      if (!active) return;
      const options = Array.from(
        new Set(
          (data ?? [])
            .map((row) => String(row.KKPD ?? "").trim())
            .filter((value) => value !== ""),
        ),
      ).sort((a, b) => a.localeCompare(b));
      if (options.length > 0) setSosEkKkpds(options);
      const defaultKkpd =
        options.find(
          (option) =>
            option.localeCompare("Gurici", undefined, {
              sensitivity: "base",
            }) === 0,
        ) ??
        options[0] ??
        "";
      setSelectedSosEkKkpd((current) =>
        options.includes(current) ? current : defaultKkpd,
      );
    };
    void fetchKkpds();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const fetchSubwpps = async () => {
      const { data } = await supabase.from("perikanan_catch").select("Subwpp");
      if (!active) return;
      const options = Array.from(
        new Set(
          (data ?? [])
            .map((row) => String(row.Subwpp ?? "").trim())
            .filter((value) => value !== ""),
        ),
      ).sort((a, b) => a.localeCompare(b));
      setPerikananSubwpps(options);
      setSelectedPerikananSubwpp((current) =>
        options.includes(current) ? current : (options[0] ?? ""),
      );
    };
    void fetchSubwpps();
    return () => {
      active = false;
    };
  }, []);

  const toggleCategory = (id: CategoryId) => {
    if (openCategory === id) {
      setOpenCategory(null);
      return;
    }

    setOpenCategory(id);
  };

  return (
    <section
      data-explorer
      className="@container w-full min-w-0 [&_button]:min-h-11"
    >
      <div className="rounded-xl border border-stone-200 bg-white p-2 shadow-md min-[360px]:p-3 sm:rounded-2xl sm:p-4 lg:p-6">
        <h1 className="text-lg font-semibold text-stone-950 sm:text-xl">
          Data
        </h1>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:mt-5 sm:gap-3 @min-[56rem]:grid-cols-3">
          {categories.map((category) => {
            const isOpen = openCategory === category.id;

            return (
              <div key={category.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => toggleCategory(category.id)}
                  aria-expanded={isOpen}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 sm:px-4 sm:py-3 text-left text-sm font-semibold shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    isOpen
                      ? "bg-sky-800 text-white"
                      : "border border-sky-800 bg-white text-sky-900 hover:bg-sky-50"
                  }`}
                >
                  <span>{category.title}</span>
                  <AccordionToggleIcon open={isOpen} size="sm" />
                </button>

                {isOpen && (
                  <div className="mt-2 space-y-2 sm:mt-3 sm:space-y-3">
                    {category.id === "perikanan" ? (
                      <div className="space-y-3">
                        <div className="rounded-lg border border-stone-200 bg-white shadow-sm">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenBudidaya((current) => !current)
                            }
                            aria-expanded={openBudidaya}
                            className="flex w-full items-center gap-2 rounded-t-lg border-b border-stone-200 bg-stone-50 px-3 py-2 text-left"
                          >
                            <span className="min-w-0 flex-1 text-sm font-semibold text-stone-950">
                              Data Perikanan Budidaya
                            </span>
                            <AccordionToggleIcon
                              open={openBudidaya}
                              size="sm"
                            />
                          </button>
                          {openBudidaya && (
                            <div className="space-y-1 p-2 sm:p-3">
                              {Object.entries(budidaya).map(
                                ([label, routeName]) => (
                                  <DatasetButton
                                    key={routeName}
                                    label={label}
                                    href={explorerBase + routeName}
                                  />
                                ),
                              )}
                            </div>
                          )}
                        </div>
                        <div className="rounded-lg border border-stone-200 bg-white shadow-sm">
                          <button
                            type="button"
                            onClick={() => setOpenApdesk((current) => !current)}
                            aria-expanded={openApdesk}
                            className="flex w-full items-center gap-2 rounded-t-lg border-b border-stone-200 bg-stone-50 px-3 py-2 text-left"
                          >
                            <span className="min-w-0 flex-1 text-sm font-semibold text-stone-950">
                              Data Perikanan Tangkap Apdesk
                            </span>
                            <AccordionToggleIcon open={openApdesk} size="sm" />
                          </button>
                          {openApdesk && (
                            <div className="space-y-1 p-2 sm:p-3">
                              {Object.entries(apdesk).map(
                                ([label, routeName]) => (
                                  <DatasetButton
                                    key={routeName}
                                    label={label}
                                    href={`${explorerBase}${routeName}?landing=${encodeURIComponent(label)}`}
                                  />
                                ),
                              )}
                            </div>
                          )}
                        </div>
                        <div className="rounded-lg border border-stone-200 bg-white shadow-sm">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenPerikananCommodity((current) =>
                                current === "Kakap Kerapu"
                                  ? ""
                                  : "Kakap Kerapu",
                              )
                            }
                            aria-expanded={
                              openPerikananCommodity === "Kakap Kerapu"
                            }
                            aria-label="Buka atau tutup dataset Kakap Kerapu"
                            className="flex w-full items-center gap-2 rounded-t-lg border-b border-stone-200 bg-stone-50 px-3 py-2 text-left"
                          >
                            <span className="min-w-0 flex-1 text-sm font-semibold text-stone-950">
                              Kakap Kerapu
                            </span>
                            <AccordionToggleIcon
                              open={openPerikananCommodity === "Kakap Kerapu"}
                              size="sm"
                            />
                          </button>
                          {openPerikananCommodity === "Kakap Kerapu" && (
                            <div className="space-y-3 p-2 sm:p-3">
                              <label className="flex flex-col gap-1 text-xs font-medium sm:flex-row sm:items-center sm:gap-2 text-stone-700">
                                Subwpp
                                <select
                                  value={selectedPerikananSubwpp}
                                  onChange={(event) =>
                                    setSelectedPerikananSubwpp(
                                      event.target.value,
                                    )
                                  }
                                  className="min-w-0 flex-1 rounded-md border border-stone-300 bg-white px-2 py-1.5 text-sm text-stone-950"
                                >
                                  {perikananSubwpps.map((subwpp) => (
                                    <option key={subwpp} value={subwpp}>
                                      {subwpp}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <div className="space-y-1">
                                {Object.entries(kakap).map(
                                  ([label, routeName]) => (
                                    <DatasetButton
                                      key={routeName}
                                      label={label}
                                      href={`${explorerBase}${routeName}?subwpp=${encodeURIComponent(selectedPerikananSubwpp)}`}
                                    />
                                  ),
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                        <div className="rounded-lg border border-stone-200 bg-white shadow-sm">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenRantaiDingin((current) => !current)
                            }
                            aria-expanded={openRantaiDingin}
                            className="flex w-full items-center gap-2 rounded-t-lg border-b border-stone-200 bg-stone-50 px-3 py-2 text-left"
                          >
                            <span className="min-w-0 flex-1 text-sm font-semibold text-stone-950">
                              Rantai Dingin
                            </span>
                            <AccordionToggleIcon
                              open={openRantaiDingin}
                              size="sm"
                            />
                          </button>
                          {openRantaiDingin && (
                            <div className="p-2 sm:p-3">
                              <DatasetButton
                                label="Peta Rantai Dingin"
                                href={explorerBase + rantaiDingin}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    ) : category.id === "social-ekonomi" ? (
                      <KkpdPanel
                        title="Data Sosek Dalam KKPD"
                        regions={sosEkKkpds.map((value) => ({
                          value,
                          label: value,
                        }))}
                        selected={selectedSosEkKkpd}
                        onChange={setSelectedSosEkKkpd}
                      >
                        {Object.entries(sosek).map(([label, routeName]) => (
                          <DatasetButton
                            key={routeName}
                            label={label}
                            href={`${explorerBase}${routeName}?kkpd=${encodeURIComponent(selectedSosEkKkpd)}`}
                          />
                        ))}
                      </KkpdPanel>
                    ) : (
                      <KkpdPanel
                        title="Data Ekologi KKPD"
                        regions={ecologyRegions}
                        selected={ecologyKkpd}
                        onChange={setEcologyKkpd}
                      >
                        {!ecologyRegions.length && (
                          <p role="status" className="text-xs text-stone-600">
                            {ecologyError
                              ? "Gagal memuat KKPD. Buka kembali Ekologi untuk mencoba lagi."
                              : "Memuat KKPD…"}
                          </p>
                        )}
                        {(Object.keys(ekologi) as Ecosystem[]).map((page) => (
                          <DatasetButton
                            key={page}
                            label={page}
                            disabled={!ecologyKkpd}
                            href={ecologyUrl(page, ecologyKkpd)}
                          />
                        ))}
                      </KkpdPanel>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
