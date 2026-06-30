import { Suspense } from "react";
import { ForgotPasswordPageContent } from "./_components/ForgotPasswordPageContent";

export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#FFFFFF]" aria-busy="true" />
      }
    >
      <ForgotPasswordPageContent />
    </Suspense>
  );
}
