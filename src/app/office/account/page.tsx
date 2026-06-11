"use client";

import { MeProfilePanel } from "@/components/me/MeProfilePanel";
import { changeOfficePassword } from "@/lib/api/auth";
import { getOfficeMe, patchOfficeMe } from "@/lib/api/me";

export default function OfficeAccountPage() {
  return (
    <div className="animate-fade-in pb-24">
      <MeProfilePanel
        variant="office"
        loadMe={getOfficeMe}
        saveMe={patchOfficeMe}
        changePassword={changeOfficePassword}
      />
    </div>
  );
}
