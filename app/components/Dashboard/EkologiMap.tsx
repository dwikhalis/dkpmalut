"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { EcologyFeature } from "@/lib/ekologi/regions";
import type { Ecosystem } from "@/app/datanew/routes";
import {
  areaFillOpacity,
  areaStyles,
  fieldNames,
  featureValues,
  selectionColor,
  type Selection,
} from "./ekologiDisplay";

type Props = {
  ecosystem: Ecosystem;
  features: EcologyFeature[];
  selection: Selection;
  onSelect: (selection: Selection) => void;
  overview: number;
};

function details(feature: EcologyFeature) {
  const list = document.createElement("dl");
  list.className =
    "grid w-44 grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 whitespace-normal text-xs leading-4 text-stone-900";
  const values = featureValues(feature);
  fieldNames.forEach((field, i) => {
    const key = document.createElement("dt");
    key.className = "font-semibold";
    key.textContent = field;
    const value = document.createElement("dd");
    value.textContent = values[i];
    list.append(key, value);
  });
  return list;
}

export default function EkologiMap({
  ecosystem,
  features,
  selection,
  onSelect,
  overview,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const focus = useRef<((next: Selection) => void) | null>(null);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const map = L.map(element, {
      scrollWheelZoom: false,
      zoomSnap: 0.25,
      maxZoom: 21,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxNativeZoom: 19,
      maxZoom: 21,
    }).addTo(map);

    const hover = L.tooltip({
      direction: "center",
      opacity: 1,
      offset: [0, 0],
    });
    const popup = L.popup({
      closeOnClick: false,
      autoClose: false,
      autoPanPadding: [12, 12],
      maxWidth: 190,
    });
    let current: Selection = null;
    function moveHover(event: L.LeafletMouseEvent) {
      const { x, y } = event.containerPoint;
      const size = map.getSize();
      const left = Math.min(size.x - 104, Math.max(104, x));
      hover.setLatLng(
        map.containerPointToLatLng([left, y < 135 ? y + 72 : y - 72]),
      );
    }

    const { stroke, fill } = areaStyles[ecosystem];
    const polygonStyle = {
      color: stroke,
      weight: 2,
      fillColor: fill,
      fillOpacity: areaFillOpacity,
    };
    const layers = features.map((feature, index) => {
      const layer = L.GeoJSON.geometryToLayer(feature) as L.Polygon;
      layer.setStyle(polygonStyle);
      layer.on("mouseover", (event: L.LeafletMouseEvent) => {
        if (current?.index === index) return;
        hover.setContent(details(feature));
        moveHover(event);
        hover.addTo(map);
      });
      layer.on("mousemove", (event: L.LeafletMouseEvent) => {
        if (hover.isOpen()) moveHover(event);
      });
      layer.on("mouseout", () => hover.remove());
      layer.on("click", (event: L.LeafletMouseEvent) => {
        onSelect({ index, point: [event.latlng.lat, event.latlng.lng] });
      });
      return layer;
    });
    const group = L.featureGroup(layers).addTo(map);
    const extent = group.getBounds();
    function fit() {
      if (current && !current.point) {
        // Reserve space for the pinned popup above the selected polygon.
        map.fitBounds(layers[current.index].getBounds(), {
          animate: false,
          paddingTopLeft: [20, 156],
          paddingBottomRight: [20, 28],
          maxZoom: 21,
        });
      } else {
        map.fitBounds(extent, { animate: false, padding: [24, 28] });
      }
    }

    focus.current = (next) => {
      hover.remove();
      if (current) layers[current.index].setStyle(polygonStyle);
      current = next;
      if (!next) {
        popup.remove();
        fit();
        return;
      }
      const layer = layers[next.index];
      layer.setStyle({ color: selectionColor, weight: 4 }).bringToFront();
      if (!next.point) fit();
      popup
        .setLatLng(next.point ?? layer.getBounds().getCenter())
        .setContent(details(features[next.index]))
        .openOn(map);
    };

    popup.on("remove", () => {
      if (current) onSelect(null);
    });
    map.on("movestart", () => hover.remove());
    const observer = new ResizeObserver(() => {
      map.invalidateSize({ pan: false });
      if (!current?.point) fit();
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      focus.current = null;
      popup.off("remove");
      map.remove();
    };
  }, [ecosystem, features, onSelect]);

  useEffect(() => {
    focus.current?.(selection);
  }, [ecosystem, features, selection, overview]);

  return (
    <div
      ref={container}
      role="region"
      aria-label={"Peta interaktif " + ecosystem.toLowerCase()}
      className="h-full w-full"
    />
  );
}
