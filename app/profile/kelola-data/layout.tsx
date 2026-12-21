"use client";
import AuthAdminAccess from "@/app/Auth/AuthAdminAccess";
import DashSideMenu from "@/app/components/Dashboard/DashSideMenu";
import type { ReactNode } from "react";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <AuthAdminAccess>
      <div className="flex min-h-[70vh] min-w-0 gap-3 p-3 py-8 sm:px-8 lg:px-12">
        <DashSideMenu slug="kelola-data" userRole="admin" />
        <main className="min-w-0 flex-1 text-sm text-stone-800">
          {children}
        </main>
      </div>
    </AuthAdminAccess>
  );
}
