// @vitest-environment dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import Manager, { ManagerFromQuery } from "./Manager";
import RowActions from "./RowActions";
import { datasetFor, parameters } from "@/lib/data-management/registry";
import { DataDashboard } from "../Dashboard/DataDashboard";
import { useAuthStore } from "@/app/Stores/authStores";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams("Tahun=2025&action=add"),
}));
vi.mock("@/lib/supabase/supabaseClient", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { access_token: "mock" } } }),
    },
  },
}));
const row = {
  Kabupaten: "Halbar",
  Tahun: "2024",
  Pembudidaya: 10,
  id: "00000000-0000-4000-8000-000000000001",
  dkp_revision: 1,
};
const fetchMock = vi.fn();
beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  fetchMock.mockImplementation(async (url: string, options: RequestInit) => {
    if (options.method === "POST")
      return Response.json({ edited: 1, added: 0 });
    if (url.includes("view=config"))
      return Response.json({
        write: true,
        review: false,
        approve: true,
        regions: ["Selat Morotai"],
      });
    if (url.includes(parameters))
      return Response.json({
        rows: [
          {
            id: row.id,
            dkp_revision: 1,
            Subwpp: "Selat Morotai",
            Species: "Cephalopholis miniata",
            Komoditas: "Kakap Kerapu",
            Lokasi: null,
            Lm: 18.91,
            Lopt: 19.87,
            Linf: 32.28,
          },
        ],
        count: 1,
      });
    if (url.includes("view=trash"))
      return Response.json({
        rows: [
          {
            record_id: row.id,
            snapshot: row,
            actor_id: "actor",
            created_at: "2026-12-21T00:00:00Z",
          },
        ],
        count: 1,
      });
    return Response.json({ rows: [row], count: 1 });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useAuthStore.setState({ role: null });
});
it("shows admin links for the shared Budidaya editor with the selected year", () => {
  const dashboard = (
    <DataDashboard
      group="Budidaya"
      page="Produksi"
      adminFilters={{ Tahun: "2025" }}
    >
      Chart
    </DataDashboard>
  );
  const { unmount } = render(dashboard);
  expect(screen.queryByText("Tambah Data")).toBeNull();
  unmount();
  useAuthStore.setState({ role: "admin" });
  render(dashboard);
  const href = screen.getByText("Tambah Data").getAttribute("href")!;
  expect(href).toContain("/profile/kelola-data/perikanan-budidaya?");
  expect(href).toContain("Tahun=2025");
  expect(href).toContain("action=add");
});
it("opens the add form with the year from the dataset URL", async () => {
  render(<ManagerFromQuery dataset={datasetFor("perikanan-budidaya")!} />);
  const drawer = within(await screen.findByRole("dialog"));
  expect(drawer.getByDisplayValue("2025")).toBeDefined();
});
it("positions the read-only menu above a low row and supports keyboard dismissal", () => {
  const onAction = vi.fn();
  render(<RowActions label="Halbar" canWrite={false} onAction={onAction} />);
  const button = screen.getByRole("button", { name: "Aksi Halbar" });
  vi.spyOn(button, "getBoundingClientRect").mockReturnValue(
    new DOMRect(8, window.innerHeight - 44, 40, 40),
  );
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(96);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(192);
  fireEvent.keyDown(button, { key: "ArrowDown" });
  const menu = screen.getByRole("menu");
  expect(parseFloat(menu.style.top) + 96).toBeLessThan(window.innerHeight - 44);
  expect(parseFloat(menu.style.left)).toBeGreaterThanOrEqual(0);
  const items = within(menu).getAllByRole("menuitem");
  expect(items.map((item) => item.textContent)).toEqual([
    "Lihat Detail",
    "Riwayat data",
  ]);
  expect(document.activeElement).toBe(items[0]);
  fireEvent.keyDown(items[0], { key: "ArrowUp" });
  expect(document.activeElement).toBe(items[1]);
  fireEvent.keyDown(items[1], { key: "Escape" });
  expect(document.activeElement).toBe(button);
  expect(screen.queryByRole("menu")).toBeNull();
  fireEvent.click(button);
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("menu")).toBeNull();
  expect(onAction).not.toHaveBeenCalled();
});
it("lists all length parameters and submits edits to Lopt and Linf", async () => {
  render(<Manager dataset={datasetFor(parameters)!} initial={{ q: "" }} />);
  const table = within(await screen.findByRole("table"));
  const headers = table.getAllByRole("columnheader").map((h) => h.textContent);
  const cells = table.getAllByRole("cell");
  for (const [name, value] of Object.entries({
    Lm: "18.91",
    Lopt: "19.87",
    Linf: "32.28",
  })) {
    expect(cells[headers.indexOf(name)]?.textContent).toBe(value);
  }
  expect(screen.queryByRole("menu")).toBeNull();
  fireEvent.click(table.getByRole("button", { name: /^Aksi / }));
  expect(
    screen.getAllByRole("menuitem").map((item) => item.textContent),
  ).toEqual(["Lihat Detail", "Edit", "Duplikat", "Riwayat data", "Hapus"]);
  fireEvent.click(screen.getByRole("menuitem", { name: "Edit" }));
  expect(screen.queryByRole("menu")).toBeNull();
  const drawer = within(screen.getByRole("dialog"));
  fireEvent.change(drawer.getByLabelText("Lopt"), {
    target: { value: "20.1" },
  });
  fireEvent.change(drawer.getByLabelText("Linf"), {
    target: { value: "33.2" },
  });
  fireEvent.click(drawer.getByRole("checkbox"));
  fireEvent.click(drawer.getByRole("button", { name: "Simpan" }));
  await screen.findByText("Perubahan berhasil disimpan.");
  const req = fetchMock.mock.calls.find((call) => call[1].method === "POST")!;
  expect(JSON.parse(req[1].body)).toMatchObject({
    action: "save",
    rows: [{ id: row.id, Lm: 18.91, Lopt: "20.1", Linf: "33.2" }],
  });
});
it("edits a versioned row after confirmation, then opens the trash", async () => {
  render(
    <Manager
      dataset={datasetFor("perikanan-budidaya")!}
      initial={{ Tahun: "2024" }}
    />,
  );
  fireEvent.click(await screen.findByRole("button", { name: /^Aksi / }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Edit" }));
  const drawer = within(screen.getByRole("dialog"));
  fireEvent.change(drawer.getByLabelText("Pembudidaya"), {
    target: { value: "15" },
  });
  const save = drawer.getByRole("button", { name: "Simpan" });
  expect(save.hasAttribute("disabled")).toBe(true);
  fireEvent.click(drawer.getByRole("checkbox"));
  fireEvent.click(save);
  await screen.findByText("Perubahan berhasil disimpan.");
  const req = fetchMock.mock.calls.find((call) => call[1].method === "POST")!;
  expect(JSON.parse(req[1].body)).toMatchObject({
    action: "save",
    rows: [{ id: row.id, dkp_revision: 1, Pembudidaya: "15" }],
  });
  await screen.findByText("Halbar");
  fireEvent.click(screen.getByRole("button", { name: "Sampah" }));
  fireEvent.click(await screen.findByRole("button", { name: "Pulihkan" }));
  expect(screen.getByRole("dialog").textContent).toContain("Halbar");
});
