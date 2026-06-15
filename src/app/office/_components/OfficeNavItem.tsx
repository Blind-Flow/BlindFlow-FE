"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import {
  officeNavItemActiveClass,
  officeNavItemClass,
} from "./officeNavStyles";

export function OfficeNavLink({
  href,
  active,
  children,
}: {
  href: string;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`${officeNavItemClass} ${active ? officeNavItemActiveClass : ""}`}
      aria-current={active ? "page" : undefined}
    >
      {children}
    </Link>
  );
}

export function OfficeNavMenuButton({
  active,
  expanded,
  children,
  onClick,
}: {
  active?: boolean;
  expanded: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`${officeNavItemClass} ${active ? officeNavItemActiveClass : ""}`}
      aria-expanded={expanded}
      aria-haspopup="menu"
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function OfficeNavDivider() {
  return (
    <div className="mx-1.5 h-5 w-px shrink-0 bg-slate-200" aria-hidden />
  );
}
