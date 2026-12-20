import EkologiDashboard from "@/app/components/Dashboard/EkologiDashboard";
import { getEcologyRegion } from "@/lib/ekologi/regions";
import { getSurveys } from "@/lib/ekologi/survey";
import type { Ecosystem } from "./routes";

export type EcologyPageProps = { searchParams: Promise<{ kkpd?: string }> };

export default async function EcologyPage({
  ecosystem,
  searchParams,
}: EcologyPageProps & { ecosystem: Ecosystem }) {
  const { kkpd } = await searchParams;
  const { rows, offline } = await getSurveys(ecosystem);
  const data = getEcologyRegion(ecosystem, kkpd, rows);
  return (
    <EkologiDashboard key={ecosystem + data.kkpd} {...data} offline={offline} />
  );
}
