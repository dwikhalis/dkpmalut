import Link from "next/link";
import { FiArrowRight, FiDatabase } from "react-icons/fi";
import { base, datasets } from "@/lib/data-management/registry";

export default function Catalog() {
  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-7 flex items-center gap-4">
        <div className="rounded-2xl bg-sky-900 p-4 text-white">
          <FiDatabase size={24} />
        </div>
        <div>
          <h1 className="text-2xl font-semibold text-sky-950">Kelola Data</h1>
          <p className="mt-1 text-stone-600">
            Pilih sumber data untuk memperbarui visualisasi publik.
          </p>
        </div>
      </div>
      {Array.from(new Set(datasets.map((d) => d.category))).map((category) => (
        <section key={category} className="mb-6">
          <h2 className="mb-3 text-lg font-semibold text-sky-950">
            {category}
          </h2>
          <ul className="divide-y divide-stone-200 overflow-hidden rounded-xl border border-stone-200 bg-white">
            {datasets
              .filter((d) => d.category === category)
              .map((d) => (
                <li key={d.slug}>
                  <Link
                    href={base + "/" + d.slug}
                    className="group flex items-center gap-3 px-4 py-3 hover:bg-sky-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-700 sm:px-5"
                  >
                    <div className="grid min-w-0 flex-1 gap-1 lg:grid-cols-[2fr_3fr] lg:items-center lg:gap-5">
                      <span className="font-semibold text-sky-900">
                        {d.title}
                      </span>
                      <span className="text-xs text-stone-600">
                        {d.filters.join(" · ")}
                      </span>
                    </div>
                    <FiArrowRight
                      aria-hidden
                      className="shrink-0 text-lg text-sky-800 transition-transform group-hover:translate-x-1"
                    />
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
