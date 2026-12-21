// @vitest-environment dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Chart as ChartJS } from "chart.js";
import { chartLayout } from "./DataChart";
import DataExplorerPage from "@/app/datanew/page";
import VisualizationPage from "@/app/datanew/[name]/page";
import DataExplorerLayout from "@/app/datanew/layout";
import { apdesk, budidaya, ekologi, kakap, sosek } from "@/app/datanew/routes";
import PerikananCatch from "./PerikananCatch";
import PerikananApdesk from "./PerikananApdesk";
import SosekPekerjaan from "./SosekPekerjaan";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/supabase/supabaseClient", () => {
  const apdeskRows = [
    { Tahun: 2025, Ikan: "Kakap", "HALMAHERA BARAT": 12 },
    { Tahun: 2025, Ikan: "Kakap", "KOTA TERNATE": "3" },
    { Tahun: 2025, Ikan: "Tuna", "KOTA TERNATE": 6 },
    { Tahun: 2025, Ikan: "Teri", "KOTA TERNATE": "0" },
    { Tahun: 2025, Ikan: "Kerapu", "KOTA TERNATE": null },
    { Tahun: 2024, Ikan: "Albakora (Thunnus alalunga)", "KOTA TERNATE": 6301 },
    {
      Tahun: 2024,
      Ikan: "Baronang  (Siganus argenteus)",
      "HALMAHERA SELATAN": 33950,
    },
    { Tahun: 2022, Ikan: "Kakap", "HALMAHERA BARAT": 0 },
    { Tahun: 2022, Ikan: "Teri", "KOTA TERNATE": 7 },
    { Tahun: 2022, Ikan: "Tuna", "KOTA TERNATE": 9 },
    { Tahun: 2023, Ikan: "Tuna", "KOTA TERNATE": 0 },
  ].map((row) => ({ ...row, Landing: "Pelabuhan" }));
  const data = ["Pelabuhan", "Non-pelabuhan"].map((Landing, i) => ({
    Landing,
    Tahun: 2024 + i,
    Subwpp: "715 A",
    KKPD: "Gurici",
    Species: "Lutjanus malabaricus",
    Family: "Lutjanidae",
    "Total Tangkapan": 12345,
    CPUE: 80,
    SPR: 0.25,
    Ikan: "Kakap",
    "HALMAHERA BARAT": 50,
    Kabupaten: "Halmahera Barat",
    Pembudidaya: 12,
    "Total Produksi": 20,
    "Luas Lahan": 120,
    Nelayan: 80,
    Informal: 20,
    Pendapatan: 1000000,
    "Kualitas hidup": 75,
  }));
  return {
    supabase: {
      from: (table: string) => ({
        select: () => ({
          data: table === "perikanan_apdesk" ? [...apdeskRows, data[1]] : data,
          range: () => ({ data }),
        }),
      }),
      rpc: () => ({
        data: {
          options: { subwpp: ["715 A"], species: ["Kakap"], year: [2025] },
          bins: [{ lower: 9, upper: 10, frequency: 4 }],
          parameters: { lm: 9 },
        },
      }),
    },
  };
});

// Exercise the real chart controllers and plugins without a browser canvas.
const observers = new Map<
  ResizeObserver,
  { callback: ResizeObserverCallback; target: Element }
>();
function resize(width: number) {
  act(() => {
    observers.forEach(({ callback, target }, observer) => {
      callback(
        [
          {
            target,
            contentRect: { width, height: 300 },
          } as ResizeObserverEntry,
        ],
        observer,
      );
    });
  });
}
beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private callback: ResizeObserverCallback) {}
      observe(target: Element) {
        observers.set(this as unknown as ResizeObserver, {
          callback: this.callback,
          target,
        });
      }
      disconnect() {
        observers.delete(this as unknown as ResizeObserver);
      }
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    function (this: HTMLCanvasElement) {
      const context = {
        canvas: this,
        measureText: (text: string) => ({ width: String(text).length * 7 }),
      };
      return new Proxy(context, {
        get: (target, key) => Reflect.get(target, key) ?? (() => {}),
      }) as unknown as CanvasRenderingContext2D;
    },
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 272, 300),
  );
  ChartJS.defaults.animation = false;
});
afterEach(() => {
  cleanup();
  observers.clear();
  vi.unstubAllGlobals();
});

