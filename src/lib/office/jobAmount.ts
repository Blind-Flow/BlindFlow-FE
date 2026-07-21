/** Office Job amount (AUD, NUMERIC(12,2)). */

const AUD_FORMATTER = new Intl.NumberFormat("en-AU", {
  style: "currency",
  currency: "AUD",
});

/** Display amount; null/undefined/non-finite → em dash. */
export function formatAud(amount: number | null | undefined): string {
  if (amount == null || !Number.isFinite(amount)) return "—";
  return AUD_FORMATTER.format(amount);
}

/**
 * Parse optional amount input for create/edit.
 * Empty / whitespace → null (caller treats as omit / no change).
 * Invalid or out of NUMERIC(12,2) range → { ok: false, message }.
 */
export function parseJobAmountInput(
  raw: string
):
  | { ok: true; value: number | null }
  | { ok: false; message: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };

  // Allow common typing forms: "1250.5", "1,250.50"
  const normalized = trimmed.replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return {
      ok: false,
      message: "Enter a valid amount (up to 2 decimal places).",
    };
  }

  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) {
    return { ok: false, message: "Enter a valid non-negative amount." };
  }

  const [intPart, fracPart = ""] = normalized.split(".");
  if (intPart.length > 10 || fracPart.length > 2) {
    return {
      ok: false,
      message: "Amount must be at most 10 digits before the decimal and 2 after.",
    };
  }

  // Normalize to 2 decimal places for stable compare/send
  const rounded = Math.round(value * 100) / 100;
  return { ok: true, value: rounded };
}

/** String for controlled input from loaded amount. */
export function jobAmountToInputValue(
  amount: number | null | undefined
): string {
  if (amount == null || !Number.isFinite(amount)) return "";
  return String(amount);
}
