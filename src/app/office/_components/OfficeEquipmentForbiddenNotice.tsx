import Link from "next/link";

/** Workstations / Kiosks 등 Equipment API가 403일 때 */
export function OfficeEquipmentForbiddenNotice() {
  return (
    <div className="animate-fade-in mx-auto max-w-md rounded-lg border border-amber-200 bg-amber-50 p-6 text-amber-950">
      <h1 className="text-lg font-semibold">Access restricted</h1>
      <p className="mt-2 text-sm text-amber-900/90">
        You do not have permission to use this page. If you need access, contact an
        office master administrator.
      </p>
      <Link
        href="/office/jobs"
        className="mt-4 inline-block text-sm font-medium text-[#0070ba] hover:underline"
      >
        Back to jobs
      </Link>
    </div>
  );
}
