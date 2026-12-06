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
      <label className="mb-1.5 block text-sm font-medium text-[var(--color-foreground)]">
        {label} {required && <span className="text-[#D4AF37]" aria-hidden="true">*</span>}
      </label>

      <div className="relative">
        <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-[var(--color-muted)]">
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
            w-full px-10 py-3 text-sm rounded-xl transition-all
            bg-[var(--color-dark-surface)] text-[var(--color-dark-foreground)] placeholder-[var(--color-muted-light)]
            border border-[var(--color-border)]
            focus:outline-none focus:ring-2 focus:border-[#D4AF37] focus:ring-[#D4AF37]/20
            ${disabled ? "opacity-50 cursor-not-allowed" : ""}
            ${error ? "border-[var(--color-error)] focus:border-[var(--color-error)] focus:ring-[var(--color-error)]/20" : ""}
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
            className="absolute inset-y-0 right-3 flex items-center text-[var(--color-muted)] hover:text-[#D4AF37] transition-colors"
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
            className="absolute z-[var(--z-dropdown)] mt-2 w-full max-h-64 overflow-y-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-dark-surface)] shadow-2xl"
            style={{
              boxShadow: "0 10px 40px -10px rgba(0, 0, 0, 0.5), 0 0 20px -5px rgba(212, 175, 55, 0.15)",
            }}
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
                    flex w-full items-center gap-3 px-4 py-3 text-left transition-all border-l-2
                    ${
                      index === focusedIndex
                        ? "bg-[#D4AF37]/10 border-l-[#D4AF37]"
                        : "border-l-transparent hover:bg-[var(--color-dark-surface-hover)]"
                    }
                  `}
                >
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                      option.type === "airport"
                        ? "bg-[#D4AF37]/10 text-[#D4AF37]"
                        : "bg-[var(--color-primary-600)]/10 text-[var(--color-primary-400)]"
                    }`}
                    aria-hidden="true"
                  >
                    {option.type === "airport" ? <Plane className="h-4 w-4" /> : <MapPin className="h-4 w-4" />}
                  </span>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--color-dark-foreground)]">
                        {option.code}
                      </span>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full ${
                          option.type === "airport"
                            ? "bg-[#D4AF37]/10 text-[#D4AF37]"
                            : "bg-[var(--color-primary-600)]/10 text-[var(--color-primary-400)]"
                        }`}
                      >
                        {option.type === "airport" ? "Airport" : "City"}
                      </span>
                    </div>
                    <span className="block text-xs text-[var(--color-muted)] truncate mt-0.5">
                      {option.name}
                    </span>
                  </div>
                </button>
              ))
            ) : (
              <div className="px-4 py-8 text-center">
                <Search className="h-8 w-8 text-[var(--color-muted)] mx-auto mb-2" />
                <p className="text-sm text-[var(--color-muted)]">No matching cities or airports found.</p>
                <p className="text-xs text-[var(--color-muted-light)] mt-1">Try a different search term</p>
              </div>
            )}
          </div>
        )}
      </div>

      {value && (
        <p className="mt-1.5 text-xs text-[#D4AF37]" role="status" aria-live="polite">
          Selected: <strong>{value.code}</strong> · {value.type === "city" ? "City" : "Airport"}
        </p>
      )}

      {error && (
        <p className="mt-1.5 text-xs text-[var(--color-error)]" role="alert" aria-live="polite">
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
    <div className="space-y-3">
      <p className="text-sm font-medium text-[var(--color-foreground)]">Popular Routes</p>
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
            className="px-4 py-2 text-sm font-medium text-[var(--color-muted)] bg-[var(--color-dark-surface)] border border-[var(--color-border)] rounded-lg hover:border-[#D4AF37] hover:text-[#D4AF37] hover:bg-[#D4AF37]/5 transition-all flex items-center gap-2"
          >
            <Plane className="h-3.5 w-3.5" />
            {route.label}
          </button>
        ))}
      </div>
    </div>
  );
}