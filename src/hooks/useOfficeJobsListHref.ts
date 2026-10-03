import { useEffect, useState } from "react";
import { readOfficeJobsListHref } from "@/lib/office/officeJobBackHref";

/** 마지막으로 본 active jobs 목록 URL (sessionStorage). SSR/첫 렌더에서는 null. */
export function useOfficeJobsListHref(): string | null {
  const [href, setHref] = useState<string | null>(null);
  useEffect(() => {
    setHref(readOfficeJobsListHref());
  }, []);
  return href;
}
