"use client";

import React, { useEffect, useState } from "react";

export interface ToastPayload {
  id: string;
  title: string;
  description: string;
}

const TOAST_EVENT = "drdiet-admin-toast";

export function showAdminToast(title: string, description: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<Omit<ToastPayload, "id">>(TOAST_EVENT, {
      detail: { title, description },
    }),
  );
}

export function AdminToastContainer() {
  const [toasts, setToasts] = useState<ToastPayload[]>([]);

  useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<Omit<ToastPayload, "id">>;
      if (!custom.detail) return;
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const entry: ToastPayload = {
        id,
        title: custom.detail.title,
        description: custom.detail.description,
      };
      setToasts((prev) => [...prev.slice(-2), entry]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    };

    window.addEventListener(TOAST_EVENT, handler);
    return () => window.removeEventListener(TOAST_EVENT, handler);
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-5 bottom-5 z-50 flex w-full max-w-[360px] flex-col gap-2.5"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="pointer-events-auto flex items-center gap-3.5 rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3 shadow-xl"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e6f7ed] text-[14px] font-semibold text-[#16a34a]">
            ✓
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-[#1a1818]">{toast.title}</p>
            <p className="mt-0.5 text-[11.5px] leading-snug text-[#7b7b7b]">
              {toast.description}
            </p>
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
            className="shrink-0 text-[12px] text-[#9c968b] hover:text-[#1a1818]"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
