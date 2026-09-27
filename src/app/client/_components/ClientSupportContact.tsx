import { CLIENT_SUPPORT_EMAIL } from "@/constants/clientSupport";

export function ClientSupportEmailLink() {
  return (
    <a
      href={`mailto:${CLIENT_SUPPORT_EMAIL}`}
      className="font-medium text-[#0070ba] underline-offset-2 hover:underline"
    >
      {CLIENT_SUPPORT_EMAIL}
    </a>
  );
}

/** Low-key help line at the bottom of client auth screens. */
export function ClientSupportContact({ className = "" }: { className?: string }) {
  return (
    <p className={`text-center text-xs text-slate-500 ${className}`}>
      Need help? <ClientSupportEmailLink />
    </p>
  );
}
