"use client";

import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import { Search, X, MapPin, Plane } from "lucide-react";
import { locationOptions, searchLocations, popularRoutes, type LocationOption, type FlightLocation } from "@/lib/airport-data";

export interface FlightLocationPickerProps {
  label: string;
  value: FlightLocation | null;
  onChange: (location: FlightLocation | null) => void;
  placeholder?: string;
  required?: boolean;
  error?: string;
  disabled?: boolean;
}

export function FlightLocationPicker({
  label,
  value,
  onChange,
  placeholder = "Search city or airport...",
  required = false,
  error,
  disabled = false,
}: FlightLocationPickerProps) {
  const [search, setSearch] = useState(value?.name ?? "");
  const [isOpen, setIsOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Sync search with value
  useEffect(() => {
    setSearch(value?.name ?? "");
  }, [value?.type, value?.code, value?.name]);

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (inputRef.current && !inputRef.current.contains(event.target as Node)) {
        if (listRef.current && !listRef.current.contains(event.target as Node)) {
          setIsOpen(false);
        }
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const filteredOptions = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return [];
    return searchLocations(query, 10);
  }, [search]);

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      const filtered = filteredOptions;
      if (!filtered.length) return;

      switch (event.key) {
        case "ArrowDown":
          event.preventDefault();
          setFocusedIndex((prev) => (prev + 1) % filtered.length);
          break;
        case "ArrowUp":
          event.preventDefault();
          setFocusedIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
          break;
        case "Enter":
          event.preventDefault();
          if (focusedIndex >= 0 && filtered[focusedIndex]) {
            selectOption(filtered[focusedIndex]);
          }
          break;
        case "Escape":
          setIsOpen(false);
          inputRef.current?.blur();
          break;
        case "Tab":
          setIsOpen(false);
          break;
      }
    },
    [filteredOptions, focusedIndex]
  );

  const selectOption = (option: LocationOption) => {
    onChange({
      type: option.type,
      code: option.code,
      name: option.name,
    });
    setSearch(option.name);
    setIsOpen(false);
    setFocusedIndex(-1);
    inputRef.current?.blur();
  };

  const clearSelection = () => {
    onChange(null);
    setSearch("");
    setIsOpen(false);
  };

  return (
    <div className="relative">
      <label className="mb-1.5 block text-sm font-medium text-[var(--foreground)]">
        {label} {required && <span className="text-[var(--error)]" aria-hidden="true">*</span>}
      </label>

      <div className="relative">
        <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-[var(--muted)]">
          <Search className="h-4 w-4" aria-hidden="true" />
        </div>

        <input
          ref={inputRef}
          type="text"
          value={search}
          placeholder={placeholder}
          autoComplete="off"
          onFocus={() => !disabled && setIsOpen(true)}
          onChange={(event) => {
            setSearch(event.target.value);
            onChange(null);
            setFocusedIndex(-1);
            setIsOpen(true);
          }}
          onBlur={() => setTimeout(() => setIsOpen(false), 150)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          className={`
            input-premium w-full px-10 py-3 text-sm
            ${disabled ? "opacity-50 cursor-not-allowed" : ""}
            ${error ? "border-[var(--error)] focus:border-[var(--error)] focus:ring-[var(--error)]/20" : ""}
          `}
          aria-label={label}
          aria-expanded={isOpen}
          aria-controls="location-options"
          aria-autocomplete="list"
          aria-activedescendant={focusedIndex >= 0 ? `option-${focusedIndex}` : undefined}
        />

        {value && !disabled && (
          <button
            type="button"
            onClick={clearSelection}
            className="absolute inset-y-0 right-3 flex items-center text-[var(--muted)] hover:text-[var(--foreground)] transition-colors"
            aria-label="Clear selection"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        {isOpen && search.trim() && (
          <div
            ref={listRef}
            id="location-options"
            role="listbox"
            className="absolute z-[var(--z-dropdown)] mt-1.5 w-full max-h-64 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl"
          >
            {filteredOptions.length > 0 ? (
              filteredOptions.map((option, index) => (
                <button
                  key={`${option.type}-${option.code}`}
                  id={`option-${index}`}
                  type="button"
                  role="option"
                  aria-selected={index === focusedIndex}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectOption(option)}
                  onMouseEnter={() => setFocusedIndex(index)}
                  className={`
                    flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors
                    ${index === focusedIndex ? "bg-[var(--surface-hover)]" : "hover:bg-[var(--surface-hover)]"}
                  `}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-lg text-xs font-medium ${
                      option.type === "airport"
                        ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                        : "bg-[var(--secondary)]/10 text-[var(--secondary)]"
                    }`}
                    aria-hidden="true"
                  >
                    {option.type === "airport" ? <Plane className="h-3 w-3" /> : <MapPin className="h-3 w-3" />}
                  </span>
                  <div className="flex-1 min-w-0">
                    <span className="block text-sm font-medium text-[var(--foreground)] truncate">
                      {option.name}
                    </span>
                    <span className="block text-xs text-[var(--muted)]">
                      {option.code} · {option.type === "city" ? "City" : "Airport"}
                    </span>
                  </div>
                </button>
              ))
            ) : (
              <p className="px-3 py-3 text-sm text-[var(--muted)] text-center">
                No matching cities or airports found.
              </p>
            )}
          </div>
        )}
      </div>

      {value && (
        <p className="mt-1.5 text-xs text-[var(--secondary)]" role="status" aria-live="polite">
          Selected: <strong>{value.code}</strong> · {value.type === "city" ? "City" : "Airport"}
        </p>
      )}

      {error && (
        <p className="mt-1.5 text-xs text-[var(--error)]" role="alert" aria-live="polite">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Quick select buttons for popular routes
 */
export function PopularRoutesPicker({
  onSelect,
}: {
  onSelect: (from: FlightLocation, to: FlightLocation) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-[var(--muted)] uppercase tracking-wide">
        Popular routes
      </p>
      <div className="flex flex-wrap gap-2">
        {popularRoutes.map((route) => (
          <button
            key={`${route.from}-${route.to}`}
            type="button"
            onClick={() => {
              const from = locationOptions.find((o) => o.code === route.from && o.type === "city");
              const to = locationOptions.find((o) => o.code === route.to && o.type === "city");
              if (from && to) {
                onSelect(
                  { type: from.type, code: from.code, name: from.name },
                  { type: to.type, code: to.code, name: to.name }
                );
              }
            }}
            className="px-3 py-1.5 text-xs font-medium text-[var(--primary)] bg-[var(--primary)]/10 rounded-lg hover:bg-[var(--primary)]/20 transition-colors whitespace-nowrap"
          >
            {route.label}
          </button>
        ))}
      </div>
    </div>
  );
}