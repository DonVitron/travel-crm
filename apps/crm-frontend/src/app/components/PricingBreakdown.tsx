"use client";

interface PricingBreakdownProps {
  net: number;
  selling: number;
  isPrimary: boolean;
}

export function PricingBreakdown({ net, selling, isPrimary }: PricingBreakdownProps) {
  const profit = selling - net;

  return (
    <div
      className={`space-y-2 ${isPrimary ? "ring-2 ring-[var(--accent)]" : ""} rounded-lg p-3`}
      role="region"
      aria-label="Pricing breakdown"
    >
      <div className="flex justify-between text-sm">
        <span className="text-[var(--secondary)]">Adult NET</span>
        <span className="font-medium">${net.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
      </div>
      <div className="flex justify-between text-sm">
        <span className="text-[var(--secondary)]">Adult Selling</span>
        <span className="font-medium">${selling.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
      </div>
      <div className="flex justify-between text-sm border-t border-[var(--border)] pt-2">
        <span className="text-[var(--secondary)]">Profit</span>
        <span className="font-bold text-[var(--accent)]">${profit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
      </div>
    </div>
  );
}