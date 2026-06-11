"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import {
  deleteOfficeIssueComment,
  getOfficeIssueComments,
  postOfficeIssueComment,
} from "@/lib/api/officeIssues";
import {
  getKioskIssueComments,
  postKioskIssueComment,
} from "@/lib/api/kioskIssues";
import { formatKioskIssueError } from "@/lib/kiosk/issueErrors";
import { formatOfficeIssueError } from "@/lib/office/issueErrors";
import type { OfficeIssueCommentResponse } from "@/types/officeIssue";

const PAGE_SIZE = 20;

export type IssueCommentsSectionVariant = "office" | "kiosk";

function formatDateTime(iso: string, variant: IssueCommentsSectionVariant) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: variant === "office" ? "numeric" : undefined,
      month: variant === "kiosk" ? "short" : "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function IssueCommentsSection({
  issueId,
  refreshKey,
  onChanged,
  variant = "office",
  authorUserId = null,
}: {
  issueId: number;
  refreshKey?: number;
  onChanged?: () => void;
  variant?: IssueCommentsSectionVariant;
  /** Kiosk: selected worker user id for POST body userId */
  authorUserId?: number | null;
}) {
  const isKiosk = variant === "kiosk";
  const [comments, setComments] = useState<OfficeIssueCommentResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page: 0, size: PAGE_SIZE, sortDir: "asc" as const };
      const res = isKiosk
        ? await getKioskIssueComments(issueId, params)
        : await getOfficeIssueComments(issueId, params);
      setComments(res.content);
    } catch (err) {
      setError(
        (isKiosk ? formatKioskIssueError : formatOfficeIssueError)(
          err,
          "Failed to load comments."
        )
      );
    } finally {
      setLoading(false);
    }
  }, [issueId, isKiosk]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = body.trim();
    if (!trimmed) return;
    setSubmitting(true);
    setError(null);
    try {
      if (isKiosk) {
        if (authorUserId == null) {
          setError("Select a worker before posting a comment.");
          return;
        }
        await postKioskIssueComment(issueId, {
          userId: authorUserId,
          body: trimmed,
        });
      } else {
        await postOfficeIssueComment(issueId, { body: trimmed });
      }
      setBody("");
      await load();
      onChanged?.();
    } catch (err) {
      setError(
        (isKiosk ? formatKioskIssueError : formatOfficeIssueError)(
          err,
          "Failed to post comment."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId: number) => {
    if (!confirm("Delete this comment?")) return;
    setDeletingId(commentId);
    setError(null);
    try {
      await deleteOfficeIssueComment(issueId, commentId);
      await load();
      onChanged?.();
    } catch (err) {
      setError(
        formatOfficeIssueError(err, "Failed to delete comment.")
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      className={`rounded-xl border border-slate-200 bg-white ${isKiosk ? "p-5 md:p-6" : "p-4"}`}
    >
      <h2
        className={
          isKiosk
            ? "mb-4 text-lg font-semibold text-slate-900 md:text-xl"
            : "mb-4 text-xs font-medium uppercase tracking-wide text-slate-500"
        }
      >
        Comments
      </h2>

      {error ? (
        <div
          className={`mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800 ${isKiosk ? "text-base md:text-lg" : "text-sm"}`}
        >
          {error}
        </div>
      ) : null}

      <form
        onSubmit={(e) => void handlePost(e)}
        className={`mb-4 ${isKiosk ? "space-y-3" : "space-y-2"}`}
      >
        <textarea
          rows={3}
          maxLength={5000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Add a comment…"
          className={
            isKiosk
              ? "w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base md:text-lg"
              : "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
          }
        />
        <button
          type="submit"
          disabled={
            submitting || !body.trim() || (isKiosk && authorUserId == null)
          }
          className={
            isKiosk
              ? "inline-flex min-h-11 items-center justify-center rounded-lg bg-[#0070ba] px-5 text-base font-semibold text-white hover:bg-[#005ea6] disabled:opacity-50 md:min-h-12 md:text-lg"
              : "rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
          }
        >
          {submitting ? "Posting…" : "Post comment"}
        </button>
      </form>

      {loading ? (
        <div
          className={`flex items-center gap-2 py-4 text-slate-500 ${isKiosk ? "text-base md:text-lg" : "text-sm"}`}
        >
          <Loader2
            className={`animate-spin ${isKiosk ? "size-5" : "h-4 w-4"}`}
            aria-hidden
          />
          Loading comments…
        </div>
      ) : comments.length === 0 ? (
        <p className={isKiosk ? "text-base text-slate-500 md:text-lg" : "text-sm text-slate-500"}>
          No comments yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {comments.map((c) => (
            <li
              key={c.commentId}
              className={`rounded-lg border border-slate-200 bg-slate-50/50 ${isKiosk ? "px-4 py-3" : "px-3 py-2"}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p
                    className={
                      isKiosk
                        ? "text-sm font-medium text-slate-700 md:text-base"
                        : "text-xs font-medium text-slate-700"
                    }
                  >
                    {c.authorName?.trim() || `User #${c.authorUserId}`}
                    <span className="ml-2 font-normal text-slate-500">
                      {formatDateTime(c.createdAt, variant)}
                    </span>
                  </p>
                  <p
                    className={`mt-1 whitespace-pre-wrap text-slate-800 ${isKiosk ? "text-base md:text-lg" : "text-sm"}`}
                  >
                    {c.body}
                  </p>
                </div>
                {!isKiosk && c.mine ? (
                  <button
                    type="button"
                    onClick={() => void handleDelete(c.commentId)}
                    disabled={deletingId === c.commentId}
                    className="shrink-0 rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                    aria-label="Delete comment"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
