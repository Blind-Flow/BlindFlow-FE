import Link from "next/link";
import JobHistoryTablePanel from "../_components/JobHistoryTablePanel";

export default async function JobHistoryJobPage({
  params,
}: {
  params: Promise<{ jobId: string }>;
}) {
  const { jobId } = await params;
  const jobNo = jobId?.trim();
  if (!jobNo) {
    return (
      <div className="space-y-4">
        <Link
          href="/office/jobs/history"
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          Back to history
        </Link>
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Invalid job No.
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in w-full space-y-8">
      <div className="flex items-center gap-4">
        <Link
          href="/office/jobs/history"
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          Back to history
        </Link>
      </div>

      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Job History
        </h1>
        <p className="text-sm text-slate-500">Job No: {jobNo}</p>
      </div>

      <JobHistoryTablePanel
        jobNo={jobNo}
        showChangedByFilter={false}
        enableItemNavigation={false}
        pageSize={20}
        showPagination
      />
    </div>
  );
}

