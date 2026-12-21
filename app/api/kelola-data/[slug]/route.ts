import { requireAdmin } from "@/lib/auth/requireAdmin";
import { facilities } from "@/lib/fisheries-dashboard/rantaiDingin";
import { supabaseAdmin as db } from "@/lib/supabase/supabaseAdmin";
import {
  type Dataset,
  type Row,
  datasetFor,
  maxBatch,
  rowsPerPage,
  regionValue,
  uuid,
} from "@/lib/data-management/registry";
import { recordRef, validate } from "@/lib/data-management/validation";

type Context = { params: Promise<{ slug: string }> };
function reply(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
function fail(message: string, status = 400) {
  return reply({ message }, status);
}
function databaseError(error: { message: string; code?: string }) {
  const [reason, line] = error.message.split(":");
  const prefix = line && /^\d+$/.test(line) ? "Baris " + line + " · " : "";
  if (reason === "forbidden")
    return fail("Tidak memiliki izin untuk tindakan ini.", 403);
  if (reason === "pending_review")
    return fail("Selesaikan pengajuan terkait sebelum menghapus permanen.", 409);
  if (reason === "duplicate" || error.code === "23505")
    return fail(
      prefix +
        "Data duplikat. Gunakan ID dan versi dari ekspor untuk memperbarui data.",
      409,
    );
  if (reason === "stale")
    return fail(
      prefix +
        "Data telah berubah atau tidak ditemukan. Muat ulang dan periksa kembali.",
      409,
    );
  if (["42P01", "42703", "PGRST202", "PGRST205"].includes(error.code ?? ""))
    return fail("Kelola Data belum tersedia. Periksa migrasi basis data.", 503);
  if (error.code === "23503")
    return fail("Data masih terkait dengan catatan lain.", 409);
  return fail("Operasi basis data gagal. Periksa data dan coba lagi.", 500);
}

async function references(d: Dataset) {
  const key = d.filters.find((k) => k === "KKPD" || k === "Subwpp");
  if (!key) return {};
  const { data, error } = await db
    .from(key.toLowerCase())
    .select("id,name")
    .order("name");
  if (error) throw error;
  return Object.fromEntries(
    (data ?? [])
      .filter((r) => r.name)
      .map((r) => [regionValue(d, r.name), r.id]),
  );
}

export async function GET(request: Request, context: Context) {
  const user = await requireAdmin(request);
  if (!user) return fail("Khusus admin.", 403);
  const d = datasetFor((await context.params).slug);
  if (!d) return fail("Sumber tidak ditemukan.", 404);
  const params = new URL(request.url).searchParams;
  const view = params.get("view") || "active";
  const page = Number(params.get("page") || 1);
  const id = params.get("id");
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 1000000 ||
    (id && !uuid.test(id))
  )
    return fail("Parameter tidak valid.");
  if (view === "config") {
    const { data, error } = await db
      .from("explorer_policy")
      .select("*")
      .eq("source", d.table)
      .single();
    if (error) return databaseError(error);
    try {
      return reply({
        regions: Object.keys(await references(d)),
        review: data.requires_review,
        write: data.writers == null || data.writers.includes(user.id),
        approve: data.reviewers == null || data.reviewers.includes(user.id),
      });
    } catch {
      return fail("Daftar wilayah tidak dapat dimuat.", 503);
    }
  }
  const size = view === "export" ? maxBatch : rowsPerPage(view);
  const start = (page - 1) * size;
  if (view === "active" || view === "export") {
    let query = db
      .from(d.table)
      .select("*", { count: "exact" })
      .order("id")
      .range(start, start + size - 1);
    if (id) query = query.eq("id", id);
    for (const k of d.filters) {
      const v = params.get(k);
      if (v && k === "Fasilitas") {
        const matching = facilities.filter((f) => v.split(",").includes(f.key));
        if (!matching.length) return fail("Fasilitas tidak valid.");
        query = query.or(
          matching
            .flatMap((f) =>
              ["", "_jum_unit", "_kondisi", "_tahun"].map(
                (s) => f.key + s + ".not.is.null",
              ),
            )
            .join(","),
        );
      } else if (v) query = query.eq(k, v);
    }
    const search = params.get("q")?.trim();
    if (search) {
      const term = search.slice(0, 120).replace(/[\\*%_"]/g, " ");
      const fields = d.fields.filter((f) => !f.kind || f.kind === "year");
      query = query.or(
        fields.map((f) => '"' + f.key + '".ilike."*' + term + '*"').join(","),
      );
    }
    const { data, count, error } = await query;
    if (error) return databaseError(error);
    return reply({ rows: data, count });
  }
  const source =
    view === "history"
      ? "explorer_history"
      : view === "trash"
        ? "explorer_trash"
        : view === "requests"
          ? "explorer_requests"
          : null;
  if (!source) return fail("Tampilan tidak tersedia.");
  let query = db
    .from(source)
    .select("*", { count: "exact" })
    .eq("source", d.table)
    .order("created_at", { ascending: false })
    .order(view === "trash" ? "record_id" : "id")
    .range(start, start + size - 1);
  if (id && view !== "requests") query = query.eq("record_id", id);
  const { data, count, error } = await query;
  if (error) return databaseError(error);
  const ids = [
    ...new Set(
      data.flatMap((r) => [r.actor_id, r.submitted_by]).filter(Boolean),
    ),
  ];
  const { data: actors } = ids.length
    ? await db.from("users").select("id,username").in("id", ids)
    : { data: [] };
  return reply({
    rows: data,
    count,
    actors: Object.fromEntries((actors ?? []).map((a) => [a.id, a.username])),
  });
}

export async function POST(request: Request, context: Context) {
  const user = await requireAdmin(request);
  if (!user) return fail("Khusus admin.", 403);
  const d = datasetFor((await context.params).slug);
  if (!d) return fail("Sumber tidak ditemukan.", 404);
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return fail("Gunakan JSON.", 415);
  const raw = await request.text();
  if (raw.length > 3000000) return fail("Berkas terlalu besar.", 413);
  let body: {
    action: string;
    rows: Row[];
    requestId?: string;
    preview?: boolean;
  };
  try {
    body = JSON.parse(raw);
  } catch {
    return fail("JSON tidak valid.");
  }
  const action = body?.action;
  if (
    !["save", "delete", "restore", "purge", "approve", "reject"].includes(
      action,
    )
  )
    return fail("Tindakan tidak valid.");
  const review = action === "approve" || action === "reject";
  const changes = [];
  if (review) {
    if (typeof body.requestId !== "string" || !uuid.test(body.requestId))
      return fail("Pengajuan tidak valid.");
  } else {
    if (
      !Array.isArray(body.rows) ||
      !body.rows.length ||
      body.rows.length > maxBatch
    )
      return fail("Jumlah baris tidak valid.");
    let refs;
    try {
      refs = action === "save" ? await references(d) : {};
    } catch {
      return fail("Daftar wilayah tidak dapat dimuat.", 503);
    }
    const issues: string[] = [];
    for (const [index, row] of body.rows.entries()) {
      try {
        if (!row || typeof row !== "object" || Array.isArray(row))
          throw Error("Format tidak valid.");
        changes.push(
          action === "save" ? validate(d, row, refs) : recordRef(row),
        );
      } catch (e) {
        issues.push(
          "Baris " +
            (index + 1) +
            " · " +
            (e instanceof Error ? e.message : "Periksa data."),
        );
      }
    }
    if (issues.length)
      return fail(
        issues.length +
          " baris ditolak. Tidak ada perubahan.\n" +
          issues.slice(0, 20).join("\n"),
      );
  }
  const { data, error } = await db.rpc("manage_explorer", {
    p_source: d.table,
    p_actor: user.id,
    p_action: action,
    p_changes: changes,
    p_identity: d.identity,
    p_preview: !review && body.preview === true,
    p_request: review ? body.requestId : null,
  });
  if (error) return databaseError(error);
  return reply(data);
}
