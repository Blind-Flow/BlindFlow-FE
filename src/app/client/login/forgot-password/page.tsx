import { Suspense } from "react";
import { ClientForgotPasswordPageContent } from "./_components/ClientForgotPasswordPageContent";

export default function ClientForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-dvh min-h-screen bg-[#FFFFFF]" aria-busy="true" />
      }
    >
      <ClientForgotPasswordPageContent />
    </Suspense>
  );
}
