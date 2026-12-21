"use client";
import dynamic from "next/dynamic";
import { useRef, useEffect, useState } from "react";
import { FiX, FiDownload } from "react-icons/fi";
import {
  type Dataset,
  type Row,
  fieldLabel,
  maxBatch,
  frequency,
} from "@/lib/data-management/registry";
import { csvText, parseCsv } from "@/lib/data-management/validation";
import {
  actionLabels,
  api,
  button,
  download,
  primary,
  problem,
  type Config,
  type Mutation,
  type Result,
} from "./client";

const CoordinatePicker = dynamic(() => import("./CoordinatePicker"), {
  ssr: false,
});
export type Panel =
  | {
      kind: "add" | "edit" | "detail" | "duplicate" | "import" | "version";
      row?: Row;
    }
  | { kind: "confirm"; mutation: Mutation };
const titles = {
  add: "Tambah Data",
  edit: "Edit Data",
  detail: "Detail Data",
  duplicate: "Duplikat Data",
  import: "Impor CSV",
  version: "Pulihkan versi",
};
export function Summary({
  d,
  row,
  previous,
}: {
  d: Dataset;
  row: Row;
  previous?: Row;
}) {
  return (
    <dl className="grid gap-1.5 text-sm">
      {d.fields.map((f) => {
        const key = f.key;
        if (previous && previous[key] === row[key]) return null;
        return (
          <div
            key={key}
            className="grid grid-cols-[minmax(7rem,2fr)_3fr] gap-2 border-b border-stone-100 py-1"
          >
            <dt className="text-stone-600">
              {f.group ? f.group + " · " : ""}
              {fieldLabel(f)}
            </dt>
            <dd className="break-words font-medium">
              {previous && (
                <>
                  <del className="text-rose-800">{previous[key] ?? "—"}</del>{" "}
                  →{" "}
                </>
              )}
              {row[key] ?? "—"}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export default function Drawer({
  d,
  panel,
  config,
  close,
  done,
}: {
  d: Dataset;
  panel: Panel;
  config: Config;
  close: () => void;
  done: (result: Result) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [row, setRow] = useState<Row>(() => {
    const r = { ...("row" in panel ? panel.row : {}) };
    if (panel.kind === "duplicate" || panel.kind === "add") {
      delete r.id;
      delete r.dkp_revision;
    }
    return r;
  });
  const [batch, setBatch] = useState<Row[]>([]);
  const [preview, setPreview] = useState<Result>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const importing = panel.kind === "import";
  const detail = panel.kind === "detail";
  const mutation: Mutation =
    panel.kind === "confirm"
      ? panel.mutation
      : { action: "save", rows: importing ? batch : [row] };
  const decision = ["approve", "reject"].includes(mutation.action);
  const staged = config.review && !decision;
  const danger = ["delete", "purge", "reject"].includes(mutation.action);
  const title =
    panel.kind === "confirm"
      ? actionLabels[mutation.action]
      : titles[panel.kind];
  const fields = d.fields;
  const groups = Array.from(
    new Set(fields.map((f) => f.group ?? "Informasi umum")),
  );
  async function inspect(file: File) {
    setError("");
    setPreview(undefined);
    setBatch([]);
    setBusy(true);
    setConfirm(false);
    try {
      if (file.size > 2500000) throw Error("Ukuran maksimum 2,5 MB.");
      const rows = parseCsv(d, await file.text());
      setBatch(rows);
      setPreview(
        await api<Result>(d.slug, "", { action: "save", rows, preview: true }),
      );
    } catch (e) {
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  }
  async function submit() {
    setBusy(true);
    setError("");
    try {
      const result = await api<Result>(d.slug, "", mutation);
      done(result);
    } catch (e) {
      setError(problem(e));
      setConfirm(false);
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-2xl bg-white text-stone-800 shadow-xl backdrop:bg-sky-950/40"
    >
      <form
        className="flex h-full flex-col text-sm"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && confirm) void submit();
        }}
      >
        <header className="flex items-center justify-between border-b border-stone-200 p-5">
          <div>
            <p className="text-xs font-medium text-sky-800">{d.title}</p>
            <h2 className="mt-1 text-xl font-semibold">{title}</h2>
          </div>
          <button
            type="button"
            aria-label="Tutup"
            disabled={busy}
            onClick={close}
            className="cursor-pointer rounded-lg p-3 hover:bg-stone-100"
          >
            <FiX size={20} />
          </button>
        </header>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          {detail ? (
            <Summary d={d} row={row} />
          ) : panel.kind === "confirm" ? (
            <>
              <p>
                {mutation.rows?.length
                  ? mutation.rows.length + " catatan dipilih."
                  : "Periksa pengajuan sebelum mengonfirmasi."}
              </p>
              {mutation.rows?.length === 1 && (
                <Summary d={d} row={mutation.rows[0]} />
              )}
              {mutation.action === "purge" && (
                <p className="font-medium text-red-800">
                  Data dan isi versi terdahulu akan dihapus permanen. Tindakan
                  ini tidak dapat dibatalkan.
                </p>
              )}
            </>
          ) : importing ? (
            <>
              <button
                type="button"
                className={button}
                onClick={() => download("templat-" + d.slug, csvText(d, []))}
              >
                <FiDownload /> Unduh templat CSV
              </button>
              <p>
                Gunakan semua kolom templat. Kosongkan id dan dkp_revision untuk
                data baru. Untuk memperbarui data, edit berkas ekspor dan
                pertahankan kedua kolom tersebut. Kolom kosong akan dikosongkan
                di basis data.
              </p>
              {d.slug === frequency && (
                <p className="rounded-lg bg-amber-50 p-3">
                  Setiap pengukuran tanpa ID akan ditambahkan, termasuk panjang
                  yang sama. Hindari mengimpor berkas yang sama dua kali.
                </p>
              )}
              <label className="grid gap-2 rounded-xl border border-dashed border-sky-600 bg-sky-50 p-5 font-medium text-sky-950">
                Berkas CSV · maksimum {maxBatch} baris
                <input
                  type="file"
                  accept=".csv,text/csv"
                  disabled={busy}
                  className="w-full file:mr-3 file:rounded-lg file:bg-sky-800 file:p-2 file:text-white"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void inspect(f);
                  }}
                />
              </label>
              {preview && (
                <p className="rounded-lg bg-emerald-50 p-3 text-emerald-900">
                  {preview.added} baru · {preview.edited} diperbarui ·{" "}
                  {preview.skipped} tanpa perubahan · 0 ditolak
                </p>
              )}
              {batch.length > 0 && (
                <div className="max-h-80 overflow-auto rounded-lg border border-stone-200">
                  <table className="w-max text-xs [&_th]:p-2 [&_td]:p-2">
                    <thead className="sticky top-0 bg-sky-100">
                      <tr>
                        <th>No.</th>
                        <th>Aksi</th>
                        {fields.map((f) => (
                          <th key={f.key}>{f.key}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {batch.map((r, i) => (
                        <tr key={i} className="even:bg-stone-50">
                          <td>{i + 1}</td>
                          <td>{r.id ? "Edit" : "Tambah"}</td>
                          {fields.map((f) => (
                            <td key={f.key}>{r[f.key]}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : (
            <>
              {panel.kind === "version" && (
                <p className="rounded-lg bg-amber-50 p-3">
                  Tinjau nilai lama. Menyimpan akan membuat versi baru.
                </p>
              )}
              <p className="text-xs text-stone-600">
                * Wajib diisi. Gunakan titik untuk desimal. Nilai rasio 0,75
                ditulis 0.75.
              </p>
              {groups.map((group) => (
                <fieldset
                  key={group}
                  className="grid min-w-0 grid-cols-1 gap-4 rounded-xl border border-stone-200 p-4 sm:grid-cols-2"
                >
                  <legend className="px-2 font-semibold text-sky-900">
                    {group}
                  </legend>
                  {fields
                    .filter((f) => (f.group ?? "Informasi umum") === group)
                    .map((f) => {
                      const options =
                        f.options ??
                        (["KKPD", "Subwpp"].includes(f.key)
                          ? config.regions
                          : undefined);
                      const props = {
                        required: f.required,
                        value: row[f.key] ?? "",
                        className:
                          "w-full min-w-0 bg-white px-3 py-2 text-sm font-normal",
                        onChange: (
                          e: React.ChangeEvent<
                            HTMLInputElement | HTMLSelectElement
                          >,
                        ) => setRow({ ...row, [f.key]: e.target.value }),
                      };
                      return (
                        <label
                          key={f.key}
                          className="grid min-w-0 gap-1.5 text-xs font-medium"
                        >
                          {fieldLabel(f)}
                          {f.required ? " *" : ""}
                          {options ? (
                            <select {...props}>
                              <option value="">Pilih…</option>
                              {options.map((o) => (
                                <option key={o}>{o}</option>
                              ))}
                            </select>
                          ) : (
                            <input
                              {...props}
                              type={
                                f.kind === "number" || f.kind === "integer"
                                  ? "number"
                                  : f.kind === "url"
                                    ? "url"
                                    : "text"
                              }
                              maxLength={2000}
                              min={f.min}
                              max={f.max}
                              step={f.kind === "integer" ? 1 : "any"}
                              placeholder={
                                f.kind === "year" ? "YYYY" : undefined
                              }
                            />
                          )}
                        </label>
                      );
                    })}
                  {group === "Koordinat" && (
                    <CoordinatePicker
                      lat={String(row.lat ?? "")}
                      lon={String(row.lon ?? "")}
                      onChange={(lat, lon) => setRow({ ...row, lat, lon })}
                    />
                  )}
                </fieldset>
              ))}
            </>
          )}
        </div>
        <footer className="space-y-3 border-t border-stone-200 p-5">
          {error && (
            <p
              role="alert"
              className="max-h-32 overflow-auto whitespace-pre-line text-red-800"
            >
              {error}
            </p>
          )}
          {!detail && (
            <label className="flex items-start gap-2 text-xs leading-5">
              <input
                className="mt-1"
                type="checkbox"
                required
                checked={confirm}
                onChange={(e) => setConfirm(e.target.checked)}
              />
              {staged
                ? "Ajukan perubahan untuk ditinjau admin lain."
                : mutation.action === "reject"
                  ? "Tolak dan tutup pengajuan ini."
                  : mutation.action === "purge"
                    ? "Saya memahami penghapusan ini permanen."
                    : "Saya memahami perubahan langsung berlaku pada visualisasi publik."}
            </label>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <button
              className={button}
              type="button"
              disabled={busy}
              onClick={close}
            >
              {detail ? "Tutup" : "Batal"}
            </button>
            {!detail && (
              <button
                type="submit"
                className={
                  danger
                    ? "rounded-lg bg-red-700 px-4 py-2 font-medium text-white disabled:opacity-50"
                    : primary
                }
                disabled={
                  busy ||
                  !confirm ||
                  (importing &&
                    (!preview || (!preview.added && !preview.edited)))
                }
              >
                {busy
                  ? "Memproses…"
                  : staged
                    ? "Ajukan perubahan"
                    : importing
                      ? "Impor CSV"
                      : actionLabels[mutation.action]}
              </button>
            )}
          </div>
        </footer>
      </form>
    </dialog>
  );
}
