import { getAccessToken } from "@/lib/auth/tokens";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export const fetcher = async (endpoint: string, options?: RequestInit) => {
  const token = getAccessToken();
  const headers = new Headers(options?.headers);

  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });
  return response.json();
};