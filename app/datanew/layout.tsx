import type { ReactNode } from "react";

export default function DataExplorerLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <main className="min-h-[70vh] w-full min-w-0 p-2 min-[360px]:p-3 sm:p-4 lg:px-12 lg:py-8">
      {children}
    </main>
  );
}
