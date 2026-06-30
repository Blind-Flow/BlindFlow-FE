"use client";

import { useRef, useState } from "react";
import { Loader2, Trash2, Upload } from "lucide-react";
import {
  deleteOfficeIssueImage,
  postOfficeIssueImageComplete,
  postOfficeIssueImagePresign,
  presignOfficeIssueImageDownload,
} from "@/lib/api/officeIssues";
import {
  deleteKioskIssueImage,
  postKioskIssueImageComplete,
  postKioskIssueImagePresign,
  presignKioskIssueImageDownload,
} from "@/lib/api/kioskIssues";
import { getOfficeUserIdFromToken } from "@/lib/auth/jwtPayload";
import { formatKioskIssueError } from "@/lib/kiosk/issueErrors";
import { formatOfficeIssueError } from "@/lib/office/issueErrors";
import type { OfficeIssueImageResponse } from "@/types/officeIssue";

export type IssueImagesSectionVariant = "office" | "kiosk";

export function IssueImagesSection({
  issueId,
  images,
  createdByUserId,
  mutable,
  onChanged,
  variant = "office",
  deleteUserId = null,
}: {
  issueId: number;
  images: OfficeIssueImageResponse[];
  createdByUserId: number;
  mutable: boolean;
  onChanged: () => void;
  variant?: IssueImagesSectionVariant;
  /** Kiosk: selected worker user id for DELETE ?userId= */
  deleteUserId?: number | null;
}) {
  const isKiosk = variant === "kiosk";
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [openingId, setOpeningId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const formatError = isKiosk ? formatKioskIssueError : formatOfficeIssueError;
  const officeUserId = getOfficeUserIdFromToken();

  const canDeleteImages = isKiosk
    ? mutable && deleteUserId != null && deleteUserId === createdByUserId
    : mutable && (officeUserId == null || officeUserId === createdByUserId);

  const handleUpload = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const presignBody = {
        originalFilename: file.name,
        contentType: file.type || undefined,
      };
      const presigned = isKiosk
        ? await postKioskIssueImagePresign(issueId, presignBody)
        : await postOfficeIssueImagePresign(issueId, presignBody);
      const putRes = await fetch(presigned.uploadUrl, {
        method: "PUT",
        headers: file.type ? { "Content-Type": file.type } : undefined,
        body: file,
      });
      if (!putRes.ok) {
        throw new Error(`Upload failed (${putRes.status}).`);
      }
      const completeBody = {
        objectKey: presigned.objectKey,
        fileName: file.name,
      };
      if (isKiosk) {
        await postKioskIssueImageComplete(issueId, completeBody);
      } else {
        await postOfficeIssueImageComplete(issueId, completeBody);
      }
      onChanged();
    } catch (err) {
      setError(formatError(err, "Failed to upload image."));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleOpenImage = async (attachmentId: number) => {
    setOpeningId(attachmentId);
    setError(null);
    try {
      const { downloadUrl } = isKiosk
        ? await presignKioskIssueImageDownload(issueId, attachmentId)
        : await presignOfficeIssueImageDownload(issueId, attachmentId);
      const opened = window.open(downloadUrl, "_blank", "noopener,noreferrer");
      if (isKiosk && opened == null) {
        setError(
          "The browser blocked the download window. Allow popups for this page or try again."
        );
      }
    } catch (err) {
      setError(formatError(err, "Failed to open image."));
    } finally {
      setOpeningId(null);
    }
  };

  const handleDelete = async (attachmentId: number) => {
    if (!confirm("Delete this image?")) return;
    setDeletingId(attachmentId);
    setError(null);
    try {
      if (isKiosk) {
        if (deleteUserId == null) return;
        await deleteKioskIssueImage(issueId, attachmentId, deleteUserId);
      } else {
        await deleteOfficeIssueImage(issueId, attachmentId);
      }
      onChanged();
    } catch (err) {
      setError(formatError(err, "Failed to delete image."));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      className={`rounded-xl border border-slate-200 bg-white ${isKiosk ? "p-5 md:p-6" : "p-4"}`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2
          className={
            isKiosk
              ? "text-lg font-semibold text-slate-900 md:text-xl"
              : "text-xs font-medium uppercase tracking-wide text-slate-500"
          }
        >
          Images
        </h2>
        {mutable ? (
          <>
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleUpload(file);
              }}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className={
                isKiosk
                  ? "inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-base font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 md:min-h-12 md:text-lg"
                  : "inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              }
            >
              {uploading ? (
                <Loader2
                  className={`animate-spin ${isKiosk ? "size-5" : "h-4 w-4"}`}
                  aria-hidden
                />
              ) : (
                <Upload className={isKiosk ? "size-5" : "h-4 w-4"} aria-hidden />
              )}
              Upload image
            </button>
          </>
        ) : null}
      </div>

      {error ? (
        <div
          className={`mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800 ${isKiosk ? "text-base md:text-lg" : "text-sm"}`}
        >
          {error}
        </div>
      ) : null}

      {images.length === 0 ? (
        <p className={isKiosk ? "text-base text-slate-500 md:text-lg" : "text-sm text-slate-500"}>
          No images attached.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {images.map((img) => (
            <div
              key={img.attachmentId}
              className="group relative overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
            >
              <button
                type="button"
                onClick={() => void handleOpenImage(img.attachmentId)}
                disabled={openingId === img.attachmentId}
                className="relative block w-full cursor-pointer disabled:cursor-wait"
                aria-label={`Open ${img.originalFilename}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.url}
                  alt={img.originalFilename}
                  className="aspect-square w-full object-cover transition group-hover:opacity-90"
                  onError={() => onChanged()}
                />
                {openingId === img.attachmentId ? (
                  <span className="absolute inset-0 flex items-center justify-center bg-white/60">
                    <Loader2
                      className={`animate-spin text-slate-600 ${isKiosk ? "size-6" : "h-5 w-5"}`}
                      aria-hidden
                    />
                  </span>
                ) : null}
              </button>
              <p
                className={`truncate px-2 py-1 text-slate-600 ${isKiosk ? "text-xs md:text-sm" : "text-xs"}`}
              >
                {img.originalFilename}
              </p>
              {canDeleteImages ? (
                <button
                  type="button"
                  onClick={() => void handleDelete(img.attachmentId)}
                  disabled={deletingId === img.attachmentId}
                  className={`absolute right-1 top-1 rounded bg-white/90 text-slate-600 shadow hover:text-red-700 disabled:opacity-50 ${isKiosk ? "p-1.5" : "p-1"}`}
                  aria-label="Delete image"
                >
                  <Trash2 className={isKiosk ? "size-5" : "h-4 w-4"} aria-hidden />
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
