"use client";

import { forwardRef } from "react";

interface PrimaryToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}

export const PrimaryToggle = forwardRef<HTMLButtonElement, PrimaryToggleProps>(
  ({ checked, onChange, disabled = false, className = "", "aria-label": ariaLabel = "Toggle primary" }, ref) => {
    return (
      <button
        ref={ref}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-disabled={disabled}
        aria-label={ariaLabel}
        onClick={() => !disabled && onChange(!checked)}
        disabled={disabled}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:ring-offset-2 focus:ring-offset-[var(--surface)] ${
          checked
            ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
            : "bg-[var(--surface-hover)] text-[var(--secondary)] hover:bg-[var(--surface)]"
        } ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"} ${className}`}
      >
        <span className={`relative inline-flex h-4 w-4 items-center rounded-full border-2 transition-colors ${
          checked ? "border-[var(--accent)]" : "border-[var(--border)]"
        }`}>
          {checked && (
            <span className="m-0.5 block h-2 w-2 rounded-full bg-[var(--accent-foreground)]" />
          )}
        </span>
        <span>Primary</span>
      </button>
    );
  }
);

PrimaryToggle.displayName = "PrimaryToggle";

export default PrimaryToggle;