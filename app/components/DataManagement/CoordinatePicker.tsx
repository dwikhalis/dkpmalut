"use client";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

export default function CoordinatePicker({
  lat,
  lon,
  onChange,
}: {
  lat: string;
  lon: string;
  onChange: (lat: string, lon: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.Marker | null>(null);
  const callback = useRef(onChange);
  useEffect(() => {
    callback.current = onChange;
  }, [onChange]);
  useEffect(() => {
    const instance = L.map(container.current!, {
      scrollWheelZoom: false,
    }).setView([0.8, 127.8], 7);
    map.current = instance;
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(instance);
    function pick(p: L.LatLng) {
      callback.current(p.lat.toFixed(6), p.wrap().lng.toFixed(6));
    }
    instance.on("click", (event) => pick(event.latlng));
    const pin = L.marker([0, 0], {
      draggable: true,
      icon: L.divIcon({
        className: "rounded-full border-2 border-white bg-sky-800 shadow-md",
        iconSize: [20, 20],
      }),
    });
    marker.current = pin;
    pin.on("dragend", () => pick(pin.getLatLng()));
    return () => {
      instance.remove();
      map.current = null;
      marker.current = null;
    };
  }, []);
  useEffect(() => {
    const instance = map.current,
      pin = marker.current;
    if (!instance || !pin) return;
    if (
      !lat ||
      !lon ||
      !(Math.abs(Number(lat)) <= 90 && Math.abs(Number(lon)) <= 180)
    ) {
      pin.remove();
      return;
    }
    const point = L.latLng(Number(lat), Number(lon));
    pin.setLatLng(point).addTo(instance);
    if (!instance.getBounds().contains(point)) instance.panTo(point);
  }, [lat, lon]);
  return (
    <div className="col-span-full">
      <p className="mb-2 text-xs text-stone-600">
        Klik peta atau geser penanda untuk mengisi koordinat.
      </p>
      <div className="h-56 rounded-lg" ref={container} />
    </div>
  );
}
