import { OfficeAuthDock } from "./_components/OfficeAuthDock";
import { OfficeConversationWidget } from "./_components/conversation/OfficeConversationWidget";
import { OfficeNotificationProviderRoot } from "./_components/OfficeNotificationProviderRoot";
import { OfficeCategoryModalProvider } from "./_components/OfficeCategoryModalContext";
import { OfficeFabricModalProvider } from "./_components/OfficeFabricModalContext";
import { OfficeHeaderBrand } from "./_components/OfficeHeaderBrand";
import { OfficeHeaderNav } from "./_components/OfficeHeaderNav";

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
            <OfficeHeaderNav />
          </div>
        </header>
        <main className="flex-1 px-4 py-6 md:px-6">{children}</main>
        <OfficeAuthDock />
        <OfficeConversationWidget />
      </div>
      </OfficeNotificationProviderRoot>
      </OfficeFabricModalProvider>
    </OfficeCategoryModalProvider>
  );
}
