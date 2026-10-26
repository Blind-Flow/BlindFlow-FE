"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";

import {
  cellRawValue,
  columnWidth,
  frozenColumnCount,
  headerGroups,
  isDateColumn,
  visibleColumns,
} from "@/lib/factoryStatusLedger/columns";
import { formatLedgerDate } from "@/lib/factoryStatusLedger/dates";
import { LEDGER_STATUS_LABELS, ledgerRowColor } from "@/lib/factoryStatusLedger/rowColor";
import type {
  FactoryStatusColumn,
  FactoryStatusLedgerRow,
} from "@/types/factoryStatusLedger";

const HEADER_ROW_HEIGHT = 28;
const BODY_ROW_HEIGHT = 26;
// 맨 왼쪽 행 번호 칸(엑셀 행 머리글처럼 항상 고정). 화면 표시 순서 기준 1..N — 저장 값 아님
const ROW_NUMBER_WIDTH = 44;
// 화면 밖 위·아래로 미리 그려 둘 행 수(빠른 스크롤 때 빈 칸 방지)
const OVERSCAN_ROWS = 20;
// 표 아래 여백 — 컨테이너 높이 = 창 높이 - 표 시작 위치 - 이 값
const BOTTOM_GAP = 16;

// border-separate라야 sticky 셀에도 격자선이 남는다(collapse면 스크롤 중 선이 사라짐)
const CELL_BORDER = "border-b border-r border-slate-300";
// 틀 고정 경계선 — 엑셀의 고정선처럼 굵게
const FROZEN_EDGE = "border-r-2 border-r-slate-500";

/**
 * 장부 표(읽기 전용) — 2단 헤더, 헤더 고정, BAY#(+상태)까지 틀 고정, 행 전체 색.
 * DETAILS·JOB#는 엑셀 "텍스트 줄 바꿈"처럼 칸 안에서 줄바꿈 — 긴 행만 높아진다(나머지 칸은 위 정렬).
 * 행 가상 스크롤: 보이는 행(+여유분)만 그리고 위·아래는 빈 spacer 행으로 높이를 채운다.
 * 행 높이가 가변이라 그린 행은 실제 높이를 재서(measureElement) 위치를 보정한다.
 * 페이지가 아니라 표 안에서 스크롤해야 헤더 고정이 유지되므로 컨테이너 높이를 창에 맞춘다.
 */
