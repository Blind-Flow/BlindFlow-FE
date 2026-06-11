import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { OfficePickupRequestsList } from "./_components/OfficePickupRequestsList";

export default function OfficePickupRequestsPage() {
  return (
    <div className="animate-fade-in">
      <div className="mb-6">
        <Link
          href="/office/jobs?queue=pickup"
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#0070ba] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Pickup Queue
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Pickup requests
        </h1>
        <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-500">
          Review pickup schedule proposals from clients.
        </p>
      </div>

      <Suspense
        fallback={
          <p className="text-sm text-slate-500">Loading pickup requests…</p>
        }
      >
        <OfficePickupRequestsList />
      </Suspense>
    </div>
  );
}
