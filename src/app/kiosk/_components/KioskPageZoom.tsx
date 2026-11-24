"use client";

import { useLayoutEffect } from "react";

/**
 * Kiosk 화면 전체 배율 (Ctrl+휠 축소와 같은 효과).
 * Fully Kiosk에는 페이지 배율 설정이 없어서 코드에서 맞춘다.
 * 모달들이 document.body로 portal되므로 레이아웃 div가 아니라 <html>에 건다.
 */
export const KIOSK_PAGE_ZOOM = 0.85;

/**
 * zoom이 걸리면 최신 Chrome에선 dvh도 같이 줄어 레이아웃(min-h-dvh)이 화면 90%만 채운다.
 * 남는 하단이 흰색으로 보이지 않도록 <html> 배경을 레이아웃 그라데이션 끝색(slate-100)으로 맞춘다.
 */
const KIOSK_ROOT_BACKGROUND = "#f1f5f9";

export function KioskPageZoom() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const prevZoom = root.style.zoom;
    const prevBackground = root.style.backgroundColor;
    root.style.zoom = String(KIOSK_PAGE_ZOOM);
    root.style.backgroundColor = KIOSK_ROOT_BACKGROUND;
    return () => {
      root.style.zoom = prevZoom;
      root.style.backgroundColor = prevBackground;
    };
  }, []);

  return null;
}
