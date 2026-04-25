import { KioskStepDetailPanel } from "../_components/KioskStepDetailPanel";

export default async function KioskStepDetailPage({
  params,
}: {
  params: Promise<{ stepId: string }>;
}) {
  const { stepId } = await params;
  return <KioskStepDetailPanel stepIdParam={stepId} />;
}
