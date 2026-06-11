import { redirect } from "next/navigation";

/** Standalone URL는 Jobs · Handoff 탭으로 통일 */
export default function OfficePickupSignatureQueueRedirectPage() {
  redirect("/office/jobs?queue=handoff");
}
