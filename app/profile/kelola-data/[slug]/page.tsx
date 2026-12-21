import { notFound } from "next/navigation";
import { datasetFor } from "@/lib/data-management/registry";
import Manager from "@/app/components/DataManagement/Manager";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const d = datasetFor((await params).slug);
  if (!d) notFound();
  const q = await searchParams;
  const initial = Object.fromEntries(
    Object.entries(q).filter(
      (p): p is [string, string] => typeof p[1] === "string",
    ),
  );
  return (
    <Manager
      key={JSON.stringify([d.slug, initial])}
      dataset={d}
      initial={initial}
    />
  );
}
