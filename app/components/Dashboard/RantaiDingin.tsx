"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { FiCheck, FiMapPin, FiMaximize2, FiX } from "react-icons/fi";
import {
  businessTypes,
  facilities,
  matches,
  type Business,
  type Facility,
  type MappedSite,
  type Site,
} from "@/lib/fisheries-dashboard/rantaiDingin";

const SiteMap = dynamic(() => import("./RantaiDinginMap"), {
  ssr: false,
  loading: () => (
    <p
      role="status"
      className="grid h-full place-items-center text-sm text-sky-900"
    >
      Memuat peta…
    </p>
  ),
});
const types = Object.keys(businessTypes) as Business[];
const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 4 });
const capacity = (value?: string) =>
  value ? number.format(Number(value)) : "—";
function toggle<T>(options: T[], value: T) {
  return options.includes(value)
    ? options.filter((option) => option !== value)
    : [...options, value];
}

function LegendPin({
  label,
  pin,
  active,
  onClick,
}: {
  label: string;
  pin: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className="relative flex min-h-11 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2 text-xs font-medium whitespace-nowrap text-stone-800 shadow-sm hover:border-sky-600 aria-pressed:border-sky-800 aria-pressed:bg-sky-800 aria-pressed:text-white lg:max-xl:gap-1 lg:max-xl:px-1.5 xl:text-sm"
    >
      <Image
        unoptimized
        src={pin}
        alt=""
        width={28}
        height={28}
        className="size-7 rounded-full bg-white lg:max-xl:size-6"
      />
      {label}
      {active && (
        <FiCheck
          aria-hidden
          className="absolute -top-1.5 -right-1 size-4 rounded-full bg-sky-800 p-0.5 ring-2 ring-white"
        />
      )}
    </button>
  );
}

function recordedUnits(sites: Site[], key: Facility) {
  let total: number | null = null;
  for (const site of sites) {
    const units = site.equipment[key]?.units;
    if (!units) continue;
    const count = Number(units);
    if (Number.isInteger(count) && count >= 0) total = (total ?? 0) + count;
  }
  return total === null ? "—" : number.format(total);
}

