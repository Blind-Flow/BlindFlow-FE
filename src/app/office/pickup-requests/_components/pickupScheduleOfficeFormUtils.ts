/** `<input type="time">` 값과 API LocalTime 문자열 상호 변환 */
export function hhmmssToTimeInput(v: string | null | undefined): string {
  if (v == null || !String(v).trim()) return "";
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String(v).trim());
  if (!m) return "";
  return `${m[1].padStart(2, "0")}:${m[2]}`;
}

export function timeInputToHhmmss(v: string): string | undefined {
  const t = v.trim();
  if (!t) return undefined;
  if (/^\d{1,2}:\d{2}$/.test(t)) {
    const [h, m] = t.split(":");
    return `${h.padStart(2, "0")}:${m.padStart(2, "0")}:00`;
  }
  return t;
}
