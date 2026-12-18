"use client";

import React from "react";

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  cancelLabel?: string;
  confirmLabel: string;
  variant?: "primary" | "danger";
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  reasonValue?: string;
  onReasonChange?: (value: string) => void;
  errorMessage?: string | null;
  warningItems?: string[];
  hideConfirm?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  cancelLabel = "Cancel",
  confirmLabel,
  variant = "primary",
  requireReason = false,
  reasonLabel = "Reason (required)",
  reasonPlaceholder = "Add a reason",
  reasonValue = "",
  onReasonChange,
  errorMessage,
  warningItems,
  hideConfirm = false,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
    >
      <div className="w-full max-w-[440px] rounded-[20px] bg-white p-6 shadow-2xl">
        <h3
          id="confirm-modal-title"
          className="text-[17px] leading-[22px] font-semibold text-[#1a1818]"
        >
          {title}
        </h3>
        <p className="mt-2 text-[12.5px] leading-[18px] text-[#5a6554]">{description}</p>

        {warningItems && warningItems.length > 0 ? (
          <ul className="mt-3 space-y-1 rounded-xl bg-[#fdf5df] px-3.5 py-2.5 text-[11.5px] leading-[16px] text-[#b45309]">
            {warningItems.map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        ) : null}

        {requireReason ? (
          <div className="mt-3.5">
            <label
              htmlFor="confirm-modal-reason"
              className="block text-[11px] font-medium text-[#7b7b7b]"
            >
              {reasonLabel}
            </label>
            <input
              id="confirm-modal-reason"
              type="text"
              autoFocus
              value={reasonValue}
              onChange={(e) => onReasonChange?.(e.target.value)}
              placeholder={reasonPlaceholder}
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] bg-white px-3 py-2 text-[12.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />
            {errorMessage ? (
              <p role="alert" className="mt-1.5 text-[11.5px] font-medium text-[#c82323]">
                {errorMessage}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-[#414c3c]/60 bg-white px-5 py-2 text-[12.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
          >
            {cancelLabel}
          </button>
          {!hideConfirm ? (
            <button
              type="button"
              onClick={onConfirm}
              className={`rounded-full px-5 py-2 text-[12.5px] font-medium text-white transition ${
                variant === "danger"
                  ? "bg-[#c82323] hover:bg-[#a91d1d]"
                  : "bg-[#414c3c] hover:bg-[#343d30]"
              }`}
            >
              {confirmLabel}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
