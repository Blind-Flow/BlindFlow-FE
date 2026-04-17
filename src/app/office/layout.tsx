import Link from "next/link";

import { OfficeAuthDock } from "./_components/OfficeAuthDock";
import { OfficeHeaderBrand } from "./_components/OfficeHeaderBrand";

// Tab visibility by role (to apply when auth is integrated):
// - Staff: ROLE_MASTER (is_master office) only
// - Clients: ROLE_MASTER, ROLE_OFFICE

export default function OfficeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#FFFFFF] text-slate-900">
      <header className="border-b border-slate-200 bg-white px-4 py-3 md:px-6">
        <div className="flex items-center justify-between gap-4">
          <OfficeHeaderBrand />
          <nav className="flex items-center gap-4 text-sm">
            <Link
              href="/office/jobs"
              className="text-slate-600 hover:text-[#0070ba] hover:underline"
            >
              Jobs
            </Link>
            <Link
              href="/office/jobs/history"
              className="text-slate-600 hover:text-[#0070ba] hover:underline"
            >
              Job History
            </Link>
            <Link
              href="/office/templates"
              className="text-slate-600 hover:text-[#0070ba] hover:underline"
            >
              Templates
            </Link>
            <Link
              href="/office/users"
              className="text-slate-600 hover:text-[#0070ba] hover:underline"
            >
              Staff
            </Link>
            <Link
              href="/office/clients"
              className="text-slate-600 hover:text-[#0070ba] hover:underline"
            >
              Clients
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1 px-4 py-6 md:px-6">{children}</main>
      <OfficeAuthDock />
    </div>
  );
}
