"use client";

import { useEffect, useState } from "react";
import { getNumOf, getNumUnreadMessages } from "@/lib/supabase/supabaseHelper";
import Link from "next/link";
import {
  FiActivity,
  FiDatabase,
  FiFolder,
  FiLayout,
  FiMail,
  FiUsers,
} from "react-icons/fi";
import { getSessionCache, setSessionCache } from "@/lib/utils/sessionCache";
import { legacyDataEnabled } from "@/lib/legacyData";

const DASHBOARD_STATS_CACHE_KEY = "dashboard-stats";
const DASHBOARD_STATS_TTL = 60 * 1000;

const shortcuts = [
  {
    label: "Kelola Data",
    route: "/profile/kelola-data",
    description: "Perbarui data visualisasi publik",
    icon: FiDatabase,
  },
  {
    label: "App CMS",
    route: "/profile/app-cms",
    description: "Ubah label dan elemen aplikasi",
    icon: FiLayout,
  },
  {
    label: "Log Aktivitas",
    route: "/profile/logs",
    description: "Lihat riwayat aktivitas pengguna",
    icon: FiActivity,
  },
];

export default function DashStats() {
  const [numOfMessage, setNumOfMessage] = useState(0);
  const [numOfDataset, setNumOfDataset] = useState(0);
  const [numOfUser, setNumOfUser] = useState(0);

  useEffect(() => {
    let mounted = true;
    const cached = getSessionCache<{
      messages: number;
      datasets: number;
      users: number;
    }>(DASHBOARD_STATS_CACHE_KEY, DASHBOARD_STATS_TTL);

    if (cached) {
      setNumOfMessage(cached.messages);
      setNumOfDataset(cached.datasets);
      setNumOfUser(cached.users);
      return () => {
        mounted = false;
      };
    }

    const fetchNum = async () => {
      try {
        const [messages, datasetCount, users] = await Promise.all([
          getNumUnreadMessages(),
          legacyDataEnabled ? getNumOf("datasets") : 0,
          getNumOf("users"),
        ]);

        if (!mounted) return;
        setNumOfMessage(messages);
        setNumOfDataset(datasetCount);
        setNumOfUser(users);
        setSessionCache(DASHBOARD_STATS_CACHE_KEY, {
          messages,
          datasets: datasetCount,
          users,
        });
      } catch (err) {
        console.error("Error fetching numOf data:", err);
      }
    };

    fetchNum();
    return () => {
      mounted = false;
    };
  }, []);

  const stats = [
    {
      label: "Pesan",
      route: "/profile/pesan",
      description: `${numOfMessage} pesan belum dibaca`,
      icon: FiMail,
    },
    {
      label: "Data",
      route: "/profile/data",
      description: `${numOfDataset} dataset`,
      icon: FiFolder,
    },
    {
      label: "Pengguna",
      route: "/profile/pengguna",
      description: `${numOfUser} pengguna terdaftar`,
      icon: FiUsers,
    },
  ].filter((block) => legacyDataEnabled || block.route !== "/profile/data");

  return (
    <div className="my-10 grid min-h-[90vh] w-full content-start gap-3">
      <h1 className="sr-only">Dashboard</h1>
      {[stats, shortcuts].map((group) => (
        <div
          key={group[0].route}
          className={`grid gap-3 ${group.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3"}`}
        >
          {group.map(({ route, label, description, icon: Icon }) => (
            <Link
              key={route}
              href={route}
              className="flex min-h-30 flex-col items-center justify-center gap-2 rounded-2xl border-3 border-stone-100 p-5 text-center shadow-xl hover:border-sky-300 hover:bg-sky-50 focus-visible:outline-sky-800 md:min-h-[15vw]"
            >
              <Icon aria-hidden className="size-6 text-sky-800" />
              <h2 className="text-lg font-semibold md:text-xl">{label}</h2>
              <p className="text-sm text-stone-600">{description}</p>
            </Link>
          ))}
        </div>
      ))}
    </div>
  );
}
