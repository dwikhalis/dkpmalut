import { Suspense } from "react";
import { notFound } from "next/navigation";
import { datasetFor, datasets } from "@/lib/data-management/registry";
import { ManagerFromQuery } from "@/app/components/DataManagement/Manager";
import SpinnerLoading from "@/app/components/SpinnerLoading";

export const dynamicParams = false;

export function generateStaticParams() {
  return datasets.map(({ slug }) => ({ slug }));
}

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const dataset = datasetFor((await params).slug);
  if (!dataset) notFound();

  return (
    <Suspense fallback={<SpinnerLoading size="sm" color="black" />}>
      <ManagerFromQuery dataset={dataset} />
    </Suspense>
  );
}
