"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { registerUser } from "@/lib/api/users";
import { getClients } from "@/lib/api/clients";
import { canAssignMasterOffice } from "@/lib/users/userFormRules";
import { registerUserErrorMessage } from "@/lib/users/userAccountErrors";
import type { RegisterUserRequest, Role } from "@/types/user";
import type { ClientResponse } from "@/types/client";

const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: "OFFICE", label: "Office" },
  { value: "WORKER", label: "Worker" },
  { value: "CLIENT", label: "Client" },
];

export default function NewUserPage() {
  const router = useRouter();
  const [clients, setClients] = useState<ClientResponse[]>([]);
  const [clientsLoading, setClientsLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [clientId, setClientId] = useState<number | "">("");
  const [role, setRole] = useState<Role>("OFFICE");
  const [isMaster, setIsMaster] = useState(false);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getClients({ page: 0, size: 500 })
      .then((res) => setClients(res.content.filter((c) => c.isActive)))
      .catch(() => setClients([]))
      .finally(() => setClientsLoading(false));
  }, []);

  const masterOfficeAllowed = canAssignMasterOffice(role);

  useEffect(() => {
    if (!masterOfficeAllowed) {
      setIsMaster(false);
    }
  }, [masterOfficeAllowed]);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);
      const id: number | undefined =
        clientId === "" ? undefined : clientId;
      if (id === undefined) {
        setError("Please select a client.");
        return;
      }
      const body: RegisterUserRequest = {
        email: email.trim(),
        fullName: fullName.trim(),
        clientId: id,
        role,
        isMaster: masterOfficeAllowed ? isMaster : false,
        phone: phone.trim() || undefined,
        address: address.trim() || undefined,
      };
      if (!body.email || !body.fullName) {
        setError("Please enter email and name.");
        return;
      }
      setSubmitting(true);
      registerUser(body)
        .then(() => router.push("/office/users"))
        .catch((err) => {
          setError(registerUserErrorMessage(err));
        })
        .finally(() => setSubmitting(false));
    },
    [email, fullName, clientId, role, isMaster, masterOfficeAllowed, phone, address, router]
  );

  return (
    <div className="animate-fade-in mx-auto max-w-xl">
      <div className="mb-6 flex items-center gap-4">
        <Link
          href="/office/users"
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to list
        </Link>
      </div>

      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
        Add staff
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
              <label htmlFor="user-email" className="text-sm text-slate-600 sm:w-28">
                Email <span className="text-red-500">*</span>
              </label>
              <input
                id="user-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@example.com"
                required
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
              />
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <label htmlFor="user-fullName" className="text-sm text-slate-600 sm:w-28">
                Name <span className="text-red-500">*</span>
              </label>
              <input
                id="user-fullName"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. John Doe"
                required
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
              />
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <label htmlFor="user-clientId" className="text-sm text-slate-600 sm:w-28">
                Client <span className="text-red-500">*</span>
              </label>
              <select
                id="user-clientId"
                value={clientId}
                onChange={(e) => setClientId(e.target.value === "" ? "" : Number(e.target.value))}
                required
                disabled={clientsLoading}
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20 disabled:opacity-60"
              >
                <option value="">Select</option>
                {clients.map((c) => (
                  <option key={c.clientId} value={c.clientId}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <label htmlFor="user-role" className="text-sm text-slate-600 sm:w-28">
                Role <span className="text-red-500">*</span>
              </label>
              <select
                id="user-role"
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
              >
                {ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            {masterOfficeAllowed ? (
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                <span className="text-sm text-slate-600 sm:w-28">Master</span>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isMaster}
                    onChange={(e) => setIsMaster(e.target.checked)}
                    className="rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba]"
                  />
                  <span className="text-sm text-slate-700">Master office</span>
                </label>
              </div>
            ) : null}
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <label htmlFor="user-phone" className="text-sm text-slate-600 sm:w-28">
                Phone
              </label>
              <input
                id="user-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="010-0000-0000"
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
              />
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-3">
              <label htmlFor="user-address" className="text-sm text-slate-600 sm:w-28">
                Address
              </label>
              <textarea
                id="user-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Optional"
                rows={2}
                className="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
              />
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
            href="/office/users"
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
