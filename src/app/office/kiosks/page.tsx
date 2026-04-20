import Link from "next/link";
import { ArrowLeft, Tablet } from "lucide-react";

export default function KiosksPlaceholderPage() {
  return (
    <div className="animate-fade-in mx-auto max-w-lg text-center">
      <Tablet className="mx-auto h-14 w-14 text-slate-300" aria-hidden />
      <h1 className="mt-4 text-xl font-semibold text-slate-900">Kiosks</h1>
      <p className="mt-2 text-sm text-slate-600">
        When the kiosk API is available, you will register, link, and manage iPad terminals here.
      </p>
      <Link
        href="/office/workstations"
        className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-[#0070ba] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to workstations
      </Link>
    </div>
  );
}
