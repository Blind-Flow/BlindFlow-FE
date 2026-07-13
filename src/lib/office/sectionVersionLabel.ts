import type { SectionVersionListItem } from "@/types/sectionVersion";

/**
 * Format LocalDateTime from BE (Australia/Sydney wall-clock, no offset).
 * Do not parse as UTC — display the wall-clock components as-is.
 */
export function formatSectionVersionCreatedAt(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value.trim());
  if (!m) return value;
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const month = months[Number(m[2]) - 1] ?? m[2];
  return `${Number(m[3])} ${month} ${m[1]}, ${m[4]}:${m[5]}`;
}

export function formatSectionVersionOptionLabel(
  version: SectionVersionListItem
): string {
  const base = `v${version.versionNumber}`;
  const when = formatSectionVersionCreatedAt(version.createdAt);
  return `${base} · ${when}`;
}
