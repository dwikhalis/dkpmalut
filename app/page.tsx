"use client";

import Hero from "./components/Homepage/Hero";
import DashDataNew from "./components/Dashboard/DashDataNew";

export default function Page() {
  return (
    <div className="min-h-[70vh] overflow-hidden bg-transparent">
      <Hero />
      <div className="mx-auto w-full max-w-7xl px-2 py-8 min-[360px]:px-3 sm:px-6 sm:py-12 lg:px-12 lg:py-24">
        <header className="mx-auto max-w-4xl text-center">
          <h1 className="mt-3 text-balance text-xl font-bold leading-tight text-stone-950 min-[360px]:text-2xl sm:text-3xl md:text-4xl lg:text-5xl">
            Kenali Laut Maluku Utara Lebih Dekat melalui Data
          </h1>
          <p className="mx-auto mt-3 max-w-3xl px-1 text-sm leading-relaxed text-stone-600 sm:mt-5 sm:px-0 sm:text-base md:text-lg">
            Temukan potensi, pahami kondisi, dan ikuti perkembangan sektor
            kelautan dan perikanan Maluku Utara. Jelajahi data perikanan, sosial
            ekonomi, dan ekologi melalui visualisasi interaktif untuk memperoleh
            wawasan dan mendukung pengambilan keputusan berbasis data.
          </p>
          <p className="mx-auto mt-4 max-w-3xl text-balance text-sm font-semibold text-stone-800 sm:text-base md:text-lg">
            Pilih kategori di bawah ini untuk memulai eksplorasi.
          </p>
        </header>
        <div id="data-explorer" className="mt-5 scroll-mt-20 sm:mt-8 sm:scroll-mt-24">
          <DashDataNew />
        </div>
      </div>
    </div>
  );
}
