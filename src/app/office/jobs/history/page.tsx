import JobHistoryTablePanel from "./_components/JobHistoryTablePanel";

export default function JobHistoryPage() {
  return (
    <div className="animate-fade-in w-full space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Job History
        </h1>
        <p className="text-sm text-slate-500">
          View all changes across jobs. Click an item to open that job&apos;s history by Job ID.
        </p>
      </div>

      <JobHistoryTablePanel
        showChangedByFilter
        showJobIdFilter
        enableItemNavigation
        pageSize={20}
        showPagination
        showJobNoColumn
      />
    </div>
  );
}

