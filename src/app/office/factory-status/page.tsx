"use client";

import { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useOfficeMe } from "@/lib/me/useOfficeMe";
import { FactoryStatusLedgerView } from "./_components/ledger/FactoryStatusLedgerView";
import { FactoryStatusSnapshotView } from "./_components/FactoryStatusSnapshotView";

type FactoryStatusViewKey = "ledger" | "upload";

const VIEW_OPTIONS: { key: FactoryStatusViewKey; label: string }[] = [
  { key: "upload", label: "Excel upload" },
  { key: "ledger", label: "Ledger" },
];

/**
 * 장부(#358) 컷오버 전까지 두 화면으로 나눈다.
 * - 쓰기 권한자(Master·can_edit_factory_status): Client는 아직 snapshot을 보므로 연습 기간에도
 *   엑셀 업로드가 주 업무 → 업로드 화면이 기본, [Ledger] 전환(?view=ledger)으로 장부.
 * - 그 외 Office: 기존 snapshot 화면 그대로.
 * 컷오버 때 분기·전환·snapshot 화면을 함께 걷어낸다.
 */
function FactoryStatusPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { loading, canEditFactoryStatus } = useOfficeMe();

  const view: FactoryStatusViewKey =
    searchParams.get("view") === "ledger" ? "ledger" : "upload";

  if (loading) {
    return <p className="text-sm text-slate-500">Loading…</p>;
  }

  // /me 실패도 여기로 — 기존 화면이 안전한 기본값
  if (!canEditFactoryStatus) {
    return <FactoryStatusSnapshotView />;
  }

  const selectView = (key: FactoryStatusViewKey) => {
    if (key === view) return;
    // 보기를 바꾸면 장부 탭 등 다른 파라미터는 버린다(장부로 돌아오면 WIP부터)
    router.replace(key === "ledger" ? `${pathname}?view=ledger` : pathname);
  };

  const viewSwitch = (
    <div
      role="tablist"
      aria-label="Factory status view"
      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1"
    >
      {VIEW_OPTIONS.map(({ key, label }) => {
        const active = key === view;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => selectView(key)}
            className={`rounded-md px-3 py-1 text-sm font-medium transition-colors ${
              active
                ? "bg-slate-800 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );

  if (view === "upload") {
    return (
      <div>
        <div className="mb-4 flex justify-end">{viewSwitch}</div>
        <FactoryStatusSnapshotView />
      </div>
    );
  }

  // 지금은 쓰기 권한자만 여기 오지만, 컷오버 때 분기를 풀면 읽기 전용 Office도 같은 화면을 본다
  return <FactoryStatusLedgerView viewSwitch={viewSwitch} canEdit={canEditFactoryStatus} />;
}

export default function FactoryStatusPage() {
  return (
    <Suspense
      fallback={<p className="text-sm text-slate-500">Loading…</p>}
    >
      <FactoryStatusPageContent />
    </Suspense>
  );
}
