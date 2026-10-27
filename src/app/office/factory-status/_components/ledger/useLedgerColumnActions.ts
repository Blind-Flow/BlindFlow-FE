"use client";

import { useMemo, useRef } from "react";
import type { Dispatch, SetStateAction } from "react";

import {
  changeFactoryStatusColumnGroup,
  createFactoryStatusColumn,
  createFactoryStatusOptionList,
  renameFactoryStatusOptionList,
  reorderFactoryStatusColumns,
  updateFactoryStatusColumn,
  updateFactoryStatusOption,
} from "@/lib/api/officeFactoryStatusLedger";
import { latestColumnsFromConflict, upsertOptionList } from "@/lib/factoryStatusLedger/columnManagement";
import type { ToastInput } from "@/lib/notifications/toast/types";
import type {
  FactoryStatusColumn,
  FactoryStatusColumnCreateRequest,
  FactoryStatusColumnOrderRequest,
  FactoryStatusColumnUpdateRequest,
  FactoryStatusLedgerResponse,
  FactoryStatusOptionList,
} from "@/types/factoryStatusLedger";

/**
 * 헤더 메뉴의 컬럼·목록 관리(#358 F3). 성공하면 응답(컬럼 전체 / 목록 전체)으로 화면 상태를 통째로 교체한다.
 * 컬럼 409(다른 사람이 먼저 바꿈)는 응답에 담긴 최신 컬럼으로 바꾸고 다시 하라고 알린다 — 장부 재조회 불필요.
 * 각 동작은 성공 여부만 돌려준다(메뉴·창을 닫을지 판단용). 실패 토스트는 여기서 띄운다.
 */
export function useLedgerColumnActions(
  setLedger: Dispatch<SetStateAction<FactoryStatusLedgerResponse | null>>,
  pushToast: (input: ToastInput) => string
) {
  // 토스트 함수가 바뀌어도 동작 객체는 그대로(메뉴 컴포넌트에 넘김)
  const pushToastRef = useRef(pushToast);
  pushToastRef.current = pushToast;

  return useMemo(() => {
    const replaceColumns = (columns: FactoryStatusColumn[]) =>
      setLedger((prev) => prev && { ...prev, columns });

    const replaceOptionList = (list: FactoryStatusOptionList) =>
      setLedger((prev) => prev && { ...prev, optionLists: upsertOptionList(prev.optionLists, list) });

    const fail = (title: string, err: unknown) => {
      const latest = latestColumnsFromConflict(err);
      if (latest) {
        replaceColumns(latest);
        pushToastRef.current({
          title,
          body: "Columns were changed by someone else. The latest columns are now shown — please try again.",
          durationMs: 8000,
        });
        return;
      }
      pushToastRef.current({
        title,
        body: err instanceof Error ? err.message : "Request failed.",
        durationMs: 8000,
      });
    };

    const runColumns = async (title: string, call: () => Promise<FactoryStatusColumn[]>) => {
      try {
        replaceColumns(await call());
        return true;
      } catch (err) {
        fail(title, err);
        return false;
      }
    };

    // 새 목록은 컬럼 타입 변경 창에서 바로 고를 수 있게 만든 목록을 돌려준다
    const runOptionList = async (title: string, call: () => Promise<FactoryStatusOptionList>) => {
      try {
        const list = await call();
        replaceOptionList(list);
        return list;
      } catch (err) {
        fail(title, err);
        return null;
      }
    };

    return {
      createColumn: (request: FactoryStatusColumnCreateRequest) =>
        runColumns("Column not added", () => createFactoryStatusColumn(request)),
      updateColumn: (columnId: number, request: FactoryStatusColumnUpdateRequest) =>
        runColumns("Column not changed", () => updateFactoryStatusColumn(columnId, request)),
      reorderColumns: (request: FactoryStatusColumnOrderRequest) =>
        runColumns("Column not moved", () => reorderFactoryStatusColumns(request)),
      changeColumnGroup: (columnIds: number[], groupLabel: string | null) =>
        runColumns("Group not changed", () => changeFactoryStatusColumnGroup(columnIds, groupLabel)),
      createOptionList: (name: string) =>
        runOptionList("List not added", () => createFactoryStatusOptionList(name)),
      renameOptionList: (listId: number, name: string) =>
        runOptionList("List not renamed", () => renameFactoryStatusOptionList(listId, name)),
      updateOption: (optionId: number, changes: { label?: string; hidden?: boolean }) =>
        runOptionList("Option not changed", () => updateFactoryStatusOption(optionId, changes)),
    };
  }, [setLedger]);
}

export type LedgerColumnActions = ReturnType<typeof useLedgerColumnActions>;
