"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  apdesk,
  budidaya,
  kakap,
  sosek,
  explorerBase,
} from "@/app/datanew/routes";
import AccordionToggleIcon from "../AccordionToggleIcon";
import { supabase } from "@/lib/supabase/supabaseClient";

type CategoryId = "perikanan" | "social-ekonomi" | "ekologi";

const categories: Array<{
  id: CategoryId;
  number: string;
  title: string;
  subcategories: Array<{
    number: string;
    title: string;
    items: Array<{ number: string; title: string }>;
  }>;
}> = [
  {
    id: "perikanan",
    number: "1",
    title: "Perikanan",
    subcategories: [],
  },
  {
    id: "social-ekonomi",
    number: "2",
    title: "Sosial Ekonomi",
    subcategories: [],
  },
  {
    id: "ekologi",
    number: "3",
    title: "Ekologi",
    subcategories: [
      {
        number: "3.1",
        title: "Mare",
        items: [
          { number: "3.1.1", title: "Mangrove" },
          { number: "3.1.2", title: "Terumbu Karang" },
          { number: "3.1.3", title: "Lamun" },
        ],
      },
    ],
  },
];

export default function DashDataNew() {
  const router = useRouter();
  const [openCategory, setOpenCategory] = useState<CategoryId | null>(null);
  const [openSubcategory, setOpenSubcategory] = useState<string | null>(null);
  const [sosEkKkpds, setSosEkKkpds] = useState<string[]>([]);
  const [selectedSosEkKkpd, setSelectedSosEkKkpd] = useState("");
  const [perikananSubwpps, setPerikananSubwpps] = useState<string[]>([]);
  const [selectedPerikananSubwpp, setSelectedPerikananSubwpp] = useState("");
  const [openPerikananCommodity, setOpenPerikananCommodity] = useState("");
  const [openApdesk, setOpenApdesk] = useState(false);
  const [openBudidaya, setOpenBudidaya] = useState(false);
  const [openSosekKkpd, setOpenSosekKkpd] = useState(false);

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
      setOpenSubcategory(null);
      return;
    }

    setOpenCategory(id);
    setOpenSubcategory(null);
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
                                  <button
                                    key={routeName}
                                    type="button"
                                    onClick={() =>
                                      router.push(`${explorerBase}${routeName}`)
                                    }
                                    className="block w-full rounded-md border-l-2 border-sky-700 bg-white px-3 py-2 text-left text-sm text-stone-800 shadow-sm hover:bg-sky-50"
                                  >
                                    {label}
                                  </button>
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
                                  <button
                                    key={routeName}
                                    type="button"
                                    onClick={() =>
                                      router.push(
                                        `${explorerBase}${routeName}?landing=${encodeURIComponent(label)}`,
                                      )
                                    }
                                    className="block w-full rounded-md border-l-2 border-sky-700 bg-white px-3 py-2 text-left text-sm text-stone-800 shadow-sm hover:bg-sky-50"
                                  >
                                    {label}
                                  </button>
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
                                    <button
                                      key={routeName}
                                      type="button"
                                      onClick={() =>
                                        router.push(
                                          explorerBase +
                                            routeName +
                                            "?subwpp=" +
                                            encodeURIComponent(
                                              selectedPerikananSubwpp,
                                            ),
                                        )
                                      }
                                      className="block w-full rounded-md border-l-2 border-sky-700 bg-white px-3 py-2 text-left text-sm text-stone-800 shadow-sm hover:bg-sky-50"
                                    >
                                      {label}
                                    </button>
                                  ),
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : category.id === "social-ekonomi" ? (
                      <div className="rounded-lg border border-stone-200 bg-white shadow-sm">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenSosekKkpd((current) => !current)
                          }
                          aria-expanded={openSosekKkpd}
                          className="flex w-full items-center gap-2 rounded-t-lg border-b border-stone-200 bg-stone-50 px-3 py-2 text-left"
                        >
                          <span className="min-w-0 flex-1 text-sm font-semibold text-stone-950">
                            Data Sosek Dalam KKPD
                          </span>
                          <AccordionToggleIcon open={openSosekKkpd} size="sm" />
                        </button>
                        {openSosekKkpd && (
                          <div className="space-y-3 p-2 sm:p-3">
                            <label className="flex flex-col gap-1 text-xs font-medium sm:flex-row sm:items-center sm:gap-2 text-stone-700">
                              KKPD
                              <select
                                value={selectedSosEkKkpd}
                                onChange={(event) =>
                                  setSelectedSosEkKkpd(event.target.value)
                                }
                                className="min-w-0 flex-1 rounded-md border border-stone-300 bg-white px-2 py-1.5 text-sm text-stone-950"
                              >
                                {sosEkKkpds.map((kkpd) => (
                                  <option key={kkpd} value={kkpd}>
                                    {kkpd}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <div className="space-y-1">
                              {Object.entries(sosek).map(
                                ([label, routeName]) => (
                                  <button
                                    key={routeName}
                                    type="button"
                                    onClick={() =>
                                      router.push(
                                        explorerBase +
                                          routeName +
                                          "?kkpd=" +
                                          encodeURIComponent(selectedSosEkKkpd),
                                      )
                                    }
                                    className="block w-full rounded-md border-l-2 border-sky-700 bg-stone-50 px-3 py-2 text-left text-sm text-stone-800 shadow-sm hover:bg-sky-50"
                                  >
                                    {label}
                                  </button>
                                ),
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      category.subcategories.map((subcategory) => {
                        const subcategoryKey = `${category.id}:${subcategory.number}`;
                        const isSubcategoryOpen =
                          openSubcategory === subcategoryKey;

                        return (
                          <div
                            key={subcategoryKey}
                            className="rounded-lg border border-stone-200 bg-stone-50 p-2"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setOpenSubcategory(
                                  isSubcategoryOpen ? null : subcategoryKey,
                                )
                              }
                              aria-expanded={isSubcategoryOpen}
                              className="flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm font-semibold text-stone-900 hover:bg-stone-100"
                            >
                              <span>{subcategory.title}</span>
                              <AccordionToggleIcon
                                open={isSubcategoryOpen}
                                size="sm"
                              />
                            </button>

                            {isSubcategoryOpen && (
                              <div className="mt-2 space-y-1 pl-3">
                                {subcategory.items.map((item) => (
                                  <button
                                    key={item.number}
                                    type="button"
                                    onClick={() => {}}
                                    className="block w-full rounded-md border-l-2 border-sky-700 bg-white px-3 py-2 text-left text-sm text-stone-800 shadow-sm hover:bg-sky-50"
                                  >
                                    {item.title}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })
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
