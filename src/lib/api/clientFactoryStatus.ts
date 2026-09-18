// =============================================================================
// Client portal — GET /client/factory-status
// =============================================================================

import { clientFetcher } from "@/lib/api/clientFetcher";
import type { FactoryStatusItemResponse } from "@/types/factoryStatus";

export function getMyFactoryStatus(): Promise<FactoryStatusItemResponse[]> {
  return clientFetcher<FactoryStatusItemResponse[]>("/client/factory-status");
}
