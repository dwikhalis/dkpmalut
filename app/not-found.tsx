import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { FiHome } from "react-icons/fi";

export const metadata: Metadata = {
  title: "404 – Halaman tidak ditemukan | DKP Malut",
};

export default function NotFound() {
  return (
    <main className="relative isolate flex min-h-[70vh] flex-col items-center justify-center overflow-hidden px-6 py-16 text-center">
      <Image
        src="/assets/404_bg.png"
        alt=""
        fill
        sizes="100vw"
        className="pointer-events-none -z-10 object-cover opacity-50"
      />
      <p className="bg-gradient-to-b from-sky-900 to-sky-600 bg-clip-text text-8xl font-extrabold tracking-tight text-transparent sm:text-9xl">
        404
      </p>
      <h1 className="mt-4 text-2xl font-bold text-sky-950 sm:text-3xl">
        Halaman tidak ditemukan
      </h1>
      <p className="mt-3 max-w-md text-pretty leading-relaxed text-slate-600">
        Periksa kembali alamat halaman atau kembali ke beranda untuk
        melanjutkan.
      </p>
      <Link
        href="/"
        className="mt-8 inline-flex items-center gap-2 rounded-xl bg-sky-800 px-6 py-3 font-semibold text-white shadow-sm transition-colors hover:bg-sky-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-800"
      >
        <FiHome aria-hidden="true" size={20} />
        Kembali ke Beranda
      </Link>
    </main>
  );
}
