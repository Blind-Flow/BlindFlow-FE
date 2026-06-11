"use client";

import { MeProfilePanel } from "@/components/me/MeProfilePanel";
import { changeClientPassword } from "@/lib/api/auth";
import { getClientMe, patchClientMe } from "@/lib/api/me";

export default function ClientAccountPage() {
  return (
    <MeProfilePanel
      variant="client"
      loadMe={getClientMe}
      saveMe={patchClientMe}
      changePassword={changeClientPassword}
    />
  );
}
