// =============================================================================
// Client portal — GET /client/factory-status
// =============================================================================

import { clientFetcher } from "@/lib/api/clientFetcher";
import type { ClientFactoryStatusResponse } from "@/types/factoryStatus";

export function getMyFactoryStatus(): Promise<ClientFactoryStatusResponse> {
  return clientFetcher<ClientFactoryStatusResponse>("/client/factory-status");
}
