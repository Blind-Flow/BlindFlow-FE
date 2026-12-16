import Link from "next/link";
import JobHistoryTablePanel from "../_components/JobHistoryTablePanel";

export default async function JobHistoryJobPage({
  params,
  searchParams,
}: {
  params: Promise<{ jobNo: string }>;
  searchParams: Promise<{ jobId?: string | string[] }>;
}) {
  const { jobNo: jobNoParam } = await params;
  // #106 — 같은 번호가 두 연도에 있을 수 있어 ?jobId= 가 있으면 그 Job으로 조회 (없으면 번호로)
  const { jobId: jobIdParam } = await searchParams;
  const jobIdRaw = Array.isArray(jobIdParam) ? jobIdParam[0] : jobIdParam;
  const jobIdNum = jobIdRaw != null ? Number(jobIdRaw) : NaN;
  const jobId = Number.isInteger(jobIdNum) && jobIdNum > 0 ? jobIdNum : undefined;
  const raw = jobNoParam?.trim() ?? "";
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  const jobNo = decoded.trim();
  const valid = jobNo.length > 0;

  if (!valid) {
    return (
      <div className="space-y-4">
        <Link
          href="/office/jobs/history"
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          Back to history
        </Link>
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Invalid job number.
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
        jobId={jobId}
        showChangedByFilter={false}
        enableItemNavigation={false}
        pageSize={20}
        showPagination
      />
    </div>
  );
}
