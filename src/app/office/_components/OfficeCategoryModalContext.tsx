"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { CategoryResponse } from "@/types/category";
import { ManageCategoryModal } from "./ManageCategoryModal";

export type CategoryListUpdateHandler = (list: CategoryResponse[]) => void;

type OfficeCategoryModalContextValue = {
  openManageCategories: (onUpdated?: CategoryListUpdateHandler) => void;
};

const OfficeCategoryModalContext =
  createContext<OfficeCategoryModalContextValue | null>(null);

export function OfficeCategoryModalProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const onUpdatedRef = useRef<CategoryListUpdateHandler | undefined>(undefined);

  const openManageCategories = useCallback((onUpdated?: CategoryListUpdateHandler) => {
    onUpdatedRef.current = onUpdated;
    setOpen(true);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    onUpdatedRef.current = undefined;
  }, []);

  const handleCategoriesChange = useCallback((list: CategoryResponse[]) => {
    onUpdatedRef.current?.(list);
  }, []);

  const value: OfficeCategoryModalContextValue = { openManageCategories };

  return (
    <OfficeCategoryModalContext.Provider value={value}>
      {children}
      <ManageCategoryModal
        open={open}
        onClose={close}
        onCategoriesChange={handleCategoriesChange}
      />
    </OfficeCategoryModalContext.Provider>
  );
}

export function useOfficeCategoryModal(): OfficeCategoryModalContextValue {
  const ctx = useContext(OfficeCategoryModalContext);
  if (!ctx) {
    throw new Error(
      "useOfficeCategoryModal must be used within OfficeCategoryModalProvider"
    );
  }
  return ctx;
}
