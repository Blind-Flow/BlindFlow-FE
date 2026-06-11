import { Suspense } from "react";
import { ClientJobsList } from "./_components/ClientJobsList";

export default function ClientJobsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh min-h-screen flex-col items-center justify-center gap-2 px-4">
          <p className="text-sm text-slate-600">Loading…</p>
        </div>
      }
    >
      <ClientJobsList />
    </Suspense>
  );
}
