
"use client";

import { useEffect, useState } from "react";

const API_URL = "http://localhost:3001";

type Airline = {
  code: string;
  logoFilename: string;
  logoUrl: string;
  name: string;
  mapped: boolean;
};

type AirlinesSettingsProps = {
  accessToken: string;
};

export default function AirlinesSettings({
  accessToken,
}: AirlinesSettingsProps) {
  const [airlines, setAirlines] = useState<Airline[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingCode, setSavingCode] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  async function loadAirlines() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/airlines/`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Could not load airlines.");
      }

      setAirlines(result.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load airlines.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAirlines();
  }, [accessToken]);

  function updateAirlineName(code: string, name: string) {
    setAirlines((current) =>
      current.map((airline) =>
        airline.code === code ? { ...airline, name } : airline,
      ),
    );
  }

  async function saveAirline(airline: Airline) {
    setSavingCode(airline.code);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/airlines/mapping`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          code: airline.code,
          name: airline.name,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Could not save airline mapping.");
      }

      setAirlines((current) =>
        current.map((item) =>
          item.code === airline.code
            ? { ...item, mapped: true, ...result.data }
            : item,
        ),
      );

      setMessage(`${airline.code} mapping saved successfully.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save airline mapping.",
      );
    } finally {
      setSavingCode(null);
    }
  }

  return (
    <section className="mt-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h3 className="text-lg font-semibold text-slate-900">
          Airlines
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          Airline logos are discovered automatically from the backend
          airlines folder. Enter the display name used in the CRM.
        </p>

        {loading ? (
          <p className="mt-6 text-sm text-slate-500">
            Loading airline logos...
          </p>
        ) : error && airlines.length === 0 ? (
          <p className="mt-6 text-sm text-red-600">{error}</p>
        ) : airlines.length === 0 ? (
          <div className="mt-6 rounded-xl bg-slate-50 p-5 text-sm text-slate-600">
            No airline logo images found.

            <p className="mt-2">
              Add image files to:
            </p>

            <code className="mt-1 block text-xs">
              backend/public/airlines/
            </code>

            <p className="mt-2">
              Use the airline code as the filename, for example UA.png.
            </p>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {airlines.map((airline) => (
              <div
                key={airline.code}
                className="flex flex-col gap-4 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center"
              >
                <div className="flex h-16 w-24 shrink-0 items-center justify-center rounded-lg bg-slate-50 p-2">
                  <img
                    src={`${API_URL}${airline.logoUrl}`}
                    alt={`${airline.code} logo`}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>

                <div className="w-20 shrink-0">
                  <p className="text-xs text-slate-500">Airline code</p>
                  <p className="font-semibold text-slate-900">
                    {airline.code}
                  </p>
                </div>

                <div className="min-w-0 flex-1">
                  <label className="mb-1 block text-xs font-medium text-slate-500">
                    Display name
                  </label>

                  <input
                    type="text"
                    value={airline.name}
                    onChange={(event) =>
                      updateAirlineName(airline.code, event.target.value)
                    }
                    maxLength={160}
                    placeholder="Enter airline name"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-500"
                  />
                </div>

                <div className="flex shrink-0 flex-col items-start gap-2">
                  {airline.mapped && (
                    <span className="text-xs text-green-700">
                      Mapped
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => void saveAirline(airline)}
                    disabled={
                      savingCode !== null ||
                      !airline.name.trim()
                    }
                    className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {savingCode === airline.code ? "Saving..." : "Save"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {error && airlines.length > 0 && (
          <p className="mt-4 text-sm text-red-600">{error}</p>
        )}

        {message && (
          <p className="mt-4 text-sm text-green-700">{message}</p>
        )}

        {!loading && airlines.length > 0 && (
          <button
            type="button"
            onClick={() => void loadAirlines()}
            className="mt-5 text-sm font-medium text-slate-600 underline"
          >
            Refresh airline list
          </button>
        )}
      </div>
    </section>
  );
}
