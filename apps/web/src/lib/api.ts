import type { ProblemDto } from "@app/dto";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly problem: ProblemDto,
  ) {
    super(problem.message);
  }
}

/** Same-origin call to the API (vite proxies /api in dev). A FormData body is sent as is, anything else as JSON. 204 resolves to undefined. */
export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const form = init?.body instanceof FormData ? init.body : undefined;
  const response = await fetch(`/api${path}`, {
    method: init?.method,
    headers: init?.body && !form ? { "content-type": "application/json" } : undefined,
    body: form ?? (init?.body ? JSON.stringify(init.body) : undefined),
    credentials: "include",
  });
  if (response.status === 204) return undefined as T;
  const json = await response.json().catch(() => ({ message: "Something went wrong" }));
  if (!response.ok) throw new ApiError(response.status, json);
  return json as T;
}
