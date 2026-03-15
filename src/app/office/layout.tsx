import Link from "next/link";

export default function OfficeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-slate-900">
      <header className="border-b border-slate-200 bg-white px-4 py-3 md:px-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/office"
            className="text-lg font-semibold tracking-tight text-slate-900 hover:text-[#0070ba]"
          >
            BlindFlow Office
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link
              href="/office/jobs/new"
              className="text-slate-600 hover:text-[#0070ba] hover:underline"
            >
              Jobs
            </Link>
            <Link
              href="/office/templates"
              className="text-slate-600 hover:text-[#0070ba] hover:underline"
            >
              Templates
            </Link>
          </nav>
        </div>
      </header>
      <main className="px-4 py-6 md:px-6">{children}</main>
    </div>
  );
}
