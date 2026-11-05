"use client";

import { usePathname } from "next/navigation";

import { OfficeJobsMenu } from "./OfficeJobsMenu";
import { OfficeNavDivider, OfficeNavLink } from "./OfficeNavItem";
import { OfficeNotificationBell } from "./OfficeNotificationBell";
import { OfficeSettingsMenu } from "./OfficeSettingsMenu";

function isJobsNavActive(pathname: string) {
  return (
    pathname.startsWith("/office/jobs") ||
    pathname.startsWith("/office/job-bay-assignments")
  );
}

function isSettingsNavActive(pathname: string) {
  return (
    pathname.startsWith("/office/templates") ||
    pathname.startsWith("/office/users") ||
    pathname.startsWith("/office/clients") ||
    pathname.startsWith("/office/equipment") ||
    pathname.startsWith("/office/workstations") ||
    pathname.startsWith("/office/kiosks")
  );
}

export function OfficeHeaderNav() {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-0.5 text-sm">
      <OfficeJobsMenu active={isJobsNavActive(pathname)} />
      <OfficeNavDivider />
      <OfficeNavLink
        href="/office/issues"
        active={pathname.startsWith("/office/issues")}
      >
        Issues
      </OfficeNavLink>
      <OfficeNavLink
        href="/office/notices"
        active={pathname.startsWith("/office/notices")}
      >
        Notices
      </OfficeNavLink>
      {/* 장부화(#358)로 매일 쓰는 작업 화면이 되어 Settings에서 상단으로 올림 */}
      <OfficeNavLink
        href="/office/factory-status"
        active={pathname.startsWith("/office/factory-status")}
      >
        Factory Status
      </OfficeNavLink>
      <OfficeNavDivider />
      <OfficeSettingsMenu active={isSettingsNavActive(pathname)} />
      <OfficeNavDivider />
      <OfficeNotificationBell />
    </nav>
  );
}
