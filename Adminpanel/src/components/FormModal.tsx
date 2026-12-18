"use client";

import React, { useEffect } from "react";

interface FormModalProps {
  open: boolean;
  title: string;
  cancelLabel?: string;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (e: React.FormEvent) => void;
  children: React.ReactNode;
}

export function FormModal({
  open,
  title,
  cancelLabel = "Cancel",
  submitLabel,
  onCancel,
  onSubmit,
  children,
}: FormModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="form-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <form
        onSubmit={onSubmit}
        className="w-full max-w-[460px] rounded-[20px] bg-white p-6 shadow-2xl"
      >
        <h2 id="form-modal-title" className="text-[16px] font-semibold text-[#1a1818]">
          {title}
        </h2>

        <div className="mt-4 space-y-3">{children}</div>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-[#414c3c]/60 bg-white px-5 py-2 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            className="rounded-full bg-[#414c3c] px-5 py-2 text-[12px] font-medium text-white transition hover:bg-[#343d30]"
          >
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
