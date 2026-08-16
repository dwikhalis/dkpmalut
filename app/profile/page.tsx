"use client";

import { useEffect } from "react";
import DashStats from "../components/Dashboard/DashStats";
import DashSideMenu from "../components/Dashboard/DashSideMenu";
import { useAuthStore } from "@/app/Stores/authStores";
import DashProfile from "../components/Dashboard/DashProfile";
import { useRouter } from "next/navigation";
import AuthAdminAccess from "../Auth/AuthAdminAccess";
import SpinnerLoading from "../components/SpinnerLoading";
import { isPartnerRole } from "@/lib/utils/roles";

export default function Page() {
  const router = useRouter();

  const loading = useAuthStore((state) => state.loading);
  const userId = useAuthStore((state) => state.userId);
  const role = useAuthStore((state) => state.role);

  useEffect(() => {
    if (!loading && role === null) {
      router.replace("/404");
    }
  }, [loading, role, router]);

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center p-10">
        <SpinnerLoading size="sm" color="black" />
      </div>
    );
  }

  return (
    <div className="flex min-w-0">
      <DashSideMenu slug="home" userRole={role} />

      <main className="mx-8 flex h-full min-h-[70vh] min-w-0 flex-1 lg:mx-12">
        {role === "admin" && (
          <AuthAdminAccess>
            <DashStats />
          </AuthAdminAccess>
        )}
        {isPartnerRole(role) && <DashProfile />}
        {role === "user" && <DashProfile />}
      </main>
    </div>
  );
}
