"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChevronDown } from "lucide-react";
import { ORDER_INFO_CLIENT_TRIGGER_CLASS } from "@/app/office/_components/orderInfoAppearance";
import { NAV_SKIP_ATTR } from "@/lib/keyboardNav/fieldNavigation";

export type SearchableSelectOption = {
  value: number;
  label: string;
};

type SearchableSelectProps = {
  id: string;
  options: SearchableSelectOption[];
  value: number;
  onChange: (value: number) => void;
  searchPlaceholder?: string;
  emptyMessage?: string;
  /** Optional visible caption element id (e.g. Order info `<p>` label). */
  "aria-labelledby"?: string;
  "aria-invalid"?: boolean;
  /**
   * 서버 검색 모드: 지정 시 options를 로컬에서 거르지 않고, 검색어 변경을 부모에 위임한다.
   * (options = 서버가 돌려준 검색 결과)
   */
  onQueryChange?: (query: string) => void;
  /** 서버 검색 모드에서 선택값이 현재 options에 없을 때 트리거에 표시할 라벨 */
  selectedLabel?: string;
  /** 서버 검색 중 표시 */
  loading?: boolean;
};

export function SearchableSelect({
  id,
  options,
  value,
  onChange,
  searchPlaceholder = "Search…",
  emptyMessage = "No matches",
  "aria-labelledby": ariaLabelledBy,
  "aria-invalid": ariaInvalid,
  onQueryChange,
  selectedLabel,
  loading = false,
}: SearchableSelectProps) {
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightIndex, setHighlightIndex] = useState(0);

  const selected = useMemo(
    () => options.find((o) => o.value === value),
    [options, value]
  );

  const serverMode = onQueryChange != null;
  const triggerLabel = selected?.label ?? (value ? selectedLabel : undefined);

  useEffect(() => {
    onQueryChange?.(query);
  }, [query, onQueryChange]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || serverMode) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query, serverMode]);

  useEffect(() => {
    if (!open) return;
    setHighlightIndex(0);
    const t = requestAnimationFrame(() => searchInputRef.current?.focus());
    return () => cancelAnimationFrame(t);
  }, [open]);

  useEffect(() => {
    if (highlightIndex >= filtered.length) {
      setHighlightIndex(Math.max(0, filtered.length - 1));
    }
  }, [filtered.length, highlightIndex]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  // 키보드로 고르거나 닫으면 트리거로 포커스를 돌려 다음 칸 이동을 이어갈 수 있게
  const choose = useCallback(
    (v: number) => {
      onChange(v);
      setOpen(false);
      setQuery("");
      triggerRef.current?.focus();
    },
    [onChange]
  );

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!open) return;
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        setQuery("");
        triggerRef.current?.focus();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightIndex((i) =>
          filtered.length ? Math.min(i + 1, filtered.length - 1) : 0
        );
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightIndex((i) => (filtered.length ? Math.max(i - 1, 0) : 0));
        return;
      }
      if (e.key === "Enter" && filtered.length > 0) {
        e.preventDefault();
        const opt = filtered[highlightIndex];
        if (opt) choose(opt.value);
      }
    },
    [open, filtered, highlightIndex, choose]
  );

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        id={id}
        aria-labelledby={ariaLabelledBy}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listboxId : undefined}
        aria-invalid={ariaInvalid}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          // 닫힌 상태의 방향키는 칸 이동(handleFieldNavKeyDown)에 쓰므로 Enter만 목록 열기. Space는 버튼 클릭으로 열림
          if (!open && e.key === "Enter") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={`w-full ${ORDER_INFO_CLIENT_TRIGGER_CLASS}`}
      >
        <span className={triggerLabel ? "" : "text-slate-400"}>
          {triggerLabel ?? "Select client"}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 p-1.5" {...{ [NAV_SKIP_ATTR]: "" }}>
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setHighlightIndex(0);
              }}
              onKeyDown={onKeyDown}
              placeholder={searchPlaceholder}
              autoComplete="off"
              aria-autocomplete="list"
              aria-controls={listboxId}
              className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
            />
          </div>
          <ul
            id={listboxId}
            role="listbox"
            aria-label="Options"
            className="max-h-48 overflow-y-auto py-1"
          >
            {loading && filtered.length === 0 ? (
              <li className="px-2.5 py-2 text-sm text-slate-500">Searching…</li>
            ) : filtered.length === 0 ? (
              <li className="px-2.5 py-2 text-sm text-slate-500">
                {emptyMessage}
              </li>
            ) : (
              filtered.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isActive = idx === highlightIndex;
                return (
                  <li key={opt.value} role="presentation">
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      id={`${listboxId}-opt-${opt.value}`}
                      className={`flex w-full px-2.5 py-1.5 text-left text-sm ${
                        isActive ? "bg-slate-100" : ""
                      } ${isSelected ? "font-medium text-[#0070ba]" : "text-slate-900"}`}
                      onMouseEnter={() => setHighlightIndex(idx)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => choose(opt.value)}
                    >
                      {opt.label}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
