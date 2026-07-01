"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/api/clients";
import type { ClientCreateRequest, ClientType } from "@/types/client";

const TYPE_OPTIONS: { value: ClientType; label: string }[] = [
  { value: "INTERNAL", label: "Internal" },
  { value: "EXTERNAL", label: "External" },
];

export default function NewClientPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<ClientType>("INTERNAL");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);
      const body: ClientCreateRequest = { code: code.trim(), name: name.trim(), type };
      if (!body.code || !body.name) {
        setError("Please enter code and name.");
        return;
      }
      setSubmitting(true);
      createClient(body)
        .then((created) =>
          router.push(`/office/clients/${created.clientId}/edit?addMember=1`)
        )
        .catch((err) => {
          setError(err instanceof Error ? err.message : "Registration failed.");
        })
        .finally(() => setSubmitting(false));
    },
    [code, name, type, router]
  );

  return (
    <div className="animate-fade-in mx-auto max-w-xl">
      <div className="mb-6 flex items-center gap-4">
        <Link
          href="/office/clients"
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to list
        </Link>
      </div>

      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
        Add client
      </h1>

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <section className="rounded-xl border border-slate-300 bg-white p-4 shadow-sm">
          <div className="space-y-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <label
                htmlFor="client-code"
                className="text-sm text-slate-600 sm:w-28"
              >
                Code <span className="text-red-500">*</span>
              </label>
              <input
                id="client-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. CLIENT-01"
                required
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
              />
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <label
                htmlFor="client-name"
                className="text-sm text-slate-600 sm:w-28"
              >
                Name <span className="text-red-500">*</span>
              </label>
              <input
                id="client-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Client name"
                required
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
              />
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <label
                htmlFor="client-type"
                className="text-sm text-slate-600 sm:w-28"
              >
                Type <span className="text-red-500">*</span>
              </label>
              <select
                id="client-type"
                value={type}
                onChange={(e) => setType(e.target.value as ClientType)}
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
              >
                {TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <div className="flex gap-3 border-t border-slate-200 pt-6">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
          >
            {submitting ? "Saving…" : "Save"}
          </button>
          <Link
            href="/office/clients"
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
