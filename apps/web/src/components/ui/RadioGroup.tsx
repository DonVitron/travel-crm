"use client";

import { HTMLAttributes, forwardRef, InputHTMLAttributes } from "react";

export interface RadioOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface RadioGroupProps extends HTMLAttributes<HTMLDivElement> {
  label: string;
  options: RadioOption[];
  error?: string;
  hint?: string;
  direction?: "horizontal" | "vertical";
  name: string;
  value: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
  required?: boolean;
}

export const RadioGroup = forwardRef<HTMLDivElement, RadioGroupProps>(
  (
    {
      label,
      options,
      error,
      hint,
      direction = "horizontal",
      className = "",
      id,
      disabled,
      required,
      name,
      value,
      onChange,
      ...props
    },
    ref
  ) => {
    const groupId = id || label.toLowerCase().replace(/\s+/g, "-");

    return (
      <div ref={ref} className={className} {...props}>
        <fieldset>
          <legend className="mb-2 block text-sm font-medium text-[var(--foreground)]">
            {label}
            {required && <span className="text-[var(--error)] ml-0.5" aria-hidden="true">*</span>}
          </legend>
          <div
            role="radiogroup"
            aria-labelledby={`${groupId}-legend`}
            aria-describedby={error ? `${groupId}-error` : hint ? `${groupId}-hint` : undefined}
            aria-required={required}
            className={`${direction === "horizontal" ? "flex flex-wrap gap-4" : "space-y-3"}`}
          >
            {options.map((option) => (
              <label
                key={option.value}
                className={`
                  flex items-center gap-2 cursor-pointer select-none
                  ${disabled || option.disabled ? "opacity-50 cursor-not-allowed" : ""}
                `}
              >
                <input
                  type="radio"
                  name={name}
                  value={option.value}
                  checked={value === option.value}
                  onChange={onChange}
                  disabled={disabled || option.disabled}
                  required={required}
                  className={`
                    h-4 w-4 shrink-0
                    border-[var(--border)] bg-[var(--surface)]
                    text-[var(--primary)]
                    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/20
                    checked:border-[var(--primary)] checked:bg-[var(--primary)]
                    disabled:opacity-50 disabled:cursor-not-allowed
                    transition-colors
                  `}
                  aria-label={option.label}
                />
                <div>
                  <span className="text-sm font-medium text-[var(--foreground)]">{option.label}</span>
                  {option.description && (
                    <p className="text-xs text-[var(--muted)]">{option.description}</p>
                  )}
                </div>
              </label>
            ))}
          </div>
        </fieldset>
        {error && (
          <p id={`${groupId}-error`} className="mt-1.5 text-xs text-[var(--error)]" role="alert">
            {error}
          </p>
        )}
        {hint && !error && (
          <p id={`${groupId}-hint`} className="mt-1.5 text-xs text-[var(--muted)]">
            {hint}
          </p>
        )}
      </div>
    );
  }
);

RadioGroup.displayName = "RadioGroup";