import { Suspense } from "react";
import { ClientForgotPasswordPageContent } from "../login/forgot-password/_components/ClientForgotPasswordPageContent";

/** First-time account activation for client members: same OTP flow as forgot password, activation copy. */
export default function ClientActivatePage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-dvh min-h-screen bg-[#FFFFFF]" aria-busy="true" />
      }
    >
      <ClientForgotPasswordPageContent mode="activate" />
    </Suspense>
  );
}
