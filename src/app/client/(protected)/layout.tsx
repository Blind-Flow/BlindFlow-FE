import { Suspense } from "react";
import { ClientAuthDock } from "../_components/ClientAuthDock";
import { ClientAuthGuard } from "../_components/ClientAuthGuard";
import { ClientConversationBadgeProvider } from "../_components/ClientConversationBadgeProvider";
import { ClientNotificationProviderRoot } from "../_components/ClientNotificationProviderRoot";
import { ClientPortalHeader } from "../_components/ClientPortalHeader";

export default function ClientProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh min-h-screen flex-col items-center justify-center gap-2 px-4">
          <p className="text-sm text-slate-600">Checking session…</p>
        </div>
      }
    >
      <ClientAuthGuard>
        <ClientNotificationProviderRoot>
          <ClientConversationBadgeProvider>
            <div className="flex min-h-dvh min-h-screen flex-col bg-slate-50">
              <ClientPortalHeader />
              <div className="flex-1 pb-20">{children}</div>
              <ClientAuthDock />
            </div>
          </ClientConversationBadgeProvider>
        </ClientNotificationProviderRoot>
      </ClientAuthGuard>
    </Suspense>
  );
}
