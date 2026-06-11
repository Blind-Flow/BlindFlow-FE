"use client";

import { useEffect, useState } from "react";

import { hasKioskCredentials } from "@/lib/kiosk/kioskCredentials";

/**
 * SSR과 첫 클라이언트 렌더를 맞추기 위해, 마운트 전에는 항상 false입니다.
 * hydration 이후 localStorage 기준 실제 값으로 갱신됩니다.
 */
export function useHasKioskCredentials(): boolean {
  const [has, setHas] = useState(false);
  useEffect(() => {
    setHas(hasKioskCredentials());
  }, []);
  return has;
}
