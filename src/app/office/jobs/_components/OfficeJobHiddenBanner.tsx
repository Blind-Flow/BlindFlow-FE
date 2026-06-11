export function OfficeJobHiddenBanner() {
  return (
    <div
      className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
      role="status"
    >
      This job has been removed from the list. Editing and status changes are
      disabled.
    </div>
  );
}
