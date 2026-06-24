"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";

import { OfficeNavMenuButton } from "./OfficeNavItem";
import {
  officeNavMenuLinkClass,
  officeNavMenuPanelClass,
} from "./officeNavStyles";
import { useOfficeNavDropdown } from "./useOfficeNavDropdown";

export function OfficeJobsMenu({ active }: { active?: boolean }) {
  const { open, rootRef, toggle, close } = useOfficeNavDropdown();

  return (
    <div className="relative" ref={rootRef}>
      <OfficeNavMenuButton active={active} expanded={open} onClick={toggle}>
        Jobs
        <ChevronDown
          className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </OfficeNavMenuButton>
      {open ? (
        <div className={officeNavMenuPanelClass} role="menu">
          <Link
            href="/office/jobs"
            role="menuitem"
            className={officeNavMenuLinkClass}
            onClick={close}
          >
            Active jobs
          </Link>
          <Link
            href="/office/jobs/archive"
            role="menuitem"
            className={officeNavMenuLinkClass}
            onClick={close}
          >
            Archive
          </Link>
          <Link
            href="/office/jobs/new"
            role="menuitem"
            className={officeNavMenuLinkClass}
            onClick={close}
          >
            New job
          </Link>
          <Link
            href="/office/jobs/history"
            role="menuitem"
            className={officeNavMenuLinkClass}
            onClick={close}
          >
            Job History
          </Link>
          <Link
            href="/office/job-bay-assignments"
            role="menuitem"
            className={officeNavMenuLinkClass}
            onClick={close}
          >
            Job bay
          </Link>
        </div>
      ) : null}
    </div>
  );
}
