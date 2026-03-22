import type { ReactNode } from "react";

type SubsectionProps = {
  title: string;
  children: ReactNode;
};

type GroupListProps = {
  children: ReactNode;
  /** When false, no tray border (only tint + gaps between subsection cards). */
  framed?: boolean;
};

/** Gray tray: stacks white bordered cards so gaps read as separate “slots”. */
export function OrderInfoGroupList({ children, framed = true }: GroupListProps) {
  return (
    <div
      className={
        framed
          ? "mt-2.5 rounded-lg border-2 border-slate-300 bg-slate-100 p-1.5 shadow-inner"
          : "mt-2.5 rounded-lg bg-slate-100 p-1.5"
      }
    >
      <div className="flex flex-col gap-1.5">{children}</div>
    </div>
  );
}

export function OrderInfoSubsection({ title, children }: SubsectionProps) {
  return (
    <div className="rounded-md border-2 border-slate-300 bg-white p-2.5 shadow-sm">
      <h3 className="mb-2 border-b-2 border-slate-300 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
        {title}
      </h3>
      {children}
    </div>
  );
}
