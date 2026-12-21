export const explorerBase = "/datanew/";
export const rantaiDingin = "perikanan-rantai-dingin";

export const ekologi = {
  Lamun: "ekologi-lamun",
  Mangrove: "ekologi-mangrove",
  "Terumbu Karang": "ekologi-terumbu-karang",
};
export type Ecosystem = keyof typeof ekologi;

export function ecologyUrl(ecosystem: Ecosystem, kkpd: string) {
  return (
    explorerBase + ekologi[ecosystem] + "?kkpd=" + encodeURIComponent(kkpd)
  );
}

export const kakap = {
  Catch: "perikanan-kakap-catch",
  CPUE: "perikanan-kakap-cpue",
  SPR: "perikanan-kakap-spr",
  "Length Frequency": "perikanan-kakap-length-frequency",
};
export const budidaya = {
  Pembudidaya: "perikanan-budidaya-pembudidaya",
  "Luas Lahan": "perikanan-budidaya-luas-lahan",
  Produksi: "perikanan-budidaya-produksi",
};
export const sosek = {
  Pekerjaan: "sosek-pekerjaan",
  KAP: "sosek-kap",
  Ekonomi: "sosek-ekonomi",
};
export const apdesk = {
  Pelabuhan: "perikanan-apdesk-pelabuhan",
  "Non-pelabuhan": "perikanan-apdesk-non-pelabuhan",
};
