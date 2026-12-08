"use client";

import StatusBadge from "./StatusBadge";
import { ItineraryTable } from "./ItineraryTable";
import { PricingBreakdown } from "./PricingBreakdown";
import type { FlightOption } from "./LeadsSection";

export type QuoteStatus = "new" | "sent" | "viewed" | "sold" | "rejected";

export interface QuoteCardData extends FlightOption {
  status: QuoteStatus;
  isPrimary: boolean;
  sentAt?: string;
  viewedAt?: string;
  soldAt?: string;
  quoteReference: string;
}

interface QuoteCardProps {
  option: QuoteCardData;
  onSendQuote: (option: QuoteCardData) => void;
  onViewOption: (option: QuoteCardData) => void;
  agents: Array<{ id: number; fullName: string }>;
}

function getAgentName(agents: Array<{ id: number; fullName: string }>, agentId: number | undefined, fallbackName?: string | null): string {
  // Priority: 1) backend-provided name, 2) agents array lookup, 3) "Agent #N"
  if (fallbackName) return fallbackName;
  if (!agentId) return "Unknown";
  const agent = agents.find((a) => a.id === agentId);
  return agent?.fullName ?? `Agent #${agentId}`;
}

function formatDateTime(dateString: string): string {
  try {
    const date = new Date(dateString);
    return date.toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "UTC",
    });
  } catch {
    return dateString;
  }
}

export default function QuoteCard({ option, onSendQuote, onViewOption, agents }: QuoteCardProps) {
  const createdByName = getAgentName(agents, option.createdBy, option.createdByName ?? undefined);
  const createdAtFormatted = formatDateTime(option.createdAt);

  return (
    <article className="grid grid-cols-1 lg:grid-cols-20 gap-4 p-4 rounded-xl border border-[var(--border)] bg-[var(--surface-hover)] shadow-sm">
      {/* Col 1: Reference & Status (15% = 3/20) */}
      <div className="flex flex-col items-center space-y-3 lg:col-span-3">
        <span className="font-mono text-sm text-[var(--foreground)]">#{option.id}</span>
        <StatusBadge status={option.status} />
        {/* Created by info */}
        <div className="text-center space-y-1 text-xs text-[var(--secondary)] w-full">
          <p>Created by: <span className="text-[var(--foreground)] font-medium">{createdByName}</span></p>
          <p>{createdAtFormatted}</p>
        </div>
      </div>

      {/* Col 2: Pricing Breakdown (20% = 4/20) */}
      <div className="lg:col-span-4">
        <PricingBreakdown
          net={option.adultNetPrice}
          selling={option.adultSellingPrice}
          isPrimary={option.isPrimary}
        />
      </div>

      {/* Col 3: Itinerary Table (50% = 10/20) */}
      <div className="lg:col-span-10">
        <ItineraryTable itinerary={option.itinerary} />
      </div>

      {/* Col 4: Actions (15% = 3/20) */}
      <div className="flex flex-col gap-2 lg:col-span-3">
        <button
          type="button"
          onClick={() => onSendQuote(option)}
          className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-foreground)] hover:opacity-90 transition focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:ring-offset-2 focus:ring-offset-[var(--surface)]"
          aria-label={`Send quote #${option.id}`}
        >
          Send
        </button>
        <button
          type="button"
          onClick={() => onViewOption(option)}
          className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface)] transition focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:ring-offset-2 focus:ring-offset-[var(--surface)]"
          aria-label={`View quote #${option.id} details`}
        >
          View
        </button>
      </div>
    </article>
  );
}