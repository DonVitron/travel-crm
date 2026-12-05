"use client";

import { InputHTMLAttributes, forwardRef } from "react";

export interface CheckboxProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  description?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ label, description, className = "", id, disabled, required, ...props }, ref) => {
    const checkboxId = id || label.toLowerCase().replace(/\s+/g, "-");

    return (
      <div className="flex items-start gap-3">
        <input
          ref={ref}
          type="checkbox"
          id={checkboxId}
          disabled={disabled}
          required={required}
          className={`
            mt-0.5 h-4 w-4 shrink-0 rounded border-2
            border-[var(--border)] bg-[var(--surface)]
            text-[var(--primary)]
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/20
            checked:border-[var(--primary)] checked:bg-[var(--primary)]
            disabled:opacity-50 disabled:cursor-not-allowed
            transition-colors
          `}
          {...props}
        />
        <div className="flex-1 min-w-0">
          <label
            htmlFor={checkboxId}
            className={`
              block cursor-pointer select-none
              ${disabled ? "opacity-50 cursor-not-allowed" : ""}
            `}
          >
            <span className="text-sm font-medium text-[var(--foreground)]">{label}</span>
            {description && (
              <p className="mt-0.5 text-xs text-[var(--muted)]">{description}</p>
            )}
          </label>
        </div>
      </div>
    );
  }
);

Checkbox.displayName = "Checkbox";