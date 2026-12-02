"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  FlightLocationPicker,
  buildLocationOptions,
  type FlightLocation,
  type AirportRecord,
  type AirportDataset,
} from "./components/FlightLocationPicker";

const API_URL = "http://localhost:3001";

type CreateLeadFormProps = {
  accessToken: string;
  onCreated: (leadId: number) => void;
};

type FlightSegment = {
  origin: FlightLocation | null;
  destination: FlightLocation | null;
  departureDate: string;
};

const CABIN_CLASSES = [
  { value: "economy", label: "Economy" },
  { value: "premium_economy", label: "Premium Economy" },
  { value: "business", label: "Business" },
  { value: "first_class", label: "First Class" },
];

const EMPTY_SEGMENT: FlightSegment = {
  origin: null,
  destination: null,
  departureDate: "",
};

export default function CreateLeadForm({
  accessToken,
  onCreated,
}: CreateLeadFormProps) {
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");

const [adults, setAdults] = useState(1);
const [children, setChildren] = useState(0);
const [infants, setInfants] = useState(0);
const [cabinClass, setCabinClass] = useState("business");
  const [segments, setSegments] = useState<FlightSegment[]>([
    { ...EMPTY_SEGMENT },
  ]);

  const [airportRecords, setAirportRecords] = useState<AirportRecord[]>([]);
  const [airportsLoading, setAirportsLoading] = useState(false);
  const [airportError, setAirportError] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadAirports() {
      setAirportsLoading(true);
      setAirportError("");

      try {
        const response = await fetch("/data/airports.json");

        if (!response.ok) {
          throw new Error("Couldn't load the airport and city dataset.");
        }

        const data = (await response.json()) as AirportDataset;

        if (!Array.isArray(data.airports)) {
          throw new Error("The airport dataset has an invalid format.");
        }

        if (!cancelled) {
          setAirportRecords(data.airports);
        }
      } catch (error) {
        if (!cancelled) {
          setAirportError(
            error instanceof Error
              ? error.message
              : "Couldn't load airport data.",
          );
        }
      } finally {
        if (!cancelled) {
          setAirportsLoading(false);
        }
      }
    }

    loadAirports();

    return () => {
      cancelled = true;
    };
  }, []);

  const locationOptions = useMemo(
    () => buildLocationOptions(airportRecords),
    [airportRecords],
  );

  function updateSegment(
    index: number,
    changes: Partial<FlightSegment>,
  ) {
    setSegments((current) =>
      current.map((segment, segmentIndex) =>
        segmentIndex === index
          ? { ...segment, ...changes }
          : segment,
      ),
    );
  }

  function addSegment() {
    setSegments((current) => [...current, { ...EMPTY_SEGMENT }]);
  }

  function removeSegment(index: number) {
    setSegments((current) =>
      current.filter((_, segmentIndex) => segmentIndex !== index),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const hasAnyFlightInput = segments.some(
      (segment) =>
        segment.origin !== null ||
        segment.destination !== null ||
        segment.departureDate !== "",
    );

    if (hasAnyFlightInput) {
      if (adults < 1 || children < 0 || infants < 0) {
        setIsError(true);
        setMessage("Please enter valid passenger counts.");
        return;
      }

      for (let index = 0; index < segments.length; index++) {
        const segment = segments[index];

        if (!segment.origin || !segment.destination) {
          setIsError(true);
          setMessage(
            `Please select both departure and destination for segment ${index + 1}.`,
          );
          return;
        }

        if (
          segment.origin.type === segment.destination.type &&
          segment.origin.code === segment.destination.code
        ) {
          setIsError(true);
          setMessage(
            `Segment ${index + 1} cannot have the same departure and destination.`,
          );
          return;
        }

        if (!segment.departureDate) {
          setIsError(true);
          setMessage(
            `Please select a departure date for segment ${index + 1}.`,
          );
          return;
        }
      }
    }

    setSubmitting(true);
    setMessage("");
    setIsError(false);

    try {
      const flightDetails = hasAnyFlightInput
        ? {
            adults,
            children,
            infants,
            cabinClass,
            segments: segments.map((segment) => ({
              originType: segment.origin!.type,
              originCode: segment.origin!.code,
              originName: segment.origin!.name,
              destinationType: segment.destination!.type,
              destinationCode: segment.destination!.code,
              destinationName: segment.destination!.name,
              departureDate: segment.departureDate,
            })),
          }
        : undefined;

      const response = await fetch(`${API_URL}/leads`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          notes: notes.trim(),
          ...(flightDetails ? { flightDetails } : {}),
        }),
      });

      if (!response.ok) {
        const result = await response.json().catch(() => null);

        throw new Error(
          typeof result?.message === "string"
            ? result.message
            : "Couldn't create the lead. Please try again.",
        );
      }

      const result = await response.json();
      const leadId = Number(result?.data?.id);

      if (!Number.isSafeInteger(leadId) || leadId <= 0) {
        throw new Error(
          "Lead was created, but its ID could not be retrieved.",
        );
      }

      onCreated(leadId);
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6">
      <h3 className="text-lg font-semibold text-[var(--foreground)]">Create a lead</h3>
      <p className="mt-1 text-sm text-[var(--secondary)]">
        Add a new customer inquiry to your CRM.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-5">
        <div>
          <label
            htmlFor="customerName"
            className="mb-1 block text-sm font-medium text-[var(--foreground)]"
          >
            Customer name *
          </label>
          <input
            id="customerName"
            name="customerName"
            required
            maxLength={160}
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
          />
        </div>

        <div>
          <label
            htmlFor="customerEmail"
            className="mb-1 block text-sm font-medium text-[var(--foreground)]"
          >
            Email
          </label>
          <input
            id="customerEmail"
            name="customerEmail"
            type="email"
            maxLength={254}
            value={customerEmail}
            onChange={(event) => setCustomerEmail(event.target.value)}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
          />
        </div>

        <div>
          <label
            htmlFor="customerPhone"
            className="mb-1 block text-sm font-medium text-[var(--foreground)]"
          >
            Phone
          </label>
          <input
            id="customerPhone"
            name="customerPhone"
            type="tel"
            maxLength={40}
            value={customerPhone}
            onChange={(event) => setCustomerPhone(event.target.value)}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
          />
        </div>

        {/* Flight details - optional */}
        <div className="space-y-5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-semibold text-sm text-[var(--foreground)]">Flight itinerary</h4>
              <span className="text-xs text-[var(--secondary)]">
                Optional
              </span>
            </div>

            {airportsLoading && (
              <p className="mt-3 text-sm text-[var(--secondary)]">
                Loading city and airport data...
              </p>
            )}

            {airportError && (
              <p role="alert" className="mt-3 text-sm text-red-600">
                {airportError}
              </p>
            )}

            {!airportsLoading && !airportError && (
              <p className="mt-2 text-xs text-[var(--secondary)]">
                Search by city name, airport name, or IATA code. Choose
                either a city or a specific airport.
              </p>
            )}

            <div className="mt-4 space-y-4">
              {segments.map((segment, index) => (
                <div
                  key={index}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <h5 className="text-sm font-semibold text-[var(--foreground)]">
                      Segment {index + 1}
                    </h5>

                    {segments.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeSegment(index)}
                        className="text-xs font-medium text-red-500 hover:text-red-600"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <FlightLocationPicker
                      label="Departure"
                      value={segment.origin}
                      options={locationOptions}
                      onChange={(location) =>
                        updateSegment(index, { origin: location })
                      }
                    />

                    <FlightLocationPicker
                      label="Destination"
                      value={segment.destination}
                      options={locationOptions}
                      onChange={(location) =>
                        updateSegment(index, { destination: location })
                      }
                    />
                  </div>

                  <div className="mt-4">
                    <label
                      htmlFor={`departureDate-${index}`}
                      className="mb-1 block text-sm font-medium text-[var(--foreground)]"
                    >
                      Departure date
                    </label>
                    <input
                      id={`departureDate-${index}`}
                      type="date"
                      value={segment.departureDate}
                      onChange={(event) =>
                        updateSegment(index, {
                          departureDate: event.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                    />
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={addSegment}
              className="mt-4 rounded-xl border border-[var(--accent)]/30 bg-[var(--surface-hover)] px-4 py-2 text-sm font-medium text-[var(--accent)] hover:bg-[var(--accent)]/10"
            >
              + Add flight segment
            </button>
          </div>

          <div className="border-t border-[var(--border)] pt-4">
            <h4 className="font-semibold text-sm text-[var(--foreground)]">Passengers</h4>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="adults" className="mb-1 block text-sm font-medium text-[var(--foreground)]">
                  Adults
                </label>
                <input
                  id="adults"
                  type="number"
                  min={1}
                  max={999}
                  value={adults}
                  onChange={(event) => setAdults(Number(event.target.value))}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                />
              </div>

              <div>
                <label htmlFor="children" className="mb-1 block text-sm font-medium text-[var(--foreground)]">
                  Children
                </label>
                <input
                  id="children"
                  type="number"
                  min={0}
                  max={999}
                  value={children}
                  onChange={(event) => setChildren(Number(event.target.value))}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                />
              </div>

              <div>
                <label htmlFor="infants" className="mb-1 block text-sm font-medium text-[var(--foreground)]">
                  Infants
                </label>
                <input
                  id="infants"
                  type="number"
                  min={0}
                  max={999}
                  value={infants}
                  onChange={(event) => setInfants(Number(event.target.value))}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-[var(--border)] pt-4">
            <label
              htmlFor="cabinClass"
              className="mb-1 block text-sm font-medium text-[var(--foreground)]"
            >
              Cabin class
            </label>
            <select
              id="cabinClass"
              value={cabinClass}
              onChange={(event) => setCabinClass(event.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
            >
              {CABIN_CLASSES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="leadNotes"
            className="mb-1 block text-sm font-medium text-[var(--foreground)]"
          >
            Notes
          </label>
          <textarea
            id="leadNotes"
            name="notes"
            rows={3}
            maxLength={5000}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
          />
        </div>

        {message && (
          <p
            role={isError ? "alert" : "status"}
            className={`text-sm ${
              isError ? "text-[var(--error)]" : "text-[var(--success)]"
            }`}
          >
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent)]/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Creating lead..." : "Create lead"}
        </button>
      </form>
    </section>
  );
}