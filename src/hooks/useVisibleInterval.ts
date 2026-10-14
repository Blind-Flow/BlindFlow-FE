"use client";

import { useEffect, useRef } from "react";

/**
 * 탭이 보이는 동안만 intervalMs마다 onTick 실행.
 * - 탭이 숨겨지면(document.hidden) 멈추고, 다시 보이면 즉시 1회 실행 후 주기 재시작
 * - 마운트 직후에는 실행하지 않음(첫 조회는 호출부가 따로 함)
 */
export function useVisibleInterval(
  onTick: () => void,
  intervalMs: number,
  enabled = true
): void {
  const onTickRef = useRef(onTick);
  useEffect(() => {
    onTickRef.current = onTick;
  });

  useEffect(() => {
    if (!enabled) return;
    let timer: number | null = null;

    const start = () => {
      if (timer !== null) return;
      timer = window.setInterval(() => onTickRef.current(), intervalMs);
    };
    const stop = () => {
      if (timer === null) return;
      window.clearInterval(timer);
      timer = null;
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        onTickRef.current();
        start();
      } else {
        stop();
      }
    };

    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [enabled, intervalMs]);
}
