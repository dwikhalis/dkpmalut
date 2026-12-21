import { supabase } from "@/lib/supabase/supabaseClient";
import type { Row } from "@/lib/data-management/registry";
import type { Change } from "@/lib/data-management/validation";

export type Config = {
  regions: string[];
  review: boolean;
  write: boolean;
  approve: boolean;
};
export type EventRow = {
  id: string;
  record_id: string;
  actor_id: string;
  submitted_by?: string;
  operation: string;
  created_at: string;
  snapshot?: Row;
  previous?: Row;
  current_data?: Row;
  changes?: Change[];
};
export type Listing<T> = {
  rows: T[];
  count: number;
  actors?: Record<string, string>;
};
export type Mutation = {
  action: string;
  rows?: Row[];
  requestId?: string;
  preview?: boolean;
};
export type Result = {
  added: number;
  edited: number;
  skipped: number;
  staged: boolean;
  rejected?: boolean;
};
export async function api<T>(
  slug: string,
  query: string,
  body?: Mutation,
  signal?: AbortSignal,
): Promise<T> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw Error("Sesi berakhir. Silakan masuk kembali.");
  const response = await fetch("/api/kelola-data/" + slug + "?" + query, {
    method: body ? "POST" : "GET",
    signal,
    cache: "no-store",
    headers: {
      Authorization: "Bearer " + session.access_token,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.message || "Permintaan gagal.");
  return result;
}
export function download(filename: string, csv: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = filename + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export const button =
  "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-sky-800 bg-white px-3 py-2 text-sm font-medium text-sky-900 hover:bg-sky-50 disabled:cursor-default disabled:opacity-50";
export const primary =
  "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-sky-800 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-950 disabled:cursor-default disabled:opacity-50";
export const actionLabels: Record<string, string> = {
  save: "Simpan",
  delete: "Pindahkan ke sampah",
  restore: "Pulihkan",
  purge: "Hapus permanen",
  approve: "Setujui",
  reject: "Tolak",
};
export function problem(e: unknown) {
  return e instanceof Error ? e.message : "Permintaan gagal.";
}
