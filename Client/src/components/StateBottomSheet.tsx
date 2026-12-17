"use client";

import React from "react";
import Link from "next/link";

export interface StateSheetAction {
  label: string;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
}

interface StateBottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  descriptionLines?: string[];
  children?: React.ReactNode;
  primaryAction: StateSheetAction;
  secondaryAction?: StateSheetAction;
}

export function StateBottomSheet({
  open,
  onClose,
  title,
  descriptionLines = [],
  children,
  primaryAction,
  secondaryAction,
}: StateBottomSheetProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-none space-y-4 rounded-t-[24px] rounded-b-none bg-white px-5 pt-3 pb-7 text-center shadow-xl sm:max-w-[400px] sm:rounded-[20px] sm:p-6"
      >
        <div aria-hidden="true" className="mx-auto mb-1 h-1 w-10 rounded-full bg-[#d6d3cb] sm:hidden" />

        <div className="space-y-2">
          <h2 className="text-[20px] leading-[26px] font-medium text-[#1a1818]">{title}</h2>
          {descriptionLines.length > 0 ? (
            <div className="space-y-0.5 text-[12px] leading-[18px] text-[#7b7b7b]">
              {descriptionLines.map((line, idx) => (
                <p key={idx}>{line}</p>
              ))}
            </div>
          ) : null}
          {children}
        </div>

        <div className="space-y-2.5 pt-1">
          {primaryAction.href ? (
            <Link
              href={primaryAction.href}
              onClick={onClose}
              className="block w-full rounded-full bg-[#414c3c] py-2.5 text-[13px] font-medium text-white transition hover:bg-[#323b2e]"
            >
              {primaryAction.label}
            </Link>
          ) : (
            <button
              type="button"
              disabled={primaryAction.disabled}
              onClick={primaryAction.onClick}
              className="w-full cursor-pointer rounded-full bg-[#414c3c] py-2.5 text-[13px] font-medium text-white transition hover:bg-[#323b2e] disabled:opacity-50"
            >
              {primaryAction.label}
            </button>
          )}

          {secondaryAction ? (
            secondaryAction.href ? (
              <Link
                href={secondaryAction.href}
                onClick={onClose}
                className="block w-full rounded-full border border-[#414c3c]/70 bg-white py-2.5 text-[13px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
              >
                {secondaryAction.label}
              </Link>
            ) : (
              <button
                type="button"
                disabled={secondaryAction.disabled}
                onClick={secondaryAction.onClick ?? onClose}
                className="w-full cursor-pointer rounded-full border border-[#414c3c]/70 bg-white py-2.5 text-[13px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
              >
                {secondaryAction.label}
              </button>
            )
          ) : null}
        </div>
      </div>
    </div>
  );
}
