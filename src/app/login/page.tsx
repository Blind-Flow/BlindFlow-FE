import { Suspense } from "react";
import { LoginPageContent } from "./_components/LoginPageContent";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#FFFFFF]" aria-busy="true" />
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}
