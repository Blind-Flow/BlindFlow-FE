"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getOfficePickupRequests } from "@/lib/api/officePickupRequests";
import type { OfficePickupScheduleRequestItemResponse } from "@/types/officePickupRequest";

const JOB_PICKUP_REQUESTS_FETCH_SIZE = 100;

export function useOfficeJobPickupRequests(jobId: number | null) {
  const [requests, setRequests] = useState<
    OfficePickupScheduleRequestItemResponse[]
  >([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    if (jobId == null || Number.isNaN(jobId)) {
      setRequests([]);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    getOfficePickupRequests({
      jobId,
      page: 0,
      size: JOB_PICKUP_REQUESTS_FETCH_SIZE,
      sortBy: "createdAt",
      sortDir: "desc",
    })
      .then((res) => setRequests(res.content))
      .catch((e: unknown) => {
        setRequests([]);
        setError(
          e instanceof Error ? e.message : "Failed to load pickup requests."
        );
      })
      .finally(() => setLoading(false));
  }, [jobId]);

  useEffect(() => {
    reload();
  }, [reload]);

  const proposed = useMemo(
    () => requests.filter((row) => row.status === "PROPOSED"),
    [requests]
  );

  const history = useMemo(
    () => requests.filter((row) => row.status !== "PROPOSED"),
    [requests]
  );

  const hasPendingProposed = proposed.length > 0;

  return {
    requests,
    proposed,
    history,
    hasPendingProposed,
    loading,
    error,
    reload,
  };
}
