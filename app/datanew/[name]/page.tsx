import { notFound } from "next/navigation";
import PerikananApdesk from "@/app/components/Dashboard/PerikananApdesk";
import PerikananBudidaya from "@/app/components/Dashboard/PerikananBudidaya";
import PerikananCatch from "@/app/components/Dashboard/PerikananCatch";
import PerikananCpue from "@/app/components/Dashboard/PerikananCpue";
import PerikananLengthFrequency from "@/app/components/Dashboard/PerikananLengthFrequency";
import PerikananSpr from "@/app/components/Dashboard/PerikananSpr";
import SosekEkonomi from "@/app/components/Dashboard/SosekEkonomi";
import SosekKap from "@/app/components/Dashboard/SosekKap";
import SosekPekerjaan from "@/app/components/Dashboard/SosekPekerjaan";
import { apdesk, budidaya, kakap, sosek } from "../routes";

export default async function VisualizationPage({
  params,
}: {
  params: Promise<{ name: string }>;
}) {
  const { name } = await params;
  switch (name) {
    case kakap.Catch:
      return <PerikananCatch />;
    case kakap.CPUE:
      return <PerikananCpue />;
    case kakap.SPR:
      return <PerikananSpr />;
    case kakap["Length Frequency"]:
      return <PerikananLengthFrequency />;
    case apdesk.Pelabuhan:
      return <PerikananApdesk landing="Pelabuhan" />;
    case apdesk["Non-pelabuhan"]:
      return <PerikananApdesk landing="Non-pelabuhan" />;
    case "perikanan-budidaya":
    case budidaya.Pembudidaya:
      return <PerikananBudidaya page="Pembudidaya" />;
    case budidaya["Luas Lahan"]:
      return <PerikananBudidaya page="Luas Lahan" />;
    case budidaya.Produksi:
      return <PerikananBudidaya page="Produksi" />;
    case "sosek-mare-pekerjaan":
    case sosek.Pekerjaan:
      return <SosekPekerjaan />;
    case "sosek-mare-kap":
    case sosek.KAP:
      return <SosekKap />;
    case "sosek-mare-ekonomi":
    case sosek.Ekonomi:
      return <SosekEkonomi />;
    default:
      notFound();
  }
}
