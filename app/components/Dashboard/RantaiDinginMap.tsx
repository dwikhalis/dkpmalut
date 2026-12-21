"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  businessTypes,
  facilities,
  type MappedSite as Site,
  type Facility,
} from "@/lib/fisheries-dashboard/rantaiDingin";

type Props = {
  sites: Site[];
  filters: Facility[];
  selected: Site | null;
  onSelect: (site: Site) => void;
};

// Several operators share the same port. Separate their pins as the map zooms in.
function groupSites(map: L.Map, sites: Site[], spacing: number) {
  const groups: Site[][] = [];
  for (const site of sites) {
    const point = map.project(site.coordinates);
    const nearby = groups.find(
      ([first]) => map.project(first.coordinates).distanceTo(point) < spacing,
    );
    if (nearby) nearby.push(site);
    else groups.push([site]);
  }
  return groups;
}

function markerIcon(group: Site[], filters: Facility[], active: boolean) {
  const root = document.createElement("div");
  root.className =
    "relative flex w-fit rounded-full bg-white shadow-md " +
    (active ? "ring-4 ring-sky-500" : "ring-2 ring-white");
  const pins = filters.length
    ? facilities
        .filter(
          ({ key }) =>
            filters.includes(key) && group.some((s) => s.equipment[key]),
        )
        .map((f) => f.pin)
    : [...new Set(group.map((s) => businessTypes[s.type]))];
  for (const src of pins) {
    const img = document.createElement("img");
    img.src = src;
    img.alt = "";
    img.className = "size-8 rounded-full bg-white [&+img]:-ml-2";
    root.append(img);
  }
  if (group.length > 1) {
    const count = document.createElement("span");
    count.className =
      "absolute -top-2 -right-2 min-w-5 rounded-full bg-sky-950 px-1 text-center text-xs font-semibold leading-5 text-white ring-2 ring-white";
    count.textContent = String(group.length);
    root.append(count);
  }
  const width = pins.length * 24 + 8;
  return L.divIcon({
    html: root,
    className: "rantai-pin",
    iconSize: [width, 32],
    iconAnchor: [width / 2, 16],
  });
}

export default function RantaiDinginMap({
  sites,
  filters,
  selected,
  onSelect,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const instance = useRef<L.Map | null>(null);
  useEffect(() => {
    const element = container.current!;
    const map = L.map(element, {
      scrollWheelZoom: false,
      maxZoom: 21,
      zoomSnap: 0.25,
    });
    instance.current = map;
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxNativeZoom: 19,
      maxZoom: 21,
    }).addTo(map);
    const observer = new ResizeObserver(() =>
      map.invalidateSize({ pan: false }),
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      map.remove();
      instance.current = null;
    };
  }, []);

  useEffect(() => {
    const map = instance.current!;
    const layer = L.layerGroup().addTo(map);
    function draw() {
      layer.clearLayers();
      const spacing = Math.max(50, filters.length * 24 + 18);
      for (const group of groupSites(map, sites, spacing)) {
        const first = group[0];
        const multiple = group.length > 1;
        const active = selected !== null && group.includes(selected);
        const label = multiple
          ? "Perbesar " + group.length + " lokasi"
          : first.name;
        const bounds = L.latLngBounds(group.map((s) => s.coordinates));
        const marker = L.marker(bounds.getCenter(), {
          icon: markerIcon(group, filters, active),
          title: label,
          riseOnHover: true,
          zIndexOffset: active ? 1000 : 0,
        }).addTo(layer);
        marker.getElement()?.setAttribute("aria-label", label);
        marker.on("click", () => {
          if (multiple) {
            const zoom = map.getBoundsZoom(bounds, false, L.point(100, 100));
            map.setView(bounds.getCenter(), Math.max(map.getZoom() + 2, zoom), {
              animate: false,
            });
          } else onSelect(first);
        });
        const tooltip = document.createElement("strong");
        tooltip.textContent = label;
        marker.bindTooltip(tooltip, {
          direction: "top",
          offset: [0, -18],
          permanent: active && !multiple,
        });
      }
    }
    if (selected) map.setView(selected.coordinates, 20, { animate: false });
    else if (sites.length)
      map.fitBounds(
        sites.map((s) => s.coordinates),
        { padding: [48, 48], maxZoom: 17, animate: false },
      );
    else map.setView([0.4, 127.5], 7, { animate: false });
    draw();
    map.on("zoomend", draw);
    return () => {
      map.off("zoomend", draw);
      layer.remove();
    };
  }, [sites, filters, selected, onSelect]);

  return <div ref={container} className="h-full w-full" />;
}
