"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";

export interface LuxurySelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface LuxurySelectProps {
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (event: { target: { value: string } }) => void;
  disabled?: boolean;
  required?: boolean;
  id?: string;
  name?: string;
  "aria-label"?: string;
  className?: string;
  children?: React.ReactNode;
}

function extractOptions(children: React.ReactNode): LuxurySelectOption[] {
  const result: LuxurySelectOption[] = [];

  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;

    if (child.type === "option") {
      const props = child.props as {
        value?: string | number;
        disabled?: boolean;
        children?: React.ReactNode;
      };
      const labelText = extractText(props.children).trim();
      const val = props.value !== undefined ? String(props.value) : labelText;
      result.push({
        value: val,
        label: labelText || val,
        disabled: Boolean(props.disabled),
      });
      return;
    }

    if (child.type === React.Fragment || child.type === "optgroup") {
      const props = child.props as { children?: React.ReactNode };
      result.push(...extractOptions(props.children));
    }
  });

  return result;
}

function extractText(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (React.isValidElement(node)) {
    const props = node.props as { children?: React.ReactNode };
    return extractText(props.children);
  }
  return "";
}

export function LuxurySelect({
  value,
  defaultValue,
  onChange,
  disabled = false,
  required = false,
  id,
  name,
  "aria-label": ariaLabel,
  className = "",
  children,
}: LuxurySelectProps) {
  const generatedId = useId();
  const listboxId = `${id ?? generatedId}-listbox`;
  const containerRef = useRef<HTMLDivElement>(null);

  const options = useMemo(() => extractOptions(children), [children]);
  const [internalValue, setInternalValue] = useState<string>(() =>
    defaultValue !== undefined ? String(defaultValue) : (options[0]?.value ?? ""),
  );

  const isControlled = value !== undefined;
  const currentValue = isControlled ? String(value) : internalValue;
  const selectedOption =
    options.find((o) => o.value === currentValue) ?? options[0] ?? null;

  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [alignRight, setAlignRight] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);

  const computeMenuPlacement = () => {
    const el = containerRef.current;
    if (!el || typeof window === "undefined") return;
    const rect = el.getBoundingClientRect();
    setAlignRight(rect.left + 340 > window.innerWidth - 16);
    setOpenUpward(rect.bottom + 270 > window.innerHeight - 16 && rect.top > 270);
  };

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const handleSelect = (opt: LuxurySelectOption) => {
    if (opt.disabled) return;
    if (!isControlled) setInternalValue(opt.value);
    onChange?.({ target: { value: opt.value } });
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        computeMenuPlacement();
        const idx = Math.max(
          0,
          options.findIndex((o) => o.value === currentValue),
        );
        setHighlightedIndex(idx);
        setOpen(true);
      } else {
        setHighlightedIndex((prev) => Math.min(options.length - 1, prev + 1));
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (open) {
        setHighlightedIndex((prev) => Math.max(0, prev - 1));
      }
    } else if (e.key === "Enter" || e.key === " ") {
      if (open) {
        e.preventDefault();
        const opt = options[highlightedIndex];
        if (opt) handleSelect(opt);
      }
    }
  };

  const isPill = className.includes("rounded-full");
  const isFullWidth = className.includes("w-full");
  const cleanTriggerClasses = className
    .replace(/\bappearance-none\b/g, "")
    .replace(/\bpr-\d+(\.\d+)?\b/g, "")
    .trim();

  return (
    <div
      ref={containerRef}
      className={`relative ${isFullWidth ? "w-full" : "inline-block"}`}
    >
      {required ? (
        <input
          type="text"
          tabIndex={-1}
          aria-hidden="true"
          required
          name={name}
          value={currentValue}
          onChange={() => {}}
          className="pointer-events-none absolute inset-0 h-0 w-0 opacity-0"
        />
      ) : null}

      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => {
          if (disabled) return;
          if (!open) {
            computeMenuPlacement();
            const idx = Math.max(
              0,
              options.findIndex((o) => o.value === currentValue),
            );
            setHighlightedIndex(idx);
          }
          setOpen((prev) => !prev);
        }}
        onKeyDown={handleKeyDown}
        className={`group flex items-center justify-between gap-2 text-left transition-all duration-150 focus:border-[#414c3c] focus:outline-none focus:ring-2 focus:ring-[#414c3c]/15 disabled:cursor-not-allowed disabled:opacity-60 ${
          isPill ? "rounded-full" : "rounded-xl"
        } ${
          open
            ? "border-[#414c3c] bg-white shadow-[0_6px_18px_-6px_rgba(65,76,60,0.22)] ring-2 ring-[#414c3c]/15"
            : "hover:border-[#9c968b] hover:bg-[#fcfaf6]"
        } ${cleanTriggerClasses} pr-3`}
      >
        <span className="truncate">{selectedOption?.label ?? "Select"}</span>
        <svg
          className={`h-3.5 w-3.5 shrink-0 text-[#5a6554] transition-transform duration-200 ${
            open ? "rotate-180 text-[#414c3c]" : ""
          }`}
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>

      {open ? (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute z-50 max-h-64 min-w-full w-max max-w-[min(360px,calc(100vw-24px))] overflow-y-auto rounded-2xl border border-[#dfd6c3] bg-white/95 p-1.5 shadow-[0_22px_48px_-12px_rgba(26,24,24,0.22)] ring-1 ring-[#ebe0c9]/70 backdrop-blur-md ${
            alignRight ? "right-0" : "left-0"
          } ${openUpward ? "bottom-full mb-1.5" : "mt-1.5"}`}
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === currentValue;
            const isHighlighted = idx === highlightedIndex;
            return (
              <li
                key={`${opt.value}-${idx}`}
                role="option"
                aria-selected={isSelected}
                aria-disabled={opt.disabled}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onClick={() => handleSelect(opt)}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3.5 py-2 text-[12.5px] leading-snug transition-colors ${
                  opt.disabled
                    ? "cursor-not-allowed text-[#b0aa9f] opacity-60"
                    : isSelected
                      ? "bg-[#414c3c] font-medium text-white shadow-xs"
                      : isHighlighted
                        ? "bg-[#f8f4ec] text-[#1a1818]"
                        : "text-[#1a1818] hover:bg-[#f8f4ec]"
                }`}
              >
                <span>{opt.label}</span>
                {isSelected ? (
                  <svg
                    className="h-3.5 w-3.5 shrink-0 text-[#e2e573]"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3.5 8.5l3 3 6-6.5" />
                  </svg>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
