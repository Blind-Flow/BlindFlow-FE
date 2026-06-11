// =============================================================================
// Toast — shared notification toast types (PR1)
// =============================================================================

export const TOAST_MAX_VISIBLE = 4;
export const TOAST_DEFAULT_DURATION_MS = 30_000;

export type ToastInput = {
  title: string;
  body: string;
  /** Auto-dismiss after ms; omit for default (30s). */
  durationMs?: number;
};

export type ToastRecord = ToastInput & {
  id: string;
  durationMs: number;
};

export type ToastContextValue = {
  toasts: readonly ToastRecord[];
  pushToast: (input: ToastInput) => string;
  dismissToast: (id: string) => void;
};
