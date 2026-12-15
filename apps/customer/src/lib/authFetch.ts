import type { AuthSession } from "../components/AuthPanel";

const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/$/, "");
const refreshLock = "vox-one-auth-refresh";

async function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  const lockManager = (navigator as Navigator & { locks?: { request: <R>(name: string, callback: () => Promise<R>) => Promise<R> } }).locks;
  return lockManager ? lockManager.request(refreshLock, task) : task();
}

export async function authorizedCustomerFetch(
  url: string,
  options: {
    token: string;
    onSessionRefreshed?: (session: AuthSession) => void;
    onSessionExpired?: () => void;
  } & RequestInit,
): Promise<Response> {
  const { token, onSessionRefreshed, onSessionExpired, headers, ...init } = options;
  const run = (bearer: string) =>
    fetch(url, {
      ...init,
      headers: { ...headers, Authorization: `Bearer ${bearer}` },
    });

  let response = await run(token);
  if (response.status === 401) {
    try {
      const refreshRes = await withRefreshLock(() =>
        fetch(`${API_URL}/api/v1/auth/refresh`, {
          method: "POST",
          credentials: "include",
          headers: { "X-VOX-Client": "customer" },
        }),
      );
      if (refreshRes.ok) {
        const result = (await refreshRes.json()) as { data?: { accessToken: string; user: AuthSession["user"] } };
        if (result.data?.accessToken && result.data.user) {
          const next = { token: result.data.accessToken, user: result.data.user };
          onSessionRefreshed?.(next);
          response = await run(next.token);
        }
      }
    } catch {
      // Ignore network errors during refresh attempt
    }
    if (response.status === 401) {
      onSessionExpired?.();
    }
  }
  return response;
}
