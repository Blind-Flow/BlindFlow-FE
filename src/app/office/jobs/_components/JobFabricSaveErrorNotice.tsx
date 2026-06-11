"use client";

import type { JobFabricSaveError } from "@/lib/office/jobFabricErrors";

export function JobFabricSaveErrorNotice({
  message,
  fabricError,
}: {
  message: string;
  fabricError: JobFabricSaveError | null;
}) {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      <p>{message}</p>

      {fabricError?.kind === "field" &&
        fabricError.itemId != null &&
        fabricError.sectionId != null && (
          <p className="mt-2 text-xs text-red-700">
            The highlighted field below needs a value (
            {fabricError.field === "fabric_name" ? "fabric name" : "fabric colour"}
            ).
          </p>
        )}
    </div>
  );
}
