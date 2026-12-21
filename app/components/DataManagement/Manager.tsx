"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FiPlus, FiUpload, FiDownload, FiExternalLink } from "react-icons/fi";
import RowActions from "./RowActions";
import { useAuthStore } from "@/app/Stores/authStores";
import { facilities } from "@/lib/fisheries-dashboard/rantaiDingin";
import {
  base,
  type Dataset,
  fieldLabel,
  frequency,
  maxBatch,
  rowsPerPage,
  parameters,
  type Row,
} from "@/lib/data-management/registry";
import { apdesk, budidaya, explorerBase } from "@/app/datanew/routes";
import { csvText } from "@/lib/data-management/validation";
import { invalidateSessionCache } from "@/lib/utils/sessionCache";
import Drawer, { type Panel, Summary } from "./Drawer";
import {
  api,
  button,
  primary,
  problem,
  download,
  actionLabels,
  type Config,
  type EventRow,
  type Listing,
  type Result,
} from "./client";

const tabs = {
  active: "Data aktif",
  trash: "Sampah",
  history: "Riwayat",
  requests: "Pengajuan",
};
type View = keyof typeof tabs;
const timestamp = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jayapura",
  dateStyle: "medium",
  timeStyle: "short",
});
function publicUrl(
  d: Dataset,
  initial: Record<string, string>,
  filters: Record<string, string>,
) {
  const from = initial.from;
  let slug = d.visualization ?? d.slug;
  if (d.slug === "perikanan-budidaya" && Object.values(budidaya).includes(from))
    slug = from;
  if (d.slug === "perikanan-apdesk" && filters.Landing === "Non-pelabuhan")
    slug = apdesk["Non-pelabuhan"];
  const query = new URLSearchParams();
  for (const key of ["KKPD", "Subwpp", "Landing"])
    if (filters[key]) query.set(key.toLowerCase(), filters[key]);
  return explorerBase + slug + "?" + query;
}

// Keep query-specific state out of the prebuilt dataset routes.
export function ManagerFromQuery({ dataset }: { dataset: Dataset }) {
  const query = useSearchParams();
  const initial = Object.fromEntries(
    Array.from(query.entries()).filter(
      ([key]) => query.getAll(key).length === 1,
    ),
  );
  return (
    <Manager
      key={JSON.stringify([dataset.slug, initial])}
      dataset={dataset}
      initial={initial}
    />
  );
}

