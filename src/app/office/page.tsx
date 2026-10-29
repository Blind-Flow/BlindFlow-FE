import { redirect } from "next/navigation";

export default function OfficePage() {
  // 장부(#358) 운영 기간 Office 첫 화면 = Factory Status(2026-10-29)
  redirect("/office/factory-status");
}
