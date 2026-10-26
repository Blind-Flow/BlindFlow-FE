"use client";

import { useEffect, useState } from "react";
import { getOfficeMe } from "@/lib/api/me";
import type { MeResponse } from "@/types/me";
import { canMutateOfficePickupSchedule } from "@/lib/me/canMutateOfficePickupSchedule";
import { canEditFactoryStatusLedger } from "@/lib/me/canEditFactoryStatusLedger";

export function useOfficeMe() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getOfficeMe()
      .then((data) => {
        if (!cancelled) setMe(data);
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e);
          setMe(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return {
    me,
    loading,
    error,
    canMutatePickupSchedule: canMutateOfficePickupSchedule(me),
    canEditFactoryStatus: canEditFactoryStatusLedger(me),
  };
}
