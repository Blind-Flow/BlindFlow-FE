import { Suspense } from "react";
import Link from "next/link";
import { ClientJobDetailView } from "./_components/ClientJobDetailView";

export default async function ClientJobDetailPage({
  params,
}: {
  params: Promise<{ jobId: string }>;
}) {
  const { jobId: raw } = await params;
  const trimmed = raw?.trim() ?? "";
  const id = Number.parseInt(trimmed, 10);
  const invalid = !Number.isFinite(id) || id <= 0;

  if (invalid) {
    return (
      <div className="mx-auto max-w-lg px-4 py-8">
        <Link
          href="/client/jobs"
          className="mb-6 inline-flex min-h-[44px] items-center text-sm font-medium text-[#0070ba]"
        >
          ← Jobs
        </Link>
        <div
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-900"
          role="alert"
        >
          Invalid job ID.
        </div>
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="mx-auto min-h-dvh min-h-screen max-w-lg bg-slate-50 px-4 py-6">
          <p className="text-sm text-slate-600">Loading…</p>
        </div>
      }
    >
      <ClientJobDetailView jobId={id} />
    </Suspense>
  );
}
