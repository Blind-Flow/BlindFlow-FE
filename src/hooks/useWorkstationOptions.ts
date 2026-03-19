import { useEffect, useMemo, useState } from 'react';
import { getWorkstations } from '@/lib/api/workstations';
import type { WorkstationResponse } from '@/types/workstation';

export type WorkstationOption = {
  label: string;
  value: number;
  raw: WorkstationResponse;
};

export interface UseWorkstationOptionsParams {
  /** 비활성 작업대까지 포함할지 여부 (기본값: false) */
  includeInactive?: boolean;
  /** label 포맷 커스터마이징 (기본: name만) */
  getLabel?: (w: WorkstationResponse) => string;
}

export interface UseWorkstationOptionsResult {
  options: WorkstationOption[];
  workstations: WorkstationResponse[];
  isLoading: boolean;
  error: Error | null;
  /** 강제 리로드용 */
  reload: () => void;
}

export function useWorkstationOptions(
  params?: UseWorkstationOptionsParams
): UseWorkstationOptionsResult {
  const [workstations, setWorkstations] = useState<WorkstationResponse[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [reloadFlag, setReloadFlag] = useState(0);

  const { includeInactive = false, getLabel } = params ?? {};

  useEffect(() => {
    let mounted = true;
    setIsLoading(true);
    setError(null);

    getWorkstations()
      .then((data) => {
        if (!mounted) return;
        setWorkstations(data ?? []);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setError(err instanceof Error ? err : new Error('Failed to load workstations.'));
        setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadFlag]);

  const options: WorkstationOption[] = useMemo(() => {
    const labelFn =
      getLabel ??
      ((w: WorkstationResponse) => w.name);

    let list = workstations;
    if (!includeInactive) {
      list = list.filter((w) => w.isActive);
    }

    return list.map((w) => ({
      label: labelFn(w),
      value: w.workstationId,
      raw: w,
    }));
  }, [workstations, includeInactive, getLabel]);

  const reload = () => {
    setReloadFlag((v) => v + 1);
  };

  return {
    options,
    workstations,
    isLoading,
    error,
    reload,
  };
}