describe("DashDataNew", () => {
  it.each([
    ["Catch", "perikanan-kakap-catch", 2],
    ["CPUE", "perikanan-kakap-cpue", 1],
    ["SPR", "perikanan-kakap-spr", 1],
    ["Length Frequency", "perikanan-kakap-length-frequency", 1],
    ["Pelabuhan", "perikanan-apdesk-pelabuhan", 2],
    ["Non-pelabuhan", "perikanan-apdesk-non-pelabuhan", 2],
    ["Pembudidaya", "perikanan-budidaya-pembudidaya", 1],
    ["Luas Lahan", "perikanan-budidaya-luas-lahan", 1],
    ["Produksi", "perikanan-budidaya-produksi", 1],
    ["Pekerjaan", "sosek-pekerjaan", 1],
    ["KAP", "sosek-kap", 2],
    ["Ekonomi", "sosek-ekonomi", 1],
  ] as const)(
    "renders public %s charts and expandable tables without a profile",
    async (page, name, count) => {
      const content = await VisualizationPage({
        params: Promise.resolve({ name }),
      });
      render(<DataExplorerLayout>{content}</DataExplorerLayout>);
      const buttons = await screen.findAllByRole("button", {
        name: "Tampilkan Tabel",
      });
      expect(buttons).toHaveLength(count);
      expect(screen.getByDisplayValue(page)).toBeTruthy();
      await waitFor(() => {
        for (const canvas of screen.getAllByRole("img")) {
          expect(ChartJS.getChart(canvas as HTMLCanvasElement)).toBeDefined();
        }
      });
      resize(272);
      const charts = screen.getAllByRole("img");
      expect(charts).toHaveLength(count);
      for (const canvas of charts) {
        const chart = ChartJS.getChart(canvas as HTMLCanvasElement);
        expect(chart?.chartArea.width).toBeGreaterThan(0);
        expect(chart?.chartArea.height).toBeGreaterThan(0);
        expect(canvas.parentElement?.style.height).toBe("270px");
      }
      for (const button of buttons) fireEvent.click(button);
      expect(screen.getAllByRole("table")).toHaveLength(count);
      if (page === "Ekonomi") {
        expect(screen.getByRole("img").getAttribute("aria-label")).toBe(
          "Pendapatan, Pengeluaran, dan Net Income",
        );
        expect(
          screen.getAllByRole("columnheader").map((cell) => cell.textContent),
        ).toEqual(["Tahun", "Pendapatan", "Pengeluaran", "Net income"]);
      }
      resize(700);
      expect(screen.getAllByRole("img")[0].parentElement?.style.height).toBe(
        "380px",
      );
      resize(1100);
      expect(screen.getAllByRole("img")).toHaveLength(count);
    },
  );

  it("only offers fish with positive catch for the first Apdesk chart's year and landing", async () => {
    render(<PerikananApdesk landing="Pelabuhan" />);
    const fish = (await screen.findByLabelText("Ikan")) as HTMLSelectElement;
    const [year, secondYear] = screen.getAllByLabelText("Tahun");
    const options = () => Array.from(fish.options, (option) => option.value);
    await waitFor(() => expect(options()).toEqual(["Kakap", "Tuna"]));
    expect(fish.value).toBe("Kakap");
    expect(screen.getByText("15 kg")).toBeTruthy();
    fireEvent.change(year, { target: { value: "2022" } });
    expect(options()).toEqual(["Teri", "Tuna"]);
    expect(fish.value).toBe("Teri");
    expect(screen.getByText("7 kg")).toBeTruthy();
    expect(secondYear).toHaveProperty("value", "2025");
    fireEvent.change(fish, { target: { value: "Tuna" } });
    fireEvent.change(year, { target: { value: "2025" } });
    expect(fish.value).toBe("Tuna");
    expect(screen.getByText("6 kg")).toBeTruthy();
    fireEvent.change(year, { target: { value: "2023" } });
    expect(fish.disabled).toBe(true);
    expect(fish.value).toBe("");
    expect(screen.getByText("Tidak ada data")).toBeTruthy();
    expect(screen.getByText("0 kg")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Lokasi pendaratan"), {
      target: { value: "Non-pelabuhan" },
    });
    expect(options()).toEqual(["Kakap"]);
    expect(fish.disabled).toBe(false);
    expect(screen.getAllByText("50 kg")).toHaveLength(2);
  });

  it("keeps Baronang selected when the Pelabuhan record contains extra spaces", async () => {
    render(<PerikananApdesk landing="Pelabuhan" />);
    const fish = (await screen.findByLabelText("Ikan")) as HTMLSelectElement;
    fireEvent.change(screen.getAllByLabelText("Tahun")[0], {
      target: { value: "2024" },
    });
    expect(fish.value).toBe("Albakora (Thunnus alalunga)");
    const baronang = screen.getByRole("option", {
      name: "Baronang (Siganus argenteus)",
    }) as HTMLOptionElement;
    fireEvent.change(fish, { target: { value: baronang.value } });
    expect(fish.value).toBe("Baronang (Siganus argenteus)");
    expect(screen.getByText("33,950 kg")).toBeTruthy();
    fireEvent.click(
      screen.getAllByRole("button", { name: "Tampilkan Tabel" })[0],
    );
    expect(
      screen.getByRole("cell", { name: "HALMAHERA SELATAN" }),
    ).toBeTruthy();
  });

  it("keeps Subwpp on chart changes and links to a valid Budidaya page", async () => {
    render(<PerikananCatch />);
    await screen.findByDisplayValue("715 A");
    fireEvent.change(screen.getByLabelText("Visualisasi"), {
      target: { value: "SPR" },
    });
    expect(router.push).toHaveBeenCalledWith(
      "/datanew/perikanan-kakap-spr?subwpp=715%20A",
    );
    fireEvent.change(screen.getByLabelText("Dataset Perikanan"), {
      target: { value: "Budidaya" },
    });
    expect(router.push).toHaveBeenCalledWith(
      "/datanew/perikanan-budidaya-pembudidaya",
    );
  });

  it.each([
    ["Perikanan", "Data Perikanan Budidaya", budidaya],
    ["Perikanan", "Data Perikanan Tangkap Apdesk", apdesk],
    ["Perikanan", "Kakap Kerapu", kakap],
    ["Sosial Ekonomi", "Data Sosek Dalam KKPD", sosek],
    ["Ekologi", "Data Ekologi KKPD", ekologi],
  ] as const)(
    "shows a spinner only on the pending %s item in %s",
    async (category, panel, pages) => {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            Response.json([{ label: "Mare", value: "Pulau Mare" }]),
          ),
      );
      render(<DataExplorerPage />);
      fireEvent.click(screen.getByText(category));
      fireEvent.click(screen.getByText(panel));
      if (category === "Ekologi") await screen.findByDisplayValue("Mare");
      if (category === "Sosial Ekonomi")
        await screen.findByDisplayValue("Gurici");
      if (panel === "Kakap Kerapu") await screen.findByDisplayValue("715 A");
      for (const label of Object.keys(pages)) {
        const button = screen.getByRole("button", { name: label });
        let finish!: () => void;
        const navigation = new Promise<void>((resolve) => {
          finish = resolve;
        });
        router.push.mockClear().mockReturnValueOnce(navigation);
        fireEvent.click(button);
        expect(button.getAttribute("aria-busy")).toBe("true");
        expect(button).toHaveProperty("disabled", true);
        expect(screen.getByRole("status").textContent).toContain(label);
        expect(button.querySelector(".animate-spin")).toBeTruthy();
        fireEvent.click(button);
        expect(router.push).toHaveBeenCalledTimes(1);
        await act(async () => finish());
        expect(screen.queryByRole("status")).toBeNull();
        expect(button).toHaveProperty("disabled", false);
      }
    },
  );

  it("expands Rantai Dingin and navigates only from its map button", () => {
    render(<DataExplorerPage />);
    fireEvent.click(screen.getByText("Perikanan"));
    const toggle = screen.getByRole("button", {
      name: "Rantai Dingin",
      expanded: false,
    });
    const mapButton = { name: "Peta Rantai Dingin" };
    expect(screen.queryByRole("button", mapButton)).toBeNull();
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(router.push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", mapButton));
    expect(router.push).toHaveBeenCalledWith(
      "/datanew/perikanan-rantai-dingin",
    );
    fireEvent.click(toggle);
    expect(screen.queryByRole("button", mapButton)).toBeNull();
  });

  it("keeps the KKPD selected in the explorer", async () => {
    render(<DataExplorerPage />);
    fireEvent.click(screen.getByText("Sosial Ekonomi"));
    fireEvent.click(screen.getByText("Data Sosek Dalam KKPD"));
    await screen.findByDisplayValue("Gurici");
    fireEvent.click(screen.getByText("KAP"));
    expect(router.push).toHaveBeenCalledWith("/datanew/sosek-kap?kkpd=Gurici");
  });

  it("opens all three ecology pages for the selected MPA", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json([
          { label: "Guraici", value: "Kepulauan Guraici" },
          { label: "Morotai", value: "Pulau Rao - Tanjung Dehegila" },
        ]),
      ),
    );
    render(<DataExplorerPage />);
    fireEvent.click(screen.getByText("Ekologi"));
    fireEvent.click(screen.getByText("Data Ekologi KKPD"));
    const option = (await screen.findByRole("option", {
      name: "Morotai",
    })) as HTMLOptionElement;
    fireEvent.change(screen.getByLabelText("KKPD"), {
      target: { value: option.value },
    });
    fireEvent.click(screen.getByText("Lamun"));
    expect(router.push).toHaveBeenCalledWith(
      "/datanew/ekologi-lamun?kkpd=Pulau%20Rao%20-%20Tanjung%20Dehegila",
    );
    fireEvent.click(screen.getByRole("button", { name: "Mangrove" }));
    expect(router.push).toHaveBeenLastCalledWith(
      "/datanew/ekologi-mangrove?kkpd=Pulau%20Rao%20-%20Tanjung%20Dehegila",
    );
    fireEvent.click(screen.getByRole("button", { name: "Terumbu Karang" }));
    expect(router.push).toHaveBeenLastCalledWith(
      "/datanew/ekologi-terumbu-karang?kkpd=Pulau%20Rao%20-%20Tanjung%20Dehegila",
    );
  });

  it("uses public URLs for all three fisheries groups", async () => {
    render(<DataExplorerPage />);
    fireEvent.click(screen.getByText("Perikanan"));
    fireEvent.click(screen.getByText("Data Perikanan Budidaya"));
    fireEvent.click(screen.getByText("Produksi"));
    expect(router.push).toHaveBeenLastCalledWith(
      "/datanew/perikanan-budidaya-produksi",
    );
    fireEvent.click(screen.getByText("Data Perikanan Tangkap Apdesk"));
    fireEvent.click(screen.getByText("Non-pelabuhan"));
    expect(router.push).toHaveBeenLastCalledWith(
      "/datanew/perikanan-apdesk-non-pelabuhan?landing=Non-pelabuhan",
    );
    fireEvent.click(screen.getByText("Kakap Kerapu"));
    await screen.findByDisplayValue("715 A");
    fireEvent.click(screen.getByText("Length Frequency"));
    expect(router.push).toHaveBeenLastCalledWith(
      "/datanew/perikanan-kakap-length-frequency?subwpp=715%20A",
    );
  });

  it("shows interactive percentage labels on narrow pie charts", async () => {
    render(<SosekPekerjaan />);
    const item = await screen.findByRole("button", { name: /Nelayan.*80.00%/ });
    fireEvent.click(item);
    expect(item.getAttribute("aria-pressed")).toBe("false");
    expect(
      ChartJS.getChart(
        screen.getByRole("img") as HTMLCanvasElement,
      )?.getDataVisibility(1),
    ).toBe(false);
  });

  it("bounds dense plots and retains desktop height", () => {
    expect(chartLayout(272, 480, 30, 42).minWidth).toBeGreaterThan(272);
    expect(chartLayout(272, 480, 5000, 42).minWidth).toBeLessThanOrEqual(3000);
    expect(chartLayout(320, 480, 120, 0).minWidth).toBe(0);
    expect(chartLayout(1100, 480, 10, 42)).toMatchObject({
      minWidth: 0,
      height: 480,
    });
  });
});
