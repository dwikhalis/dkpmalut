"use client";

import { useEffect, useState } from "react";
import { DataDashboard } from "@/app/components/Dashboard/DataDashboard";
import RantaiDingin from "@/app/components/Dashboard/RantaiDingin";
import { toSite, type Site } from "@/lib/fisheries-dashboard/rantaiDingin";
import { supabase } from "@/lib/supabase/supabaseClient";

export default function RantaiDinginPage() {
  const [sites, setSites] = useState<Site[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [filters, setFilters] = useState<Record<string, string>>({});

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const { data, error } = await supabase
          .from("perikanan_rantai_dingin")
          .select("*")
          .order("Nama")
          .abortSignal(controller.signal);
        if (error) throw error;
        if (!controller.signal.aborted) setSites(data.map(toSite));
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);

  return (
    <DataDashboard group="Rantai Dingin" adminFilters={filters}>
      {failed ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 text-sm text-stone-800"
        >
          Gagal memuat data Rantai Dingin.
          <button
            type="button"
            className="min-h-11 rounded-lg border border-sky-800 px-3 text-sky-900 hover:bg-sky-50"
            onClick={() => {
              setFailed(false);
              setAttempt((value) => value + 1);
            }}
          >
            Coba lagi
          </button>
        </div>
      ) : !sites ? (
        <p role="status">Memuat data Rantai Dingin…</p>
      ) : sites.length ? (
        <RantaiDingin sites={sites} onFilters={setFilters} />
      ) : (
        <p role="status">Data Rantai Dingin belum tersedia.</p>
      )}
    </DataDashboard>
  );
}
