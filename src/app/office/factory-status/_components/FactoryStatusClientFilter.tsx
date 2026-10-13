"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";

export type FactoryStatusClientOption = {
  code: string;
  name: string;
};

/**
 * Client 필터 — 코드·이름으로 검색해서 고르는 드롭다운 (#356).
 * value가 null이면 전체(All clients). 키보드: ↑↓ 이동, Enter 선택, Esc 닫기.
 */
export function FactoryStatusClientFilter({
  options,
  value,
  onChange,
}: {
  options: FactoryStatusClientOption[];
  value: string | null;
  onChange: (code: string | null) => void;
}) {
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightIndex, setHighlightIndex] = useState(0);

  const selected = useMemo(
    () => options.find((option) => option.code === value) ?? null,
    [options, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (option) =>
        option.code.toLowerCase().includes(q) ||
        option.name.toLowerCase().includes(q),
    );
  }, [options, query]);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
  }, []);

  useEffect(() => {
    if (!open) return;
    setHighlightIndex(0);
    const t = requestAnimationFrame(() => searchInputRef.current?.focus());
    return () => cancelAnimationFrame(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open, close]);

  const choose = useCallback(
    (code: string) => {
      onChange(code);
      close();
    },
    [onChange, close],
  );

  function handleSearchKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIndex((i) =>
        filtered.length ? Math.min(i + 1, filtered.length - 1) : 0,
      );
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIndex((i) => Math.max(i - 1, 0));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      const option = filtered[highlightIndex];
      if (option) choose(option.code);
    }
  }

  return (
    <div ref={containerRef} className="relative sm:w-64">
      <div className="flex w-full items-center rounded-lg border border-slate-300 bg-white focus-within:border-[#0070ba] focus-within:ring-1 focus-within:ring-[#0070ba]">
        <button
          type="button"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={open ? listboxId : undefined}
          aria-label="Filter by client"
          onClick={() => (open ? close() : setOpen(true))}
          className={`min-w-0 flex-1 truncate px-3 py-2 text-left text-sm focus:outline-none ${
            selected ? "font-medium text-slate-900" : "text-slate-500"
          }`}
        >
          {selected
            ? `${selected.code} — ${selected.name}`
            : `All clients (${options.length})`}
        </button>
        {selected ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label="Clear client filter"
            className="mr-1 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        ) : (
          <ChevronDown
            className={`mr-2.5 h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
            aria-hidden
          />
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 z-30 mt-1 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 p-1.5">
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setHighlightIndex(0);
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search code or name…"
              autoComplete="off"
              aria-autocomplete="list"
              aria-controls={listboxId}
              className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
            />
          </div>
          <ul
            id={listboxId}
            role="listbox"
            aria-label="Clients"
            className="max-h-64 overflow-y-auto py-1"
          >
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-sm text-slate-500">No matches</li>
            ) : (
              filtered.map((option, idx) => {
                const isSelected = option.code === value;
                const isActive = idx === highlightIndex;
                return (
                  <li key={option.code} role="presentation">
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`flex w-full gap-2 px-3 py-1.5 text-left text-sm ${
                        isActive ? "bg-slate-100" : ""
                      } ${isSelected ? "text-[#0070ba]" : "text-slate-900"}`}
                      onMouseEnter={() => setHighlightIndex(idx)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => choose(option.code)}
                    >
                      <span className="shrink-0 font-medium">{option.code}</span>
                      <span className="min-w-0 truncate text-slate-500">
                        {option.name}
                      </span>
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
