"use client";

import type { QuoteStatus } from "./QuoteCard";

const STATUS_CONFIG: Record<QuoteStatus, { label: string }> = {
  new: { label: "New" },
  sent: { label: "Sent" },
  viewed: { label: "Viewed" },
  sold: { label: "Sold" },
  rejected: { label: "Rejected" },
};

interface StatusBadgeProps {
  status: QuoteStatus;
  className?: string;
}

export default function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.new;

  return (
    <span
      className={`inline-flex items-center rounded-full border border-[var(--accent)] bg-[var(--surface-hover)] px-4 py-1.5 text-xs font-semibold capitalize text-[var(--accent)] ${className}`}
    >
      {config.label}
    </span>
  );
}