import { createElement } from "react";

import type { PickupDocketGroup } from "@/lib/factoryStatusLedger/pickupDocket";

/**
 * docket PDF Blob. @react-pdf/renderer(용량 큼)와 문서 컴포넌트는 누를 때만 불러온다 — 장부 화면 첫 로딩에 영향 X.
 * 한글 글꼴(public/fonts/NotoSansKR-*.ttf)도 이때 처음 받는다.
 */
export async function renderPickupDocketPdf(groups: PickupDocketGroup[], pickupDate: string): Promise<Blob> {
  const [{ pdf }, { PickupDocketDocument, registerDocketFonts }] = await Promise.all([
    import("@react-pdf/renderer"),
    import("./PickupDocketDocument"),
  ]);
  const origin = window.location.origin;
  registerDocketFonts(`${origin}/fonts`);
  const logoSrc = `${origin}/company-logo.png`;
  // pdf()는 Document 요소를 받는다 — 래퍼 컴포넌트 타입이 DocumentProps와 안 맞아 단언
  const element = createElement(PickupDocketDocument, { groups, pickupDate, logoSrc }) as unknown as Parameters<typeof pdf>[0];
  return pdf(element).toBlob();
}
