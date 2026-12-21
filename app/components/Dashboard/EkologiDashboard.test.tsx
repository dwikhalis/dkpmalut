// @vitest-environment dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import L from "leaflet";
import { getEcologyRegion } from "@/lib/ekologi/regions";
import { areaStyles, selectionColor, featureValues } from "./ekologiDisplay";
import EkologiDashboard from "./EkologiDashboard";

const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("leaflet/dist/leaflet.css", () => ({}));
vi.mock("next/dynamic", async () => {
  const { default: EkologiMap } = await import("./EkologiMap");
  return { default: () => EkologiMap };
});

beforeEach(() => {
  // jsdom has no layout engine. Give Leaflet a phone-sized viewport.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(284);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(336);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(284);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(336);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it.each(["Lamun", "Mangrove", "Terumbu Karang"] as const)(
  "matches the %s legend and restores the outline after selection",
  (ecosystem) => {
    const data = getEcologyRegion(ecosystem, "Pulau Mare");
    const { container } = render(
      <EkologiDashboard {...data} offline={false} />,
    );
    const style = areaStyles[ecosystem];
    const legend = screen.getByText(style.label).querySelector("rect")!;
    const polygon = container.querySelector("path.leaflet-interactive")!;
    for (const element of [legend, polygon]) {
      expect(element.getAttribute("fill")).toBe(style.fill);
      expect(element.getAttribute("stroke")).toBe(style.stroke);
    }
    fireEvent.click(screen.getAllByRole("radio")[0]);
    expect(polygon.getAttribute("stroke")).toBe(selectionColor);
    expect(polygon.getAttribute("fill")).toBe(style.fill);
    fireEvent.click(screen.getByText("Lihat semua"));
    expect(polygon.getAttribute("stroke")).toBe(style.stroke);
  },
);

it("uses the mapped MPA names and keeps survey and map years separate", () => {
  const lamunRegions = getEcologyRegion("Lamun").regions;
  expect(lamunRegions).toHaveLength(7);
  const all = lamunRegions.flatMap(({ value }) => {
    const { features } = getEcologyRegion("Lamun", value);
    expect(features.every((f) => f.properties.MPA === value)).toBe(true);
    return features;
  });
  expect(all).toHaveLength(321);
  expect(
    getEcologyRegion("Lamun", "Pulau Makian & Moti").features[0].properties
      .Tahun,
  ).toBe("—");
  expect(
    getEcologyRegion("Lamun", "Pulau Mare").features[0].properties.Tahun,
  ).toBe("2024");
});

const pataniSayafi = "Patani-Bicoli & Pulau Sayafi";

it.each([
  ["Lamun", 85, 1286.5, "2022", "—"],
  ["Mangrove", 85, 1407.06, "2017", "Citra Spot 6/7 Tahun 2015-2017"],
  ["Terumbu Karang", 55, 2270.82, "2022", "—"],
] as const)(
  "loads the Patani-Sayafi %s polygons",
  (ecosystem, count, area, year, source) => {
    const data = getEcologyRegion(ecosystem, pataniSayafi, [
      { KKPD: "Patani-Bicoli dan Pulau Sayafi", Tahun: "2022", Luas: area },
    ]);
    expect(data.surveys[0].Tahun).toBe("2022");
    expect(data.features).toHaveLength(count);
    expect(
      data.features.reduce((sum, f) => sum + f.properties.Luas, 0),
    ).toBeCloseTo(area, 2);
    for (const { properties } of data.features) {
      expect(properties).toMatchObject({
        MPA: pataniSayafi,
        Tahun: year,
        Sumber: source,
      });
    }
  },
);

it("opens the Patani-Sayafi map from the older survey name", () => {
  const kkpd = "Patani-Bicoli dan Pulau Sayafi";
  const stats = {
    KKPD: kkpd,
    region: { name: "Patani Sayafi" },
    Tahun: "2022",
    Luas: 1286.5,
    "Jumlah Jenis": null,
    Tutupan: null,
    Kondisi: null,
  };
  const data = getEcologyRegion("Lamun", kkpd, [stats]);
  const { container } = render(<EkologiDashboard {...data} offline={false} />);
  expect(screen.getByRole("heading", { name: "Ekologi" })).toBeTruthy();
  expect(screen.getAllByRole("combobox")).toEqual([
    screen.getByLabelText("KKPD"),
    screen.getByLabelText("Visualisasi"),
    screen.getByLabelText("Tahun Survey"),
  ]);
  expect(screen.getByDisplayValue("Patani Sayafi")).toHaveProperty(
    "value",
    pataniSayafi,
  );
  const pages = screen.getByLabelText("Visualisasi") as HTMLSelectElement;
  expect(Array.from(pages.options, (option) => option.value)).toEqual([
    "Lamun",
    "Mangrove",
    "Terumbu Karang",
  ]);
  fireEvent.change(pages, { target: { value: "Mangrove" } });
  expect(router.push).toHaveBeenCalledWith(
    "/datanew/ekologi-mangrove?kkpd=Patani-Bicoli%20%26%20Pulau%20Sayafi",
  );
  expect(screen.getByText("1.286,5")).toBeTruthy();
  expect(screen.getAllByRole("radio")).toHaveLength(85);
  expect(container.querySelectorAll("path.leaflet-interactive")).toHaveLength(
    85,
  );
  const mapOnly = getEcologyRegion("Lamun", "Kepulauan Sula", [stats]);
  expect(mapOnly.surveys).toEqual([]);
  expect(mapOnly.features).toHaveLength(37);
});

it("disables the year filter for a KKPD without surveys", () => {
  const data = getEcologyRegion("Lamun", "Pulau Mare");
  render(<EkologiDashboard {...data} offline={false} />);
  expect(screen.getByLabelText("Tahun Survey")).toHaveProperty(
    "disabled",
    true,
  );
  expect(screen.getByText(/Data survei belum tersedia/)).toBeTruthy();
  expect(screen.getAllByRole("radio")).toHaveLength(7);
});

it("switches Lamun statistics by year without changing the selected map area", () => {
  const KKPD = "Pulau Mare";
  const data = getEcologyRegion("Lamun", KKPD, [
    {
      KKPD,
      Tahun: "2025",
      Luas: 46.63,
      Tutupan: 0.3427,
      Kondisi: "Kurang Kaya",
    },
    { KKPD: "Kepulauan Sula", Tahun: "2024", Luas: 125 },
    { KKPD, Tahun: "2026", Luas: 51.25, Tutupan: 0.7, Kondisi: "Kaya" },
    { KKPD, Tahun: "2025", Luas: 46.63 },
  ]);
  render(<EkologiDashboard {...data} offline />);
  const filter = screen.getByLabelText("Tahun Survey") as HTMLSelectElement;
  expect(Array.from(filter.options, (option) => option.value)).toEqual([
    "2026",
    "2025",
  ]);
  expect(filter.value).toBe("2026");
  const yearCard = filter.closest("dd")!;
  const yearText = yearCard.querySelector("span[aria-hidden='true']");
  expect(yearText?.textContent).toBe("2026");
  expect(yearCard.querySelector("svg")).toBeTruthy();
  expect(screen.getByText("51,25")).toBeTruthy();
  const area = screen.getAllByRole("radio")[0];
  fireEvent.click(area);
  fireEvent.change(filter, { target: { value: "2025" } });
  expect(yearText?.textContent).toBe("2025");
  expect(screen.getByText("46,63")).toBeTruthy();
  expect(screen.getByText("34,27%")).toBeTruthy();
  expect(screen.getByText("Kurang Kaya")).toBeTruthy();
  expect(screen.queryByText("51,25")).toBeNull();
  expect(area).toHaveProperty("checked", true);
  expect(screen.getByText("Salinan CSV")).toBeTruthy();
});

it("updates the MERMAID link with the selected reef survey", () => {
  const KKPD = "Pulau Mare";
  const link = "https://explore.datamermaid.org/?lat=0.5";
  const data = getEcologyRegion("Terumbu Karang", KKPD, [
    { KKPD, Tahun: "2025", Luas: 120, Link: link },
    { KKPD, Tahun: "2024", Luas: 117.47, Link: null },
  ]);
  render(<EkologiDashboard {...data} offline={false} />);
  expect(
    screen.getByRole("link", { name: /MERMAID/ }).getAttribute("href"),
  ).toBe(link);
  fireEvent.change(screen.getByLabelText("Tahun Survey"), {
    target: { value: "2024" },
  });
  expect(screen.queryByRole("link", { name: /MERMAID/ })).toBeNull();
  expect(screen.getByText("Belum tersedia")).toBeTruthy();
  expect(screen.getByText("117,47")).toBeTruthy();
});

it("shows the missing map message for a survey-only KKPD", () => {
  const kkpd = "Survey only";
  const data = getEcologyRegion("Lamun", kkpd, [
    { KKPD: kkpd, Tahun: "2022", Luas: 50 },
  ]);
  render(<EkologiDashboard {...data} offline={false} />);
  expect(
    screen.getByText(/Peta dan tabel area lamun belum tersedia/),
  ).toBeTruthy();
  expect(screen.queryByRole("table")).toBeNull();
});

it("shows only the two reef statistics and opens the selected KKPD's MERMAID map in a new tab", () => {
  const kkpd = "Pulau Mare";
  const link =
    "https://explore.datamermaid.org/?lat=0.5764&lng=127.392&zoom=13";
  const data = getEcologyRegion("Terumbu Karang", kkpd, [
    {
      KKPD: "Kepulauan Sula",
      Tahun: null,
      Luas: null,
      Link: "https://explore.datamermaid.org/?lat=-2",
    },
    {
      KKPD: kkpd,
      region: { name: "Mare" },
      Tahun: "2024",
      Luas: 117.47,
      Link: link,
    },
  ]);
  const all = data.regions.flatMap(
    ({ value }) => getEcologyRegion("Terumbu Karang", value).features,
  );
  expect(all).toHaveLength(604);
  expect(all.every((f) => Number.isFinite(f.properties.Luas))).toBe(true);
  const { container } = render(<EkologiDashboard {...data} offline={false} />);
  expect(screen.getByDisplayValue("Mare")).toHaveProperty("value", kkpd);
  expect(screen.getByDisplayValue("Terumbu Karang")).toBeTruthy();
  expect(
    [...container.querySelectorAll("dl dd")].map(
      (node) => node.firstChild?.textContent,
    ),
  ).toEqual(["2024", "117,47"]);
  const card = screen.getByRole("link", { name: /MERMAID/ });
  expect(card.getAttribute("href")).toBe(link);
  expect(card.getAttribute("target")).toBe("_blank");
  expect(card.getAttribute("rel")).toContain("noopener");
  expect(card.querySelector("img")?.getAttribute("src")).toBe(
    "/assets/mermaid_logo.svg",
  );
  expect(screen.getAllByRole("radio")).toHaveLength(11);
  fireEvent.change(screen.getByLabelText("KKPD"), {
    target: { value: "Kepulauan Sula" },
  });
  expect(router.replace).toHaveBeenCalledWith(
    "/datanew/ekologi-terumbu-karang?kkpd=Kepulauan%20Sula",
    { scroll: false },
  );
});

it.each([null, "https://example.org/"])(
  "shows an unavailable reef card for link %s",
  (Link) => {
    const kkpd = "Patani-Bicoli dan Pulau Sayafi";
    const data = getEcologyRegion("Terumbu Karang", kkpd, [
      { KKPD: kkpd, Tahun: "2022", Luas: 2270.82, Link },
    ]);
    render(<EkologiDashboard {...data} offline={false} />);
    expect(screen.queryByRole("link", { name: /MERMAID/ })).toBeNull();
    expect(screen.getByText("Belum tersedia")).toBeTruthy();
    expect(screen.getByText("2.270,82")).toBeTruthy();
    expect(screen.getAllByRole("radio")).toHaveLength(55);
  },
);

it("matches the Mangrove MPA to the older Makian survey name", () => {
  const kkpd = "Pulau Makian & Moti";
  const data = getEcologyRegion("Mangrove", kkpd, [
    {
      KKPD: kkpd,
      region: { name: "Makian Moti" },
      Tahun: "2026",
      Luas: 0.05,
      "Jumlah Jenis": 7,
      Tutupan: 0.8554,
      Kerapatan: 566.67,
      Kondisi: "Baik/Jarang",
    },
  ]);
  expect(data.regions.map(({ value }) => value).sort()).toEqual([
    "Kepulauan Guraici",
    "Kepulauan Sula",
    "Kepulauan Widi",
    pataniSayafi,
    "Pulau Makian & Pulau Moti",
    "Pulau Mare",
    "Pulau Rao - Tanjung Dehegila",
  ]);
  const all = data.regions.flatMap(
    ({ value }) => getEcologyRegion("Mangrove", value).features,
  );
  expect(all).toHaveLength(340);
  expect(all.every((f) => Number.isFinite(f.properties.Luas))).toBe(true);
  expect(data.features).toHaveLength(25);
  expect(featureValues(data.features[0])).toEqual([
    "Pulau Makian & Pulau Moti",
    "7,6935",
    "Sentinel 2",
    "2024",
  ]);
  const { container } = render(<EkologiDashboard {...data} offline={false} />);
  expect(screen.getByDisplayValue("Makian Moti")).toHaveProperty(
    "value",
    "Pulau Makian & Pulau Moti",
  );
  expect(screen.getByDisplayValue("Mangrove")).toBeTruthy();
  expect(
    [...container.querySelectorAll("dl dd")].map(
      (node) => node.firstChild?.textContent,
    ),
  ).toEqual(["2026", "0,05", "7", "85,54%", "566,67", "Baik/Jarang"]);
  const radios = screen.getAllByRole("radio");
  expect(radios).toHaveLength(25);
  fireEvent.click(radios[0]);
  expect(
    container.querySelector(".leaflet-popup-content")?.textContent,
  ).toContain("7,6935");
  fireEvent.change(screen.getByLabelText("KKPD"), {
    target: { value: "Pulau Mare" },
  });
  expect(router.replace).toHaveBeenCalledWith(
    "/datanew/ekologi-mangrove?kkpd=Pulau%20Mare",
    { scroll: false },
  );
  fireEvent.change(screen.getByLabelText("Visualisasi"), {
    target: { value: "Lamun" },
  });
  expect(router.push).toHaveBeenCalledWith(
    "/datanew/ekologi-lamun?kkpd=Pulau%20Makian%20%26%20Pulau%20Moti",
  );
});

it("links Leaflet hover, click, table selection and the KKPD overview", async () => {
  const data = getEcologyRegion("Lamun", "Pulau Mare");
  const fit = vi.spyOn(L.Map.prototype, "fitBounds");
  const { container } = render(
    <EkologiDashboard
      {...data}
      surveys={[
        {
          KKPD: data.kkpd,
          Tahun: "2025",
          Luas: 46.63,
          "Jumlah Jenis": 9,
          Tutupan: 0.3427,
          Kondisi: "Kurang Kaya",
        },
      ]}
      offline={false}
    />,
  );
  expect(screen.getByText("34,27%")).toBeTruthy();
  expect(screen.getByLabelText("Tahun Survey")).toHaveProperty("value", "2025");
  expect(container.querySelectorAll("dl dd")).toHaveLength(5);
  const radios = screen.getAllByRole("radio") as HTMLInputElement[];
  expect(radios).toHaveLength(7);
  await waitFor(() =>
    expect(container.querySelectorAll("path.leaflet-interactive")).toHaveLength(
      7,
    ),
  );
  const paths = container.querySelectorAll("path.leaflet-interactive");
  const last = paths[6];
  const map = fit.mock.contexts[0];
  if (!(map instanceof L.Map)) throw new Error("Expected a Leaflet map");
  const zoom = map.getZoom();
  const mouse = { clientX: 140, clientY: 160 };
  fireEvent.mouseOver(last, mouse);
  const tooltip = container.querySelector(".leaflet-tooltip");
  for (const value of featureValues(data.features[6]))
    expect(tooltip?.textContent).toContain(value);
  fireEvent.mouseOut(last, mouse);
  expect(container.querySelector(".leaflet-tooltip")).toBeNull();
  const row = radios[6].closest("tr")!;
  vi.spyOn(row, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 550, 284, 44),
  );
  fireEvent.click(last, mouse);
  fireEvent.mouseOut(last, mouse);
  expect(
    container.querySelector(".leaflet-popup-content")?.textContent,
  ).toContain("Sentinel 2");
  expect(last.getAttribute("stroke")).toBe(selectionColor);
  expect(radios[6].checked).toBe(true);
  expect(row.style.backgroundColor).toBe("rgb(56, 213, 255)");
  expect(screen.getByLabelText("Tabel area lamun").scrollTop).toBeGreaterThan(
    0,
  );
  fireEvent.click(radios[0]);
  expect(paths[0].getAttribute("stroke")).toBe(selectionColor);
  expect(last.getAttribute("stroke")).not.toBe(selectionColor);
  expect(map.getZoom()).toBeGreaterThan(zoom);
  expect(
    container.querySelector(".leaflet-popup-content")?.textContent,
  ).toContain(featureValues(data.features[0])[1]);
  fireEvent.click(screen.getByText("Lihat semua"));
  expect(map.getZoom()).toBe(zoom);
  expect(container.querySelector(".leaflet-popup")).toBeNull();
  expect(radios.some((input) => input.checked)).toBe(false);
  fireEvent.change(screen.getByLabelText("KKPD"), {
    target: { value: "Pulau Makian & Pulau Moti" },
  });
  expect(router.replace).toHaveBeenCalledWith(
    "/datanew/ekologi-lamun?kkpd=Pulau%20Makian%20%26%20Pulau%20Moti",
    { scroll: false },
  );
});