export function FactoryStatusLedgerTable({
  columns,
  rows,
  scrollResetKey,
  emptyMessage = "No rows.",
}: {
  columns: FactoryStatusColumn[];
  rows: FactoryStatusLedgerRow[];
  scrollResetKey?: string;
  emptyMessage?: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => {
      const top = el.getBoundingClientRect().top;
      setHeight(Math.max(240, window.innerHeight - top - BOTTOM_GAP));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [scrollResetKey]);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => BODY_ROW_HEIGHT,
    overscan: OVERSCAN_ROWS,
    // tbody 앞에 헤더 2줄이 있어 행 위치가 그만큼 밀린다
    scrollMargin: HEADER_ROW_HEIGHT * 2,
    getItemKey: (index) => rows[index].rowId,
  });
  const virtualRows = virtualizer.getVirtualItems();
  const paddingTop =
    virtualRows.length > 0 ? virtualRows[0].start - virtualizer.options.scrollMargin : 0;
  const paddingBottom =
    virtualRows.length > 0
      ? virtualizer.getTotalSize() - virtualRows[virtualRows.length - 1].end + virtualizer.options.scrollMargin
      : 0;

  const visible = visibleColumns(columns);
  const widths = visible.map(columnWidth);
  const frozenCount = frozenColumnCount(visible);
  const groups = headerGroups(visible);
  const tableWidth = ROW_NUMBER_WIDTH + widths.reduce((sum, w) => sum + w, 0);

  // 틀 고정 컬럼의 sticky left 값(행 번호 칸 + 왼쪽 컬럼 폭 누적)
  const stickyLefts: number[] = [];
  widths.reduce((left, w, i) => {
    stickyLefts[i] = left;
    return left + w;
  }, ROW_NUMBER_WIDTH);

  const frozenStyle = (index: number): CSSProperties | undefined =>
    index < frozenCount ? { position: "sticky", left: stickyLefts[index] } : undefined;
  const frozenEdge = (index: number) => (index === frozenCount - 1 ? FROZEN_EDGE : "");

  const renderCell = (
    row: FactoryStatusLedgerRow,
    column: FactoryStatusColumn,
    index: number,
    background: string
  ) => {
    const raw = cellRawValue(row, column);
    // td height는 최소 높이로 동작 — 줄바꿈된 DETAILS가 있으면 그 행만 높아진다
    // 데이터 칸은 전부 굵게(이사님 장부 기본 서식). 행 번호 칸은 엑셀 머리글처럼 보통 굵기
    const base = `${CELL_BORDER} ${frozenEdge(index)} h-[26px] px-1.5 py-[5px] align-top font-bold leading-4`;
    const singleLine = `${base} overflow-hidden whitespace-nowrap text-ellipsis`;
    const style: CSSProperties = { ...frozenStyle(index), background };
    if (index < frozenCount) style.zIndex = 10;

    if (column.systemField === "STATUS") {
      return (
        <td key={column.columnId} className={singleLine} style={style}>
          {LEDGER_STATUS_LABELS[row.status]}
        </td>
      );
    }

    if (column.systemField === "ORDER_NO") {
      return (
        <td key={column.columnId} className={`${base} break-words`} style={style}>
          {raw}
          {row.clientName === null && (
            <span
              title={`Client not registered${row.clientCode ? `: ${row.clientCode}` : ""}`}
              className="ml-1 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-yellow-300 align-[-2px] text-[10px] font-bold leading-none text-yellow-900 ring-1 ring-yellow-600"
            >
              !
            </span>
          )}
        </td>
      );
    }

    if (column.systemField === "DETAILS") {
      return (
        <td
          key={column.columnId}
          className={`${base} whitespace-pre-wrap break-words`}
          style={style}
        >
          {raw}
        </td>
      );
    }

    const text = raw === null ? "" : isDateColumn(column) ? formatLedgerDate(raw) : raw;
    return (
      <td key={column.columnId} className={singleLine} style={style} title={text || undefined}>
        {text}
      </td>
    );
  };

  return (
    <div
      ref={scrollRef}
      // relative z-0: sticky 헤더(z-index)가 표 밖 드롭다운(Client 필터 등) 위로 올라오지 않게 쌓임 맥락을 가둔다
      className="relative z-0 overflow-auto rounded-md border border-slate-300 bg-white"
      style={{ height: height ?? undefined }}
    >
      <table
        className="border-separate border-spacing-0 text-xs text-slate-900"
        style={{ tableLayout: "fixed", width: tableWidth }}
      >
        <colgroup>
          <col style={{ width: ROW_NUMBER_WIDTH }} />
          {widths.map((w, i) => (
            <col key={visible[i].columnId} style={{ width: w }} />
          ))}
        </colgroup>
        <thead>
          {/* 윗줄: 그룹 헤더. 그룹 없는 컬럼은 라벨이 두 줄을 차지 */}
          <tr style={{ height: HEADER_ROW_HEIGHT }}>
            <th
              rowSpan={2}
              aria-label="Row number"
              className={`${CELL_BORDER} ${frozenCount === 0 ? FROZEN_EDGE : ""} bg-slate-200`}
              style={{ position: "sticky", top: 0, left: 0, zIndex: 30 }}
            />
            {groups.map((group) => {
              const column = visible[group.startIndex];
              const isFrozen = group.startIndex < frozenCount;
              const lastIndex = group.startIndex + group.span - 1;
              return (
                <th
                  key={`${group.startIndex}-${group.groupLabel ?? column.columnId}`}
                  colSpan={group.span}
                  rowSpan={group.groupLabel === null ? 2 : 1}
                  className={`${CELL_BORDER} ${frozenEdge(lastIndex)} bg-slate-100 px-1.5 text-center font-semibold whitespace-nowrap`}
                  style={{
                    position: "sticky",
                    top: 0,
                    left: isFrozen ? stickyLefts[group.startIndex] : undefined,
                    zIndex: isFrozen ? 30 : 20,
                  }}
                >
                  {group.groupLabel ?? column.label}
                </th>
              );
            })}
          </tr>
          {/* 아랫줄: 그룹 안 컬럼 라벨 */}
          <tr style={{ height: HEADER_ROW_HEIGHT }}>
            {groups
              .filter((group) => group.groupLabel !== null)
              .flatMap((group) =>
                visible.slice(group.startIndex, group.startIndex + group.span).map((column, offset) => {
                  const index = group.startIndex + offset;
                  const isFrozen = index < frozenCount;
                  return (
                    <th
                      key={column.columnId}
                      className={`${CELL_BORDER} ${frozenEdge(index)} bg-slate-100 px-1.5 text-center font-semibold whitespace-nowrap`}
                      style={{
                        position: "sticky",
                        top: HEADER_ROW_HEIGHT,
                        left: isFrozen ? stickyLefts[index] : undefined,
                        zIndex: isFrozen ? 30 : 20,
                      }}
                    >
                      {column.label}
                    </th>
                  );
                })
              )}
          </tr>
        </thead>
        <tbody>
          {paddingTop > 0 && (
            <tr aria-hidden style={{ height: paddingTop }}>
              <td colSpan={visible.length + 1} />
            </tr>
          )}
          {virtualRows.map((virtualRow) => {
            const row = rows[virtualRow.index];
            const rowIndex = virtualRow.index;
            // sticky 셀은 불투명해야 하므로 행이 아니라 셀마다 배경을 칠한다
            const background = ledgerRowColor(row.status, row.hasInquiry) ?? "#FFFFFF";
            return (
              <tr
                key={virtualRow.key}
                data-index={virtualRow.index}
                ref={virtualizer.measureElement}
                style={{ height: BODY_ROW_HEIGHT }}
              >
                <td
                  className={`${CELL_BORDER} ${frozenCount === 0 ? FROZEN_EDGE : ""} bg-slate-100 px-1 py-[5px] text-right align-top text-[11px] leading-4 text-slate-500 tabular-nums`}
                  style={{ position: "sticky", left: 0, zIndex: 10 }}
                >
                  {rowIndex + 1}
                </td>
                {visible.map((column, index) => renderCell(row, column, index, background))}
              </tr>
            );
          })}
          {paddingBottom > 0 && (
            <tr aria-hidden style={{ height: paddingBottom }}>
              <td colSpan={visible.length + 1} />
            </tr>
          )}
        </tbody>
      </table>
      {rows.length === 0 && (
        <p className="p-6 text-sm text-slate-500">{emptyMessage}</p>
      )}
    </div>
  );
}
