import type { ClientResponse } from "@/types/client";

/** Active clients for selects; keeps the user's current client if it is inactive. */
export function clientsForUserSelect(
  all: ClientResponse[],
  selectedClientId?: number | null
): ClientResponse[] {
  const active = all.filter((c) => c.isActive);
  if (selectedClientId == null) return active;

  const selected = all.find((c) => c.clientId === selectedClientId);
  if (
    selected &&
    !selected.isActive &&
    !active.some((c) => c.clientId === selectedClientId)
  ) {
    return [...active, selected];
  }
  return active;
}
