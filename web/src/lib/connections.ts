import { ApiError } from "./api";

export type Connection = {
  clientName: string;
  redirectUri: string;
};

export async function connectionRequest<T>(
  path: string,
  userId: string,
  method = "GET",
  body?: object,
): Promise<T> {
  const response = await fetch(`/oauth/${path}`, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: { "X-Match-User": userId, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new ApiError(response.status, "connection_failed");
  return response.status === 204 ? (undefined as T) : response.json();
}
