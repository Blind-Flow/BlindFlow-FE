"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";

import { useOfficeCategoryModal } from "./OfficeCategoryModalContext";
import { useOfficeFabricModal } from "./OfficeFabricModalContext";
import { OfficeNavMenuButton } from "./OfficeNavItem";
import {
  officeNavMenuButtonClass,
  officeNavMenuLinkClass,
  officeNavMenuPanelClass,
} from "./officeNavStyles";
import { useOfficeNavDropdown } from "./useOfficeNavDropdown";

export function OfficeSettingsMenu({ active }: { active?: boolean }) {
  const { open, rootRef, toggle, close } = useOfficeNavDropdown();
  const { openManageCategories } = useOfficeCategoryModal();
  const { openManageFabrics } = useOfficeFabricModal();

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
            href="/office/templates"
            role="menuitem"
            className={officeNavMenuLinkClass}
            onClick={close}
          >
            Templates
          </Link>
          <Link
            href="/office/users"
            role="menuitem"
            className={officeNavMenuLinkClass}
            onClick={close}
          >
            Staff
          </Link>
          <Link
            href="/office/clients"
            role="menuitem"
            className={officeNavMenuLinkClass}
            onClick={close}
          >
            Clients
          </Link>
          <Link
            href="/office/equipment"
            role="menuitem"
            className={officeNavMenuLinkClass}
            onClick={close}
          >
            Equipment
          </Link>
          <Link
            href="/office/factory-status"
            role="menuitem"
            className={officeNavMenuLinkClass}
            onClick={close}
          >
            Factory Status
          </Link>
          <div className="my-1 border-t border-slate-100" role="separator" />
          <button
            type="button"
            role="menuitem"
            className={officeNavMenuButtonClass}
            onClick={() => {
              close();
              openManageCategories();
            }}
          >
            Manage categories
          </button>
          <button
            type="button"
            role="menuitem"
            className={officeNavMenuButtonClass}
            onClick={() => {
              close();
              openManageFabrics();
            }}
          >
            Manage fabrics
          </button>
        </div>
      ) : null}
    </div>
  );
}
