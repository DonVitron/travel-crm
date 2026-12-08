"use client";

import type { FlightOptionItinerary } from "./LeadsSection";

interface ItineraryTableProps {
  itinerary: FlightOptionItinerary;
}

function formatDate(date: Date): string {
  const day = date.getUTCDate().toString().padStart(2, "0");
  const month = date.toLocaleString("en-US", { month: "short", timeZone: "UTC" }).toUpperCase();
  return `${day}${month}`;
}

function formatTime(date: Date): string {
  const hours = date.getUTCHours();
  const minutes = date.getUTCMinutes().toString().padStart(2, "0");
  const ampm = hours >= 12 ? "P" : "A";
  const hour12 = hours % 12 || 12;
  return `${hour12}${minutes}${ampm}`;
}

function formatCabin(cabin: string | null): string {
  if (!cabin) return "—";
  return cabin.replace(/_/g, " ").toUpperCase();
}

export function ItineraryTable({ itinerary }: ItineraryTableProps) {
  let legNumber = 1;

  const lines: string[] = [];

  for (const slice of itinerary.slices) {
    for (const segment of slice.segments) {
      for (const leg of segment.legs) {
        const departureDate = new Date(leg.departureAt);
        const arrivalDate = new Date(leg.arrivalAt);

        const depDateStr = formatDate(departureDate);
        const arrDateStr = formatDate(arrivalDate);
        const depTimeStr = formatTime(departureDate);
        const arrTimeStr = formatTime(arrivalDate);

        const cabin = segment.bookingInfos[0]?.cabin ?? null;
        const bookingCode = segment.bookingInfos[0]?.bookingCode ?? "-";
        const cabinDisplay = formatCabin(cabin);
        const cabinBooking = `${cabinDisplay}(${bookingCode})`;

        const marketingCode = segment.marketingCarrier.code;
        const marketingFlight = segment.marketingFlightNumber.padStart(4, "0");
        const originCode = leg.origin.code;
        const destCode = leg.destination.code;

        lines.push(
          `${legNumber} ${marketingCode} ${marketingFlight} ${originCode}-${destCode} ${depDateStr} ${depTimeStr} ${arrTimeStr} ${arrDateStr} ${cabinBooking}`
        );

        legNumber++;
      }
    }

    // Add connection separator between slices
    if (itinerary.slices.length > 1 && slice !== itinerary.slices[itinerary.slices.length - 1]) {
      lines.push("— Connection —");
    }
  }

  return (
    <div className="font-mono text-xs rounded-xl border border-[var(--border)] bg-[var(--surface-hover)] p-4 leading-relaxed" role="region" aria-label="Flight itinerary">
      {lines.map((line, idx) => (
        <div key={idx} className="whitespace-pre">
          {line}
        </div>
      ))}
    </div>
  );
}