function Summary({ sites }: { sites: Site[] }) {
  return (
    <div className="flex flex-col gap-4">
      <h3 className="font-semibold text-stone-950">
        Fasilitas Rantai Dingin Maluku Utara
      </h3>
      <dl
        aria-label="Lokasi per tipe"
        className="grid grid-cols-2 divide-x divide-sky-200 rounded-lg bg-sky-50 py-3 text-sky-950"
      >
        {types.map((type) => (
          <div key={type} className="px-4">
            <dt className="flex items-center gap-2 text-sm">
              <Image
                unoptimized
                src={businessTypes[type]}
                alt=""
                width={22}
                height={22}
              />
              {type}
            </dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">
              {sites.filter((s) => s.type === type).length}
            </dd>
          </div>
        ))}
      </dl>
      <div>
        <h4
          id="facility-units"
          className="mb-1 text-sm font-semibold text-stone-800"
        >
          Jumlah unit tercatat
        </h4>
        <dl
          aria-labelledby="facility-units"
          className="divide-y divide-stone-100"
        >
          {facilities.map(({ key, label, description, pin }) => (
            <div
              key={key}
              className="flex items-center justify-between gap-3 py-1.5"
            >
              <dt className="flex items-center gap-2 text-sm">
                <Image
                  unoptimized
                  src={pin}
                  alt=""
                  width={24}
                  height={24}
                  className="shrink-0"
                />
                <span>
                  {label} ({description})
                </span>
              </dt>
              <dd className="font-semibold tabular-nums text-sky-950">
                {recordedUnits(sites, key)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="text-sm leading-relaxed text-stone-600">
        Pilih pin atau baris tabel untuk melihat rincian lokasi.
      </p>
    </div>
  );
}

function Details({ site, clear }: { site: Site; clear: () => void }) {
  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="mb-1 flex items-center gap-2 text-xs font-medium text-sky-900">
            <Image
              unoptimized
              src={businessTypes[site.type]}
              width={24}
              height={24}
              alt=""
            />
            {site.type}
          </div>
          <h3 className="text-lg font-semibold text-stone-950">{site.name}</h3>
        </div>
        <button
          type="button"
          aria-label="Tutup rincian lokasi"
          onClick={clear}
          className="grid size-10 shrink-0 place-items-center rounded-lg border border-stone-200 hover:bg-sky-50"
        >
          <FiX className="size-5" />
        </button>
      </div>
      <p className="leading-relaxed text-stone-700">
        {[site.address, site.village, site.district, site.regency]
          .filter(Boolean)
          .join(", ")}
      </p>
      <p className="flex items-center gap-1.5 text-xs tabular-nums text-sky-800">
        <FiMapPin aria-hidden />
        {site.coordinates?.join(", ") ?? "Koordinat belum tersedia"}
      </p>
      {site.surveyYear && <p>Tahun survei {site.surveyYear}</p>}
      {site.notes && (
        <p className="rounded-md bg-amber-50 p-2 font-medium text-amber-900">
          {site.notes}
        </p>
      )}
      {Object.keys(site.equipment).length ? (
        <div className="overflow-x-auto">
          <table
            aria-label="Rincian fasilitas"
            className="w-full text-left text-xs [&_td]:p-1.5 [&_th]:p-1.5"
          >
            <thead className="bg-stone-100 text-stone-700">
              <tr>
                {["Fasilitas", "Kapasitas", "Unit", "Kondisi", "Tahun"].map(
                  (label) => (
                    <th key={label}>{label}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {facilities.map(({ key, label }) => {
                const item = site.equipment[key];
                return (
                  item && (
                    <tr key={key} className="border-b border-stone-200">
                      <th scope="row" className="font-medium">
                        {label}
                      </th>
                      <td>{capacity(item.capacity)}</td>
                      <td>{item.units || "—"}</td>
                      <td>{item.condition || "—"}</td>
                      <td>{item.year || "—"}</td>
                    </tr>
                  )
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-lg bg-stone-50 p-3 text-stone-600">
          Data fasilitas belum tersedia.
        </p>
      )}
    </div>
  );
}

function SiteTable({
  sites,
  selected,
  onSelect,
}: {
  sites: Site[];
  selected: Site | null;
  onSelect: (site: Site) => void;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    const panel = viewport.current;
    const active = row.current;
    if (panel && active) {
      panel.scrollTop =
        active.offsetTop - (panel.clientHeight - active.offsetHeight) / 2;
    }
  }, [selected]);
  return (
    <section className="mt-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-stone-950">Data lokasi</h2>
        <span className="text-sm text-stone-600">
          {selected
            ? "Lokasi " +
              (sites.indexOf(selected) + 1) +
              " dari " +
              sites.length
            : sites.length + " lokasi"}
        </span>
      </div>
      <p className="my-2 text-xs leading-relaxed text-stone-600 sm:text-sm">
        Tabel menampilkan semua lokasi. Angka fasilitas menunjukkan kapasitas.
        Tanda — berarti data belum tersedia.
      </p>
      <div
        ref={viewport}
        tabIndex={0}
        role="region"
        aria-label="Tabel lokasi rantai dingin"
        className="relative max-h-[28rem] overflow-auto rounded-xl border border-stone-200"
      >
        <table className="w-full text-left text-xs tabular-nums sm:text-sm [&_td]:px-3 [&_td]:py-2 [&_th]:px-3 [&_th]:py-3">
          <thead className="sticky top-0 z-10 bg-sky-950 whitespace-nowrap text-white">
            <tr>
              <th className="sticky left-0 bg-sky-950">Nama</th>
              <th>Tipe</th>
              <th>Alamat</th>
              <th>Kecamatan</th>
              <th>Kabupaten/Kota</th>
              {facilities.map((f) => (
                <th key={f.key} className="text-right">
                  {f.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sites.map((site) => {
              const active = site === selected;
              return (
                <tr
                  key={site.id}
                  ref={active ? row : null}
                  className={
                    active
                      ? "cursor-pointer bg-sky-200 text-sky-950"
                      : "cursor-pointer bg-white text-stone-700 even:bg-stone-50 hover:bg-sky-50"
                  }
                  onClick={() => onSelect(site)}
                >
                  <td className="sticky left-0 w-48 min-w-40 bg-inherit font-medium sm:min-w-60">
                    <label className="flex min-h-10 cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        name="lokasi-rantai-dingin"
                        aria-label={site.name}
                        className="size-4 shrink-0 accent-sky-800"
                        checked={active}
                        onChange={() => onSelect(site)}
                      />
                      {site.name}
                    </label>
                  </td>
                  <td>{site.type}</td>
                  <td className="min-w-44">{site.address || "—"}</td>
                  <td>{site.district}</td>
                  <td>{site.regency}</td>
                  {facilities.map((f) => (
                    <td className="text-right" key={f.key}>
                      {capacity(site.equipment[f.key]?.capacity)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function RantaiDingin({
  sites,
  onFilters,
}: {
  sites: Site[];
  onFilters?: (values: Record<string, string>) => void;
}) {
  const [business, setBusiness] = useState<Business[]>([]);
  const [equipment, setEquipment] = useState<Facility[]>([]);
  const [selected, setSelected] = useState<Site | null>(null);
  const visible = useMemo(
    () =>
      sites.filter(
        (site): site is MappedSite =>
          site.coordinates !== null && matches(site, business, equipment),
      ),
    [sites, business, equipment],
  );

  function filter(nextTypes: Business[], nextEquipment: Facility[]) {
    onFilters?.({
      Tipe: nextTypes.length === 1 ? nextTypes[0] : "",
      Fasilitas: nextEquipment.join(","),
    });
    setBusiness(nextTypes);
    setEquipment(nextEquipment);
    if (selected && !matches(selected, nextTypes, nextEquipment))
      setSelected(null);
  }
  function reset() {
    filter([], []);
    setSelected(null);
  }
  function selectRow(site: Site) {
    if (!matches(site, business, equipment)) filter([], []);
    setSelected(site);
  }
  return (
    <>
      <section aria-labelledby="rantai-dingin-title">
        <h2
          id="rantai-dingin-title"
          className="mb-3 text-lg font-semibold text-stone-950 sm:text-xl"
        >
          Peta Fasilitas Rantai Dingin
        </h2>
        <div className="mb-4 flex flex-wrap items-end gap-x-4 gap-y-3 lg:flex-nowrap xl:gap-x-6">
          <fieldset>
            <legend className="mb-1.5 text-xs font-semibold text-stone-700">
              Tipe
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {types.map((type) => (
                <LegendPin
                  key={type}
                  label={type}
                  pin={businessTypes[type]}
                  active={business.includes(type)}
                  onClick={() => filter(toggle(business, type), equipment)}
                />
              ))}
            </div>
          </fieldset>
          <fieldset className="min-w-0">
            <legend className="mb-1.5 text-xs font-semibold text-stone-700">
              Fasilitas
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {facilities.map(({ key, label, pin }) => (
                <LegendPin
                  key={key}
                  label={label}
                  pin={pin}
                  active={equipment.includes(key)}
                  onClick={() => filter(business, toggle(equipment, key))}
                />
              ))}
            </div>
          </fieldset>
          <button
            type="button"
            onClick={reset}
            className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-sky-800 px-3 text-sm font-medium text-sky-900 hover:bg-sky-50 lg:ml-auto"
          >
            <FiMaximize2 aria-hidden />
            Lihat semua
          </button>
        </div>
        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(23rem,34%)]">
          <div className="relative isolate min-h-[clamp(21rem,50dvh,34rem)] overflow-hidden rounded-xl border border-stone-200 bg-sky-50">
            <div className="absolute inset-0">
              <SiteMap
                sites={visible}
                filters={equipment}
                selected={visible.find((site) => site === selected) ?? null}
                onSelect={setSelected}
              />
            </div>
            {!visible.length && (
              <div className="absolute inset-0 z-[1000] grid place-content-center bg-white/85 p-4 text-center text-sm text-stone-800">
                Tidak ada lokasi yang sesuai dengan filter.
                <button
                  type="button"
                  onClick={reset}
                  className="mt-2 min-h-11 font-semibold text-sky-800 underline"
                >
                  Hapus filter
                </button>
              </div>
            )}
          </div>
          <aside
            aria-label="Statistik rantai dingin"
            aria-live="polite"
            className="min-w-0 rounded-xl border border-stone-200 p-4 text-stone-800"
          >
            {selected ? (
              <Details site={selected} clear={() => setSelected(null)} />
            ) : (
              <Summary sites={visible} />
            )}
          </aside>
        </div>
      </section>
      <SiteTable sites={sites} selected={selected} onSelect={selectRow} />
    </>
  );
}
