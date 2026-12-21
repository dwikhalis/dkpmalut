export const dynamicParams = false;

export function generateStaticParams() {
  return ["pesan", "data", "pengguna", "app-cms", "logs"].map((slug) => ({
    slug,
  }));
}

export default function ProfileSlugLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