export default function Manager({
  dataset: d,
  initial,
}: {
  dataset: Dataset;
  initial: Record<string, string>;
}) {
  const userId = useAuthStore((s) => s.userId);
  const [config, setConfig] = useState<Config>();
  const [view, setView] = useState<View>(
    initial.action === "history" ? "history" : "active",
  );
  const [record, setRecord] = useState("");
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      d.filters.filter((k) => initial[k]).map((k) => [k, initial[k]]),
    ),
  );
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Row[]>([]);
  const [reload, setReload] = useState(0);
  const [listing, setListing] = useState<Listing<Row | EventRow>>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [exporting, setExporting] = useState(false);
  const [panel, setPanel] = useState<Panel | undefined>(() =>
    initial.action === "add"
      ? { kind: "add", row: filters }
      : initial.action === "import"
        ? { kind: "import" }
        : undefined,
  );
  const params = new URLSearchParams(
    view === "active" ? { ...filters, q } : record ? { id: record } : {},
  );
  const query = params.toString();
  useEffect(() => {
    if (config) return;
    const controller = new AbortController();
    api<Config>(d.slug, "view=config", undefined, controller.signal)
      .then((cfg) => {
        if (!controller.signal.aborted) setConfig(cfg);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(problem(e));
      });
    return () => controller.abort();
  }, [config, d.slug, reload]);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    setListing(undefined);
    setSelected([]);
    setError("");
    if (!config) return;
    const timer = setTimeout(async () => {
      try {
        const result = await api<Listing<Row | EventRow>>(
          d.slug,
          query + "&view=" + view + "&page=" + page,
          undefined,
          signal,
        );
        if (signal.aborted) return;
        if (page > 1 && result.rows.length === 0) {
          setPage(1);
          return;
        }
        setListing(result);
      } catch (e) {
        if (!signal.aborted) setError(problem(e));
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [d.slug, query, view, page, reload, config]);

  const rows = (listing?.rows ?? []) as Row[];
  const events = (listing?.rows ?? []) as EventRow[];
  const count = listing?.count ?? 0;
  const pageSize = rowsPerPage(view);
  const pages = Math.max(1, Math.ceil(count / pageSize));
  const columns = [...d.fields]
    .sort(
      (a, b) =>
        Number(!!b.required || d.filters.includes(b.key)) -
        Number(!!a.required || d.filters.includes(a.key)),
    )
    .slice(0, d.showAllColumns ? undefined : 5);
  const canWrite = config?.write;
  function navigate(next: View, id = "") {
    if (next !== view || id !== record) setListing(undefined);
    setPage(1);
    setView(next);
    setRecord(id);
    setNotice("");
    setSelected([]);
  }
  function confirm(action: string, rows?: Row[], requestId?: string) {
    setPanel({ kind: "confirm", mutation: { action, rows, requestId } });
  }
  function done(result: Result) {
    setPanel(undefined);
    invalidateSessionCache("dashboard-activity-log");
    setNotice(
      result.rejected
        ? "Pengajuan ditolak."
        : !result.added && !result.edited
          ? "Tidak ada perubahan."
          : result.staged
            ? "Menunggu persetujuan admin lain."
            : "Perubahan berhasil disimpan.",
    );
    setReload((r) => r + 1);
  }
  async function exportCsv() {
    setExporting(true);
    setError("");
    try {
      const output: Row[] = [];
      if (selected.length) output.push(...selected);
      else
        for (let p = 1; p <= Math.ceil(count / maxBatch); p++) {
          const result = await api<Listing<Row>>(
            d.slug,
            query + "&view=export&page=" + p,
          );
          if (result.count !== count || !result.rows.length)
            throw Error("Data berubah. Muat ulang sebelum mengekspor.");
          output.push(...result.rows);
        }
      download(d.slug, csvText(d, output));
    } catch (e) {
      setError(problem(e));
    } finally {
      setExporting(false);
    }
  }
  async function version(event: EventRow, values: Row) {
    try {
      const { rows } = await api<Listing<Row>>(d.slug, "id=" + event.record_id);
      if (!rows[0]) throw Error("Pulihkan data dari Sampah terlebih dahulu.");
      setPanel({
        kind: "version",
        row: {
          ...values,
          id: event.record_id,
          dkp_revision: rows[0].dkp_revision,
        },
      });
    } catch (e) {
      setError(problem(e));
    }
  }
  return (
    <div className="space-y-4">
      <nav className="text-xs text-stone-600">
        <Link href={base} className="font-medium text-sky-800 hover:underline">
          Kelola Data
        </Link>{" "}
        / {d.category}
      </nav>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-sky-950 sm:text-2xl">
            {d.title}
          </h1>
          {config && (
            <p className="mt-1 text-xs text-stone-600">
              {!canWrite
                ? "Akses baca"
                : config.review
                  ? "Perubahan memerlukan persetujuan admin lain."
                  : "Perubahan langsung ditampilkan kepada publik."}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {(d.slug === frequency || d.slug === parameters) && (
            <Link
              className={button}
              href={
                base +
                "/" +
                (d.slug === frequency ? parameters : frequency) +
                "?" +
                query
              }
            >
              {d.slug === frequency ? "Parameter panjang" : "Pengukuran"}
            </Link>
          )}
          <Link
            prefetch={false}
            className={button}
            href={publicUrl(d, initial, filters)}
          >
            Lihat Visualisasi <FiExternalLink />
          </Link>
        </div>
      </header>
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
        <div className="flex flex-wrap gap-1 border-b border-stone-200 px-3 pt-2">
          {(Object.keys(tabs) as View[]).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={view === t}
              onClick={() => navigate(t)}
              className="cursor-pointer border-b-2 border-transparent px-3 py-3 font-medium text-stone-600 hover:bg-stone-50 aria-pressed:border-sky-800 aria-pressed:text-sky-900"
            >
              {tabs[t]}
            </button>
          ))}
        </div>
        {view === "active" && (
          <section className="space-y-3 p-4">
            <div className="flex flex-wrap items-center gap-2">
              {canWrite && (
                <>
                  <button
                    className={primary}
                    onClick={() => setPanel({ kind: "add", row: filters })}
                  >
                    <FiPlus />
                    Tambah Data
                  </button>
                  <button
                    className={button}
                    onClick={() => setPanel({ kind: "import" })}
                  >
                    <FiUpload />
                    Impor CSV
                  </button>
                </>
              )}
              <button
                className={button}
                disabled={exporting || !count}
                onClick={exportCsv}
              >
                <FiDownload />
                {exporting
                  ? "Mengekspor…"
                  : selected.length
                    ? "Ekspor (" + selected.length + ")"
                    : "Ekspor CSV"}
              </button>
              {canWrite && selected.length > 0 && (
                <button
                  className="cursor-pointer rounded-lg bg-red-50 p-2 text-red-800"
                  onClick={() => confirm("delete", selected)}
                >
                  Hapus ({selected.length})
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <label className="grid min-w-0 flex-[2_1_13rem] gap-1 text-xs text-stone-600">
                Cari data
                <input
                  type="search"
                  value={q}
                  placeholder="Cari teks atau tahun…"
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3"
                />
              </label>
              {d.filters.map((k) => {
                if (k === "Fasilitas")
                  return (
                    <fieldset key={k} className="flex flex-wrap gap-3 text-xs">
                      <legend className="mb-2 text-stone-600">Fasilitas</legend>
                      {facilities.map((f) => {
                        const selected = (filters[k] || "")
                          .split(",")
                          .filter(Boolean);
                        return (
                          <label
                            className="flex items-center gap-1"
                            key={f.key}
                          >
                            <input
                              type="checkbox"
                              checked={selected.includes(f.key)}
                              onChange={(event) => {
                                setFilters({
                                  ...filters,
                                  [k]: (event.target.checked
                                    ? [...selected, f.key]
                                    : selected.filter((s) => s !== f.key)
                                  ).join(","),
                                });
                                setPage(1);
                              }}
                            />
                            {f.label}
                          </label>
                        );
                      })}
                    </fieldset>
                  );
                const options =
                  d.fields.find((f) => f.key === k)?.options ??
                  (["KKPD", "Subwpp"].includes(k)
                    ? config?.regions
                    : undefined);
                const props = {
                  value: filters[k] ?? "",
                  onChange: (
                    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
                  ) => {
                    setFilters({ ...filters, [k]: e.target.value });
                    setPage(1);
                  },
                  className: "w-full min-w-0 bg-white px-3",
                };
                return (
                  <label
                    key={k}
                    className="grid min-w-0 flex-[1_1_8rem] gap-1 text-xs text-stone-600"
                  >
                    {k}
                    {options ? (
                      <select {...props}>
                        <option value="">Semua</option>
                        {options.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        {...props}
                        placeholder="Nilai persis"
                      />
                    )}
                  </label>
                );
              })}
              <button
                className="min-h-10 cursor-pointer px-2 text-sky-800 hover:underline"
                onClick={() => {
                  setFilters({});
                  setQ("");
                  setPage(1);
                }}
              >
                Reset
              </button>
            </div>
          </section>
        )}
        {record && (
          <button
            className="m-4 cursor-pointer text-sky-800 underline"
            onClick={() => navigate("history")}
          >
            Semua riwayat
          </button>
        )}
        {notice && (
          <p
            role="status"
            className="m-4 rounded-lg bg-emerald-50 p-3 text-emerald-900"
          >
            {notice}
          </p>
        )}
        {error && (
          <div
            role="alert"
            className="m-4 rounded-lg bg-red-50 p-3 text-red-900"
          >
            {error}{" "}
            <button
              className="cursor-pointer underline"
              onClick={() => {
                setConfig(undefined);
                setReload((v) => v + 1);
              }}
            >
              Coba lagi
            </button>
          </div>
        )}
        {!listing ? (
          !error && (
            <p role="status" className="p-10 text-center">
              Memuat data…
            </p>
          )
        ) : !count ? (
          <p className="p-12 text-center text-stone-600">Tidak ada catatan.</p>
        ) : view === "active" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm [&_th]:whitespace-nowrap [&_th]:p-3 [&_td]:px-3 [&_td]:py-2">
              <thead className="bg-sky-50 text-sky-950">
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label="Pilih semua di halaman ini"
                      checked={selected.length === rows.length}
                      onChange={(e) =>
                        setSelected(e.target.checked ? rows : [])
                      }
                    />
                  </th>
                  {columns.map((f) => (
                    <th key={f.key}>{fieldLabel(f)}</th>
                  ))}
                  <th className="sticky right-0 w-16 bg-sky-50 text-center">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    className="border-b border-stone-100 hover:bg-stone-50"
                    key={String(row.id)}
                  >
                    <td>
                      <input
                        type="checkbox"
                        aria-label={"Pilih " + row[columns[0].key]}
                        checked={selected.includes(row)}
                        onChange={(e) =>
                          setSelected(
                            e.target.checked
                              ? [...selected, row]
                              : selected.filter((r) => r !== row),
                          )
                        }
                      />
                    </td>
                    {columns.map((f) => (
                      <td key={f.key}>{row[f.key] ?? "—"}</td>
                    ))}
                    <td className="sticky right-0 bg-white text-center">
                      <RowActions
                        label={columns
                          .slice(0, 2)
                          .map((f) => row[f.key])
                          .join(" · ")}
                        canWrite={!!canWrite}
                        onAction={(kind) => {
                          if (kind === "delete") confirm("delete", [row]);
                          else if (kind === "history")
                            navigate("history", String(row.id));
                          else setPanel({ kind, row });
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="divide-y divide-stone-200">
            {events.map((event) => {
              const row =
                event.snapshot ??
                event.current_data ??
                event.previous ??
                event.changes?.[0]?.values ??
                event.changes?.[0]?.previous;
              const actor = (id: string) => listing.actors?.[id] || id;
              return (
                <article
                  key={event.id ?? event.record_id}
                  className="space-y-2 p-4"
                >
                  <p className="text-xs text-stone-600">
                    {timestamp.format(new Date(event.created_at))} WIT ·{" "}
                    {actor(event.actor_id)}{" "}
                    {event.submitted_by &&
                      " · Diajukan oleh " + actor(event.submitted_by)}
                  </p>
                  <details>
                    <summary className="cursor-pointer font-medium text-sky-950">
                      {actionLabels[event.operation] ?? "Sampah"} ·{" "}
                      {row
                        ? columns
                            .map((f) => row[f.key])
                            .filter(Boolean)
                            .join(" / ")
                        : event.record_id}{" "}
                      {event.changes &&
                        "(" + event.changes.length + " catatan)"}
                    </summary>
                    <div className="my-3 max-h-96 space-y-3 overflow-auto rounded-lg bg-stone-50 p-3">
                      {event.changes ? (
                        event.changes.map((c, i) => (
                          <div key={i}>
                            <p className="mb-1 break-all">
                              {c.id ?? "Data baru"}
                            </p>
                            {c.values ? (
                              <Summary
                                row={c.values}
                                previous={c.previous}
                                d={d}
                              />
                            ) : (
                              c.previous && <Summary row={c.previous} d={d} />
                            )}
                          </div>
                        ))
                      ) : row ? (
                        <Summary
                          d={d}
                          row={row}
                          previous={
                            event.operation === "save"
                              ? event.previous
                              : undefined
                          }
                        />
                      ) : (
                        <p>Isi versi telah dihapus.</p>
                      )}
                    </div>
                  </details>
                  <div className="flex flex-wrap gap-2">
                    {event.snapshot && canWrite && (
                      <>
                        <button
                          className={button}
                          onClick={() => confirm("restore", [event.snapshot!])}
                        >
                          Pulihkan
                        </button>
                        <button
                          className="cursor-pointer p-2 text-red-800"
                          onClick={() => confirm("purge", [event.snapshot!])}
                        >
                          Hapus permanen
                        </button>
                      </>
                    )}
                    {view === "history" &&
                      canWrite &&
                      event.previous &&
                      event.operation === "save" && (
                        <button
                          className={button}
                          onClick={() => version(event, event.previous!)}
                        >
                          Pulihkan versi sebelumnya
                        </button>
                      )}
                    {event.changes &&
                      config?.approve &&
                      event.actor_id !== userId && (
                        <>
                          <button
                            className={primary}
                            onClick={() =>
                              confirm("approve", undefined, event.id)
                            }
                          >
                            Setujui
                          </button>
                          <button
                            className={button}
                            onClick={() =>
                              confirm("reject", undefined, event.id)
                            }
                          >
                            Tolak
                          </button>
                        </>
                      )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {listing && count > 0 && (
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 p-4 text-xs text-stone-600">
            <span>
              {(page - 1) * pageSize + 1}–{Math.min(count, page * pageSize)}{" "}
              dari {count.toLocaleString("id-ID")} catatan
            </span>
            <div className="flex items-center gap-2">
              <button
                className={button}
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                Sebelumnya
              </button>
              {page} / {pages}
              <button
                className={button}
                disabled={page >= pages}
                onClick={() => setPage(page + 1)}
              >
                Berikutnya
              </button>
            </div>
          </footer>
        )}
      </div>
      {panel &&
        config &&
        (canWrite || panel.kind === "detail" || panel.kind === "confirm") && (
          <Drawer
            d={d}
            panel={panel}
            config={config}
            close={() => setPanel(undefined)}
            done={done}
          />
        )}
    </div>
  );
}
