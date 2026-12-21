import { beforeEach, it, expect, vi } from "vitest";
import { GET, POST } from "./route";
const { auth, rpc, from } = vi.hoisted(() => ({
  auth: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
}));
vi.mock("@/lib/auth/requireAdmin", () => ({ requireAdmin: auth }));
vi.mock("@/lib/supabase/supabaseAdmin", () => ({
  supabaseAdmin: { rpc, from },
}));
const context = { params: Promise.resolve({ slug: "perikanan-budidaya" }) };
const url = "http://localhost/api/kelola-data/perikanan-budidaya";
const post = (body: unknown) =>
  POST(
    new Request(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    context,
  );
beforeEach(() => {
  auth.mockResolvedValue({ id: "actor" });
  rpc.mockResolvedValue({ data: { added: 1 } });
});
it("blocks unauthenticated reads, mutations and non-registry sources", async () => {
  auth.mockResolvedValue(null);
  expect((await GET(new Request(url), context)).status).toBe(403);
  expect((await post({ action: "save", rows: [{}] })).status).toBe(403);
  auth.mockResolvedValue({ id: "actor" });
  expect(
    (
      await GET(new Request(url), {
        params: Promise.resolve({ slug: "users" }),
      })
    ).status,
  ).toBe(404);
  expect(from).not.toHaveBeenCalled();
  expect(rpc).not.toHaveBeenCalled();
});
it("rejects the entire batch when any row is invalid", async () => {
  const result = await post({
    action: "save",
    rows: [{ Tahun: 2025, Kabupaten: "A" }, { Tahun: "bad" }],
  });
  expect(result.status).toBe(400);
  expect((await result.json()).message).toContain("Baris 2");
  expect(rpc).not.toHaveBeenCalled();
});
it("derives identifiers and preview flags and drops arbitrary fields", async () => {
  const response = await post({
    action: "save",
    preview: true,
    actor: "forged",
    source: "users",
    rows: [{ Tahun: 2025, Kabupaten: "A", role: "admin" }],
  });
  expect(response.status).toBe(200);
  const args = rpc.mock.calls[0][1];
  expect(args).toMatchObject({
    p_source: "perikanan_budidaya",
    p_actor: "actor",
    p_preview: true,
    p_action: "save",
  });
  expect(args.p_changes[0].values).not.toHaveProperty("role");
});
it("rejects unversioned deletes and reports optimistic locking conflicts", async () => {
  const id = "00000000-0000-4000-8000-000000000001";
  expect((await post({ action: "delete", rows: [{ id }] })).status).toBe(400);
  rpc.mockResolvedValue({ error: { message: "stale:1" } });
  expect(
    (await post({ action: "delete", rows: [{ id, dkp_revision: 1 }] })).status,
  ).toBe(409);
});
