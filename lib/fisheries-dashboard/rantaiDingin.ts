export const businessTypes = {
  Korporasi: "/assets/pin_company.png",
  UPTD: "/assets/pin_port.png",
};
export const facilities = [
  {
    key: "abf",
    label: "ABF",
    description: "Air Blast Freezer",
    pin: "/assets/pin_abf.png",
  },
  {
    key: "cpf",
    label: "CPF",
    description: "Contact Plate Freezer",
    pin: "/assets/pin_cpf.png",
  },
  {
    key: "cs",
    label: "CS",
    description: "Cold Storage",
    pin: "/assets/pin_cs.png",
  },
  {
    key: "es_storage",
    label: "Ice Storage",
    description: "Penyimpanan Es",
    pin: "/assets/pin_ice_storage.png",
  },
  {
    key: "es_pabrik",
    label: "Ice Factory",
    description: "Pabrik Es",
    pin: "/assets/pin_ice_factory.png",
  },
] as const;

export type Facility = (typeof facilities)[number]["key"];
export type Business = keyof typeof businessTypes;
export type Equipment = {
  capacity: string;
  units: string;
  condition: string;
  year: string;
};
export type Site = {
  id: string;
  type: Business;
  name: string;
  address: string;
  village: string;
  district: string;
  regency: string;
  surveyYear: string;
  coordinates: [number, number] | null;
  notes: string;
  equipment: Partial<Record<Facility, Equipment>>;
};

export type MappedSite = Site & { coordinates: [number, number] };

const text = (value: unknown) => String(value ?? "").trim();

export function toSite(row: Record<string, unknown>): Site {
  const type = text(row.Tipe);
  if (type !== "Korporasi" && type !== "UPTD") {
    throw new Error("Unknown Rantai Dingin business type");
  }
  const lat = Number(row.lat);
  const lon = Number(row.lon);
  const located =
    text(row.lat) &&
    text(row.lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180;
  const equipment: Site["equipment"] = {};
  for (const { key } of facilities) {
    const entry = {
      capacity: text(row[key]),
      units: text(row[key + "_jum_unit"]),
      condition: text(row[key + "_kondisi"]),
      year: text(row[key + "_tahun"]),
    };
    if (Object.values(entry).some(Boolean)) equipment[key] = entry;
  }
  return {
    id: text(row.id),
    type,
    name: text(row.Nama),
    address: text(row.Alamat).replace(/,$/, ""),
    village: text(row["Kelurahan/Desa"]),
    district: text(row.Kecamatan),
    regency: text(row["Kabupaten/Kota"]),
    surveyYear: text(row["Tahun Survey"]),
    coordinates: located ? [lat, lon] : null,
    notes: text(row.desc),
    equipment,
  };
}

export function matches(site: Site, types: Business[], keys: Facility[]) {
  return (
    (!types.length || types.includes(site.type)) &&
    (!keys.length || keys.some((key) => site.equipment[key]))
  );
}
