export type AuthUser = { id: string; name: string; email: string; role: string };
export type AuthSession = { token: string; user: AuthUser };

const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/$/, "");
const refreshLock = "vox-one-auth-refresh";

async function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  const lockManager = (navigator as Navigator & { locks?: { request: <R>(name: string, callback: () => Promise<R>) => Promise<R> } }).locks;
  return lockManager ? lockManager.request(refreshLock, task) : task();
}

export async function refreshAuthSession(clientId: "workspace" | "management" | "customer"): Promise<AuthSession | null> {
  try {
    const response = await withRefreshLock(() =>
      fetch(`${API_URL}/api/v1/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: { "X-VOX-Client": clientId },
      }),
    );
    if (!response.ok) return null;
    const result = (await response.json()) as { data?: { accessToken: string; user: AuthUser } };
    if (!result.data?.accessToken || !result.data.user) return null;
    return { token: result.data.accessToken, user: result.data.user };
  } catch {
    return null;
  }
}

export async function authorizedFetch(
  url: string,
  options: {
    token: string;
    clientId: "workspace" | "management" | "customer";
    onSessionRefreshed?: (session: AuthSession) => void;
    onSessionExpired?: () => void;
  } & RequestInit,
): Promise<Response> {
  const { token, clientId, onSessionRefreshed, onSessionExpired, headers, ...init } = options;
  const run = (bearer: string) =>
    fetch(url, {
      ...init,
      headers: { ...headers, Authorization: `Bearer ${bearer}` },
    });

  let response = await run(token);
  if (response.status === 401) {
    const next = await refreshAuthSession(clientId);
    if (next) {
      onSessionRefreshed?.(next);
      response = await run(next.token);
    }
    if (response.status === 401) {
      onSessionExpired?.();
    }
  }
  return response;
}
