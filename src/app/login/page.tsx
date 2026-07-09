import { Suspense } from "react";
import { LoginPageContent } from "./_components/LoginPageContent";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main
          className="min-h-dvh bg-gradient-to-b from-slate-50 to-slate-100"
          aria-busy="true"
        />
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}
