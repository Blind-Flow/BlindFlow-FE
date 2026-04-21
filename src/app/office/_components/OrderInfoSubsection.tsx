import type { ReactNode } from "react";

type SubsectionProps = {
  title: string;
  children: ReactNode;
  /**
   * When true (default), the card fills the order-info grid cell height so all
   * four subsections align. When false, the card is only as tall as its content.
   */
  fillHeight?: boolean;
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

export function OrderInfoSubsection({
  title,
  children,
  fillHeight = true,
}: SubsectionProps) {
  const outerClass = fillHeight
    ? "flex h-full min-h-0 w-full flex-col rounded-md border-2 border-slate-300 bg-white px-2.5 pt-2.5 pb-2 shadow-sm"
    : "flex h-auto w-full min-h-0 flex-col self-start rounded-md border-2 border-slate-300 bg-white px-2.5 pt-2.5 pb-1.5 shadow-sm";

  const innerClass = fillHeight
    ? "flex min-h-0 flex-1 flex-col"
    : "flex min-h-0 flex-col";

  return (
    <div className={outerClass}>
      <h3 className="mb-2 shrink-0 border-b-2 border-slate-300 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
        {title}
      </h3>
      <div className={innerClass}>{children}</div>
    </div>
  );
}
