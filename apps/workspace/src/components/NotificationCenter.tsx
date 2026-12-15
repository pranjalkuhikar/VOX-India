import { useCallback, useEffect, useRef, useState } from "react";
import type { AuthSession } from "./AuthPanel";
import { authorizedFetch } from "../lib/authFetch";

type NotificationItem = {
  _id: string;
  type: string;
  title: string;
  message: string;
  link: string;
  readAt: string | null;
  createdAt: string;
};

type Props = {
  session: AuthSession;
  onSessionRefreshed?: (session: AuthSession) => void;
  onSessionExpired?: () => void;
};

const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/$/, "");

export default function NotificationCenter({ session, onSessionRefreshed, onSessionExpired }: Props) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const onRefreshRef = useRef(onSessionRefreshed);
  const onExpiredRef = useRef(onSessionExpired);
  onRefreshRef.current = onSessionRefreshed;
  onExpiredRef.current = onSessionExpired;

  const request = useCallback(async (path: string, init: RequestInit = {}) => {
    const response = await authorizedFetch(`${API_URL}/api/v1/notifications${path}`, {
      ...init,
      token: session.token,
      clientId: "workspace",
      onSessionRefreshed: next => onRefreshRef.current?.(next),
      onSessionExpired: () => onExpiredRef.current?.(),
      headers: { "Content-Type": "application/json", ...init.headers },
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message || "Could not load notifications");
    return result.data;
  }, [session.token]);

  const load = useCallback(async () => {
    try {
      const data = await request("?limit=30");
      setItems(data.items || []);
      setUnreadCount(data.unreadCount || 0);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load notifications");
    }
  }, [request]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { void load(); }, 30000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function markRead(id: string) {
    setBusy(true);
    try {
      const data = await request(`/${id}/read`, { method: "PATCH" });
      setItems(current => current.map(item => item._id === id ? data.notification : item));
      setUnreadCount(count => Math.max(0, count - (items.find(item => item._id === id)?.readAt ? 0 : 1)));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update notification");
    } finally { setBusy(false); }
  }

  async function markAllRead() {
    setBusy(true);
    try {
      await request("/read-all", { method: "PATCH" });
      setItems(current => current.map(item => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
      setUnreadCount(0);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update notifications");
    } finally { setBusy(false); }
  }

  return (
    <div className="notification-center">
      <button
        className="notification-trigger"
        type="button"
        aria-expanded={open}
        aria-label={`Notifications, ${unreadCount} unread`}
        onClick={() => { setOpen(value => !value); if (!open) void load(); }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && <b>{unreadCount > 99 ? "99+" : unreadCount}</b>}
      </button>

      {open && (
        <section className="notification-popover" aria-label="Notifications">
          <header className="notification-head">
            <div>
              <strong>Notifications</strong>
              <small>{unreadCount} unread</small>
            </div>
            <button type="button" disabled={busy || unreadCount === 0} onClick={() => void markAllRead()}>
              Mark all read
            </button>
          </header>
          {error && <p className="notification-error" role="alert">{error}</p>}
          {items.length === 0 ? (
            <p className="notification-empty">You're all caught up. New quotation updates will appear here.</p>
          ) : (
            <div className="notification-list">
              {items.map(item => (
                <article className={`notification-item ${item.readAt ? "read" : "unread"}`} key={item._id}>
                  <button
                    type="button"
                    className="notification-content"
                    onClick={() => {
                      if (!item.readAt) void markRead(item._id);
                      if (item.link) window.location.hash = item.link.replace(/^\/#?/, "");
                      setOpen(false);
                    }}
                  >
                    <span className="notification-dot" aria-hidden="true" />
                    <span>
                      <strong>{item.title}</strong>
                      <small>{item.message}</small>
                      <time>{new Date(item.createdAt).toLocaleString()}</time>
                    </span>
                  </button>
                  {!item.readAt && (
                    <button type="button" className="notification-read-one" aria-label="Mark as read" onClick={() => void markRead(item._id)}>
                      ✓
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
      {open && <div className="notification-dismiss" aria-hidden="true" onClick={() => setOpen(false)} />}
    </div>
  );
}
