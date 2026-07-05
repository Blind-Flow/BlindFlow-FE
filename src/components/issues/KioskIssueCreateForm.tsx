"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import {
  ISSUE_PRIORITY_NUMBER,
  ISSUE_PRIORITY_OPTIONS,
} from "@/constants/officeIssue";
import type { IssuePriorityNumber } from "@/constants/officeIssue";
import { IssueItemPicker } from "@/components/issues/IssueItemPicker";
import type { ItemDetailDto } from "@/types/job";
import type { KioskFieldSchemaItem } from "@/types/kioskSteps";

export type KioskIssueCreateFormValues = {
  title: string;
  description: string;
  priority: IssuePriorityNumber;
  itemId: number | null;
};

export function KioskIssueCreateForm({
  submitting,
  formError,
  items,
  fieldsSchema,
  onSubmit,
  onCancel,
}: {
  submitting: boolean;
  formError: string | null;
  items: ItemDetailDto[];
  fieldsSchema?: KioskFieldSchemaItem[] | null;
  onSubmit: (values: KioskIssueCreateFormValues) => void | Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<IssuePriorityNumber>(
    ISSUE_PRIORITY_NUMBER.MEDIUM
  );
  const [itemId, setItemId] = useState<number | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    await onSubmit({ title, description, priority, itemId });
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="mt-4 space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4 md:p-5"
    >
      {formError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 md:text-base">
          {formError}
        </div>
      ) : null}

      <IssueItemPicker
        items={items}
        fieldsSchema={fieldsSchema}
        selectedItemId={itemId}
        onSelectItemId={setItemId}
        density="kiosk"
      />

      <div>
        <label
          htmlFor="kiosk-issue-title"
          className="mb-1 block text-sm font-medium text-slate-700 md:text-base"
        >
          Title <span className="text-red-600">*</span>
        </label>
        <input
          id="kiosk-issue-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base md:text-lg"
          autoComplete="off"
        />
      </div>
      <div>
        <label
          htmlFor="kiosk-issue-description"
          className="mb-1 block text-sm font-medium text-slate-700 md:text-base"
        >
          Description
        </label>
        <textarea
          id="kiosk-issue-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base md:text-lg"
        />
      </div>
      <div className="max-w-xs">
        <label
          htmlFor="kiosk-issue-priority"
          className="mb-1 block text-sm font-medium text-slate-700 md:text-base"
        >
          Priority
        </label>
        <select
          id="kiosk-issue-priority"
          value={priority}
          onChange={(e) =>
            setPriority(parseInt(e.target.value, 10) as IssuePriorityNumber)
          }
          className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base md:text-lg"
        >
          {ISSUE_PRIORITY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-slate-900 px-5 text-base font-semibold text-white hover:bg-slate-800 disabled:opacity-50 md:min-h-12 md:text-lg"
        >
          {submitting ? (
            <>
              <Loader2 className="mr-2 size-5 animate-spin" aria-hidden />
              Submitting…
            </>
          ) : (
            "Submit issue"
          )}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-base font-medium text-slate-800 hover:bg-slate-50 md:min-h-12 md:text-lg"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
