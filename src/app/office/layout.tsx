import Link from "next/link";

import { OfficeAuthDock } from "./_components/OfficeAuthDock";
import { OfficeNotificationProviderRoot } from "./_components/OfficeNotificationProviderRoot";
import { OfficeCategoryModalProvider } from "./_components/OfficeCategoryModalContext";
import { OfficeFabricModalProvider } from "./_components/OfficeFabricModalContext";
import { OfficeEquipmentMenu } from "./_components/OfficeEquipmentMenu";
import { OfficeHeaderBrand } from "./_components/OfficeHeaderBrand";
import { OfficeJobsMenu } from "./_components/OfficeJobsMenu";
import { OfficeNotificationBell } from "./_components/OfficeNotificationBell";
import { OfficePeopleMenu } from "./_components/OfficePeopleMenu";

// Tab visibility by role (to apply when auth is integrated):
// - Staff: ROLE_MASTER (is_master office) only
// - Clients: ROLE_MASTER, ROLE_OFFICE

export default function OfficeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <OfficeCategoryModalProvider>
      <OfficeFabricModalProvider>
      <OfficeNotificationProviderRoot>
      <div className="flex min-h-screen flex-col bg-[#FFFFFF] text-slate-900">
        <header className="border-b border-slate-200 bg-white px-4 py-3 md:px-6">
          <div className="flex items-center justify-between gap-4">
            <OfficeHeaderBrand />
            <nav className="flex items-center gap-4 text-sm">
              <OfficeJobsMenu />
              <Link
                href="/office/jobs/history"
                className="text-slate-600 hover:text-[#0070ba] hover:underline"
              >
                Job History
              </Link>
              <Link
                href="/office/issues"
                className="text-slate-600 hover:text-[#0070ba] hover:underline"
              >
                Issues
              </Link>
              <Link
                href="/office/notices"
                className="text-slate-600 hover:text-[#0070ba] hover:underline"
              >
                Notices
              </Link>
              <Link
                href="/office/templates"
                className="text-slate-600 hover:text-[#0070ba] hover:underline"
              >
                Templates
              </Link>
              <OfficePeopleMenu />
              <OfficeEquipmentMenu />
              <OfficeNotificationBell />
            </nav>
          </div>
        </header>
        <main className="flex-1 px-4 py-6 md:px-6">{children}</main>
        <OfficeAuthDock />
      </div>
      </OfficeNotificationProviderRoot>
      </OfficeFabricModalProvider>
    </OfficeCategoryModalProvider>
  );
}
