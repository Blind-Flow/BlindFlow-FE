"use client";

import { usePathname } from "next/navigation";

import { OfficeNavDivider, OfficeNavLink } from "./OfficeNavItem";
import { OfficeNotificationBell } from "./OfficeNotificationBell";
import { OfficeSettingsMenu } from "./OfficeSettingsMenu";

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

/**
 * Office 상단 메뉴. 장부(#358) 운영 기간에는 Notices · Factory Status · Settings · 알림만 둔다(2026-10-29, 전원 같음).
 * Jobs(OfficeJobsMenu)·Issues는 메뉴에서만 뺐다 — 페이지는 그대로라 URL·알림 클릭으로는 열린다.
 * 되살릴 때는 git 이력(이 커밋 이전)의 Jobs 메뉴·Issues 링크를 다시 넣는다(OfficeJobsMenu 컴포넌트는 남겨 둠).
 */
export function OfficeHeaderNav() {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-0.5 text-sm">
      <OfficeNavLink
        href="/office/notices"
        active={pathname.startsWith("/office/notices")}
      >
        Notices
      </OfficeNavLink>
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
