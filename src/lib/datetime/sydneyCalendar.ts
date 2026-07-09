// =============================================================================
// Australia/Sydney calendar helpers (archive registered filter, jobNo preview)
// =============================================================================

export const ARCHIVE_REGISTERED_FILTER_ALL = "all" as const;

export type ArchiveRegisteredYearFilter =
  | typeof ARCHIVE_REGISTERED_FILTER_ALL
  | number;

export type ArchiveRegisteredMonthFilter =
  | typeof ARCHIVE_REGISTERED_FILTER_ALL
  | number;

export function getSydneyYearMonth(
  date: Date = new Date()
): { year: number; month: number } {
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Sydney",
    year: "numeric",
    month: "numeric",
  }).formatToParts(date);
  return {
    year: Number(parts.find((p) => p.type === "year")?.value ?? "0"),
    month: Number(parts.find((p) => p.type === "month")?.value ?? "0"),
  };
}

/** Archive year dropdown — current Sydney year down to yearsBack prior years. */
export function buildArchiveYearOptions(yearsBack = 4): number[] {
  const { year: currentYear } = getSydneyYearMonth();
  const years: number[] = [];
  for (let y = currentYear; y >= currentYear - yearsBack; y--) {
    years.push(y);
  }
  return years;
}

const MONTH_NAME_FORMATTER = new Intl.DateTimeFormat("en-AU", {
  month: "long",
  timeZone: "UTC",
});

/** Archive month dropdown — 1..12 with English month labels. */
export const ARCHIVE_MONTH_OPTIONS: readonly { value: number; label: string }[] =
  Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    return {
      value: month,
      label: MONTH_NAME_FORMATTER.format(
        new Date(Date.UTC(2026, index, 1))
      ),
    };
  });

export function archiveRegisteredMonthQueryParams(
  year: ArchiveRegisteredYearFilter,
  month: ArchiveRegisteredMonthFilter
): { createdYear?: number; createdMonth?: number } {
  if (
    year === ARCHIVE_REGISTERED_FILTER_ALL ||
    month === ARCHIVE_REGISTERED_FILTER_ALL
  ) {
    return {};
  }
  return { createdYear: year, createdMonth: month };
}

export function defaultArchiveRegisteredFilter(): {
  year: ArchiveRegisteredYearFilter;
  month: ArchiveRegisteredMonthFilter;
} {
  return {
    year: ARCHIVE_REGISTERED_FILTER_ALL,
    month: ARCHIVE_REGISTERED_FILTER_ALL,
  };
}
