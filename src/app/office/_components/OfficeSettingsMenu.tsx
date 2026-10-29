"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";

import { OfficeNavMenuButton } from "./OfficeNavItem";
import { officeNavMenuLinkClass, officeNavMenuPanelClass } from "./officeNavStyles";
import { useOfficeNavDropdown } from "./useOfficeNavDropdown";

/**
 * Settings 드롭다운. 장부(#358) 운영 기간에는 Clients·Staff만 둔다(2026-10-29, 전원 같음).
 * Templates·Equipment·Manage categories·Manage fabrics는 Jobs·Kiosk용이라 메뉴에서만 뺐다 — 페이지·모달은 그대로라
 * URL로는 들어갈 수 있고, 되살릴 때는 git 이력(이 커밋 이전)의 항목을 다시 넣으면 된다.
 */
export function OfficeSettingsMenu({ active }: { active?: boolean }) {
  const { open, rootRef, toggle, close } = useOfficeNavDropdown();

  return (
    <div className="relative" ref={rootRef}>
      <OfficeNavMenuButton active={active} expanded={open} onClick={toggle}>
        Settings
        <ChevronDown
          className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </OfficeNavMenuButton>
      {open ? (
        <div className={officeNavMenuPanelClass} role="menu">
          <Link
            href="/office/clients"
            role="menuitem"
            className={officeNavMenuLinkClass}
            onClick={close}
          >
            Clients
          </Link>
          <Link
            href="/office/users"
            role="menuitem"
            className={officeNavMenuLinkClass}
            onClick={close}
          >
            Staff
          </Link>
        </div>
      ) : null}
    </div>
  );
}
