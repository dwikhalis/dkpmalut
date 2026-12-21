// @vitest-environment dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import RantaiDinginPage from "@/app/datanew/perikanan-rantai-dingin/page";

const router = vi.hoisted(() => ({ push: vi.fn() }));
const query = vi.hoisted(() => ({
  from: vi.fn().mockReturnThis(),
  select: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(),
  abortSignal: vi.fn(),
}));
vi.mock("@/lib/supabase/supabaseClient", () => ({ supabase: query }));
const rows = [
  {
    id: "tobelo",
    Tipe: "UPTD",
    Nama: "BP3D Wilayah II Tobelo",
    lat: 1.712519444,
    lon: 128.017225,
    Alamat: null,
  },
  {
    id: "tiley",
    Tipe: "Korporasi",
    Nama: "CV. Mina Berkah Morotai",
    Alamat: "PPI Desa Tiley",
    Kecamatan: "Morotai Selatan Barat",
    "Kabupaten/Kota": "PULAU MOROTAI",
    lat: "2.199069",
    lon: "128.248323",
  },
  {
    id: "tuada",
    Tipe: "Korporasi",
    Nama: "Koperasi Berkah Lautan Kie Raha",
    lat: 1.053461,
    lon: 127.497284,
    abf: 4,
    abf_jum_unit: 2,
    cs: 30,
    cs_jum_unit: 0,
    es_pabrik: 5,
    es_storage: 5,
    es_storage_jum_unit: 1,
    es_storage_kondisi: "Rusak Berat",
    es_storage_tahun: 2006,
  },
  {
    id: "bobara",
    Tipe: "Korporasi",
    Nama: "Koperasi Bobara Mina",
    lat: 0.814885,
    lon: 127.388888,
    "Kelurahan/Desa": "Dufa-Dufa",
    "Tahun Survey": 2025,
    abf: 2.5,
    abf_jum_unit: "3",
    cs: 100,
    cpf: 1.6,
    cpf_jum_unit: 1,
    cpf_tahun: 2012,
  },
  {
    id: "setia",
    Tipe: "Korporasi",
    Nama: "Koperasi Setia Satu Hati",
    lat: 0.81422,
    lon: 127.388696,
    es_pabrik: 20,
    es_storage: 20,
  },
];
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("leaflet/dist/leaflet.css", () => ({}));
vi.mock("next/dynamic", async () => {
  const { default: Map } = await import("./RantaiDinginMap");
  return { default: () => Map };
});
beforeEach(() => {
  query.abortSignal.mockResolvedValue({ data: rows, error: null });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(380);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function press(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

async function renderPage() {
  const result = render(<RantaiDinginPage />);
  await screen.findByRole("table");
  return result;
}

it("retries a failed Supabase request and handles an empty result", async () => {
  query.abortSignal
    .mockResolvedValueOnce({ data: null, error: { message: "offline" } })
    .mockResolvedValueOnce({ data: [], error: null });
  render(<RantaiDinginPage />);
  await screen.findByRole("alert");
  expect(query.from).toHaveBeenCalledWith("perikanan_rantai_dingin");
  expect(screen.queryByRole("table")).toBeNull();
  press("Coba lagi");
  await screen.findByText("Data Rantai Dingin belum tersedia.");
  expect(query.from).toHaveBeenCalledTimes(2);
});

function summaryTotal() {
  const summary = screen.getByLabelText("Lokasi per tipe");
  return within(summary)
    .getAllByRole("definition")
    .reduce((total, value) => total + Number(value.textContent), 0);
}

it("sums reported facility units for the visible locations", async () => {
  await renderPage();
  const facilities = within(screen.getByLabelText("Jumlah unit tercatat"));
  expect(
    facilities.getAllByRole("term").map((term) => term.textContent),
  ).toEqual([
    "ABF (Air Blast Freezer)",
    "CPF (Contact Plate Freezer)",
    "CS (Cold Storage)",
    "Ice Storage (Penyimpanan Es)",
    "Ice Factory (Pabrik Es)",
  ]);
  const totals = () =>
    facilities.getAllByRole("definition").map((value) => value.textContent);
  expect(totals()).toEqual(["5", "1", "0", "1", "—"]);
  press("CPF");
  expect(totals()).toEqual(["3", "1", "—", "—", "—"]);
  press("Lihat semua");
  expect(totals()).toEqual(["5", "1", "0", "1", "—"]);
});

it("keeps records without coordinates in the table only", async () => {
  query.abortSignal.mockResolvedValueOnce({
    data: [{ ...rows[0], lat: null }, rows[1]],
    error: null,
  });
  await renderPage();
  expect(summaryTotal()).toBe(1);
  fireEvent.click(
    screen.getByRole("radio", { name: "BP3D Wilayah II Tobelo" }),
  );
  expect(screen.getByText("Koordinat belum tersedia")).toBeTruthy();
});

it("shows addresses instead of coordinates in the location table", async () => {
  await renderPage();
  const table = within(screen.getByRole("table"));
  const headers = table.getAllByRole("columnheader");
  expect(headers.slice(0, 5).map((cell) => cell.textContent)).toEqual([
    "Nama",
    "Tipe",
    "Alamat",
    "Kecamatan",
    "Kabupaten/Kota",
  ]);
  expect(
    table.queryByRole("columnheader", { name: /Lintang|Bujur/ }),
  ).toBeNull();
  const row = table.getByText("PPI Desa Tiley").closest("tr")!;
  expect(Array.from(row.cells, (cell) => cell.textContent).slice(0, 5)).toEqual(
    [
      "CV. Mina Berkah Morotai",
      "Korporasi",
      "PPI Desa Tiley",
      "Morotai Selatan Barat",
      "PULAU MOROTAI",
    ],
  );
  expect(table.queryByText(/128\.248323|2\.199069/)).toBeNull();
});

it("uses dedicated pins, combines filters and leaves the full table in place", async () => {
  const { container } = await renderPage();
  expect(screen.getByDisplayValue("Rantai Dingin")).toBeTruthy();
  expect(
    screen.getByRole("heading", { name: "Peta Fasilitas Rantai Dingin" }),
  ).toBeTruthy();
  expect(screen.queryByText(/lokasi di peta/)).toBeNull();
  expect(screen.queryByLabelText("Visualisasi")).toBeNull();
  expect(screen.getAllByRole("radio")).toHaveLength(rows.length);
  for (const [label, file, count] of [
    ["UPTD", "port", 1],
    ["Korporasi", "company", 4],
    ["ABF", "abf", 2],
    ["CPF", "cpf", 1],
    ["CS", "cs", 2],
    ["Ice Storage", "ice_storage", 2],
    ["Ice Factory", "ice_factory", 2],
  ] as const) {
    press(label);
    expect(
      screen.getByRole("button", { name: label, pressed: true }),
    ).toBeTruthy();
    expect(summaryTotal()).toBe(count);
    expect(
      container.querySelector(
        '.rantai-pin img[src="/assets/pin_' + file + '.png"]',
      ),
    ).toBeTruthy();
    press(label);
  }
  press("ABF");
  press("Ice Storage");
  expect(summaryTotal()).toBe(3);
  press("UPTD");
  expect(summaryTotal()).toBe(0);
  expect(container.querySelector(".rantai-pin")).toBeNull();
  expect(screen.getAllByRole("radio")).toHaveLength(rows.length);
  press("Hapus filter");
  expect(summaryTotal()).toBe(rows.length);
  fireEvent.change(screen.getByLabelText("Dataset Perikanan"), {
    target: { value: "Budidaya" },
  });
  expect(router.push).toHaveBeenCalledWith(
    "/datanew/perikanan-budidaya-pembudidaya",
  );
});

it("links pin, details and highlighted rows in both directions", async () => {
  const { container } = await renderPage();
  press("CPF");
  press("Koperasi Bobara Mina");
  const radio = screen.getByRole("radio", { name: "Koperasi Bobara Mina" });
  expect(radio).toHaveProperty("checked", true);
  expect(radio.closest("tr")?.className).toContain("bg-sky-200");
  const details = within(
    screen.getByRole("complementary", { name: "Statistik rantai dingin" }),
  );
  expect(details.getByText("1,6")).toBeTruthy();
  expect(details.getByText("Tahun survei 2025")).toBeTruthy();
  expect(details.getByText("Dufa-Dufa")).toBeTruthy();
  expect(details.getByText("2012")).toBeTruthy();
  expect(details.getByText("0.814885, 127.388888")).toBeTruthy();
  fireEvent.click(
    screen.getByRole("radio", { name: "Koperasi Berkah Lautan Kie Raha" }),
  );
  const storage = details.getByText("Ice Storage").closest("tr")!;
  expect(Array.from(storage.cells, (cell) => cell.textContent)).toEqual([
    "Ice Storage",
    "5",
    "1",
    "Rusak Berat",
    "2006",
  ]);
  expect(container.querySelector(".leaflet-tooltip")?.textContent).toBe(
    "Koperasi Berkah Lautan Kie Raha",
  );
  expect(
    screen.getByRole("button", { name: "CPF", pressed: false }),
  ).toBeTruthy();
  fireEvent.click(
    screen.getByRole("radio", { name: "BP3D Wilayah II Tobelo" }),
  );
  expect(details.getByText("Data fasilitas belum tersedia.")).toBeTruthy();
  press("Lihat semua");
  expect(screen.queryByRole("radio", { checked: true })).toBeNull();
  expect(
    details.getByRole("heading", {
      name: "Fasilitas Rantai Dingin Maluku Utara",
    }),
  ).toBeTruthy();
  expect(details.queryByText("Jumlah lokasi per fasilitas")).toBeNull();
  expect(
    details.getByText(
      "Pilih pin atau baris tabel untuk melihat rincian lokasi.",
    ),
  ).toBeTruthy();
});

it("expands grouped locations at a shared port", async () => {
  const { container } = await renderPage();
  const [group] = await screen.findAllByRole("button", {
    name: /Perbesar .* lokasi/,
  });
  const pins = () => container.querySelectorAll(".rantai-pin").length;
  const before = pins();
  fireEvent.click(group);
  expect(pins()).toBeGreaterThan(before);
  press("Lihat semua");
  expect(pins()).toBe(before);
});
