"use client";

import { useEffect, useMemo, useState } from "react";

export type FlightLocation = {
  type: "city" | "airport";
  code: string;
  name: string;
};

export type AirportRecord = {
  iata?: string;
  name?: string;
  municipality?: string;
  served_city?: string;
  country?: string;
  city_code?: string;
};

export type LocationOption = FlightLocation & {
  label: string;
  searchText: string;
};

export type AirportDataset = {
  airports: AirportRecord[];
};

export function buildLocationOptions(
  airportRecords: AirportRecord[],
): LocationOption[] {
  const options: LocationOption[] = [];
  const cityMap = new Map<string, LocationOption>();

  for (const airport of airportRecords) {
    const iata = airport.iata?.trim().toUpperCase();

    if (iata && /^[A-Z]{3}$/.test(iata) && airport.name) {
      const city = airport.served_city || airport.municipality || "";
      const name = airport.name.trim();

      options.push({
        type: "airport",
        code: iata,
        name,
        label: `${name} (${iata})`,
        searchText: [
          name,
          iata,
          city,
          airport.municipality,
          airport.country,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase(),
      });
    }

    const cityCode = airport.city_code?.trim().toUpperCase();
    const cityName = (
      airport.served_city || airport.municipality || ""
    ).trim();

    if (
      cityCode &&
      /^[A-Z]{3}$/.test(cityCode) &&
      cityName &&
      !cityMap.has(cityCode)
    ) {
      cityMap.set(cityCode, {
        type: "city",
        code: cityCode,
        name: cityName,
        label: `${cityName} (${cityCode})`,
        searchText: [
          cityName,
          cityCode,
          airport.country,
          airport.municipality,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase(),
      });
    }
  }

  return [...cityMap.values(), ...options];
}

export function FlightLocationPicker({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: FlightLocation | null;
  options: LocationOption[];
  onChange: (location: FlightLocation | null) => void;
}) {
  const [search, setSearch] = useState(value?.name ?? "");
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    setSearch(value?.name ?? "");
  }, [value?.type, value?.code, value?.name]);

  const filteredOptions = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return [];

    return options
      .filter((option) => option.searchText.includes(query))
      .slice(0, 10);
  }, [options, search]);

  return (
    <div className="relative">
      <label className="mb-1 block text-sm font-medium text-[var(--foreground)]">{label}</label>

      <input
        type="text"
        value={search}
        autoComplete="off"
        placeholder="Search city or airport..."
        onFocus={() => setIsOpen(true)}
        onChange={(event) => {
          setSearch(event.target.value);
          onChange(null);
          setIsOpen(true);
        }}
        onBlur={() => {
          setTimeout(() => setIsOpen(false), 150);
        }}
        className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
      />

      {value && (
        <p className="mt-1 text-xs text-[var(--success)]">
          Selected: {value.code} · {value.type === "city" ? "City" : "Airport"}
        </p>
      )}

      {isOpen && search.trim() && (
        <div className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--background)] shadow-lg">
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option) => (
              <button
                key={`${option.type}-${option.code}`}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange({
                    type: option.type,
                    code: option.code,
                    name: option.name,
                  });
                  setSearch(option.name);
                  setIsOpen(false);
                }}
                className="block w-full border-b border-[var(--border)] px-3 py-2 text-left hover:bg-[var(--surface-hover)]"
              >
                <span className="block text-sm font-medium text-[var(--foreground)]">
                  {option.name}
                </span>
                <span className="block text-xs text-[var(--secondary)]">
                  {option.code} · {option.type === "city" ? "City" : "Airport"}
                </span>
              </button>
            ))
          ) : (
            <p className="px-3 py-3 text-sm text-[var(--secondary)]">
              No matching cities or airports found.
            </p>
          )}
        </div>
      )}
    </div>
  );
}