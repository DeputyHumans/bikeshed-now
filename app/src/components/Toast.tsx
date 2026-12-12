// SPDX-License-Identifier: Apache-2.0
// Transient messages, announced politely.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Icon, type IconName } from "./Icon";

/**
 * Errors are announced ASSERTIVELY and stay a minute; successes are polite and
 * fade in seconds. Something that went wrong is worth interrupting for and
 * worth leaving on screen long enough to be read, and Dismiss takes it sooner.
 * It used to stay until dismissed, and a page that failed a few times wore a
 * stack of them that each had to be closed by hand.
 *
 * A busy toast is the third kind: it stays exactly as long as the work it
 * describes, and cannot be dismissed, because dismissing it would not stop the
 * work — only hide that it is still happening.
 */
interface Toast {
  id: number;
  message: string;
  kind: "info" | "error" | "busy";
  /** With a mark when the label is a status, as the first publish names its readership by Share's icon. */
  action?: { label: string; icon?: IconName; onSelect: () => void };
}

interface ToastApi {
  show: (message: string, action?: Toast["action"]) => void;
  error: (message: string, action?: Toast["action"]) => void;
  /**
   * Say what is happening for as long as `work` is pending, and hand `work`
   * back unchanged, so the caller's own `.then` and `.catch` still apply.
   *
   * For actions whose trigger is gone by the time they run — a menu item — and
   * so have no button left to show that they are busy.
   */
  during: <T>(message: string, work: Promise<T>) => Promise<T>;
}

const ToastContext = createContext<ToastApi | null>(null);

let nextId = 1;

/** How long each kind stays on screen, in milliseconds. A busy toast has no timer of its own. */
export const TOAST_LIFETIME_MS = { info: 4_000, withAction: 10_000, error: 60_000 } as const;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  /** Each timed toast's timer, by its id, so none outlives the provider: one firing once it is gone would update a tree that isn't there. */
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending.values()) clearTimeout(timer);
      pending.clear();
    };
  }, []);

  const remove = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer !== undefined) clearTimeout(timer);
    timers.current.delete(id);
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (toast: Omit<Toast, "id">) => {
      const id = nextId++;
      setToasts((list) => [...list, { ...toast, id }]);
      // One with an action, Undo above all, stays long enough to be reached
      // from the keyboard or a screen reader, not just glimpsed.
      const lifetime = toast.kind === "error" ? TOAST_LIFETIME_MS.error : toast.kind === "info" ? (toast.action ? TOAST_LIFETIME_MS.withAction : TOAST_LIFETIME_MS.info) : null;
      if (lifetime !== null) timers.current.set(id, setTimeout(() => remove(id), lifetime));
      return id;
    },
    [remove],
  );

  const api = useMemo<ToastApi>(
    () => ({
      show: (message, action) => void push({ message, kind: "info", action }),
      error: (message, action) => void push({ message, kind: "error", action }),
      during: (message, work) => {
        const id = push({ message, kind: "busy" });
        // Both arms, so this branch never reports a rejection of its own: the
        // caller still holds `work` and decides what a failure means.
        const done = () => remove(id);
        work.then(done, done);
        return work;
      },
    }),
    [push, remove],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-stack">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast${toast.kind === "info" ? "" : ` toast-${toast.kind}`}`}
            role={toast.kind === "error" ? "alert" : "status"}
            aria-live={toast.kind === "error" ? "assertive" : "polite"}
          >
            {toast.kind === "busy" ? <span className="spinner" aria-hidden="true" /> : null}
            <span>{toast.message}</span>
            {toast.kind === "busy" ? null : toast.action ? (
              <button
                type="button"
                className="toast-action"
                data-icon={toast.action.icon ? "" : undefined}
                onClick={() => {
                  toast.action?.onSelect();
                  remove(toast.id);
                }}
              >
                {toast.action.icon ? <Icon name={toast.action.icon} size={14} /> : null}
                {toast.action.label}
              </button>
            ) : (
              <button
                type="button"
                className="toast-action"
                onClick={() => remove(toast.id)}
              >
                Dismiss
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within <ToastProvider>");
  return ctx;
}
