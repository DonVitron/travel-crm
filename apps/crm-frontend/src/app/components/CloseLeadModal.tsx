"use client";

import { useState, useEffect } from "react";
import { X, Loader2, XCircle, AlertCircle, CheckCircle } from "lucide-react";
import { useToast } from "../components/ToastProvider";

type CloseLeadModalProps = {
  isOpen: boolean;
  onClose: () => void;
  leadId: number;
  leadName: string;
  accessToken: string;
  onSuccess: () => void;
};

const CLOSING_REASONS = [
  { value: "not_interested", label: "Not Interested" },
  { value: "budget", label: "Budget" },
  { value: "timing", label: "Timing" },
  { value: "competitor", label: "Competitor" },
  { value: "no_response", label: "No Response" },
  { value: "duplicate", label: "Duplicate" },
  { value: "other", label: "Other" },
] as const;

type ClosingReason = typeof CLOSING_REASONS[number]["value"];

const API_URL = "http://localhost:3001";

export default function CloseLeadModal({
  isOpen,
  onClose,
  leadId,
  leadName,
  accessToken,
  onSuccess,
}: CloseLeadModalProps) {
  const { showToast } = useToast();
  const [closingReason, setClosingReason] = useState<ClosingReason>("not_interested");
  const [closingExplanation, setClosingExplanation] = useState("");
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState("");
  const [showOtherTextarea, setShowOtherTextarea] = useState(false);

  // Reset form when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setClosingReason("not_interested");
      setClosingExplanation("");
      setError("");
      setShowOtherTextarea(false);
    }
  }, [isOpen]);

  // Show/hide explanation textarea when "Other" is selected
  useEffect(() => {
    setShowOtherTextarea(closingReason === "other");
  }, [closingReason]);

  if (!isOpen) return null;

  const charCount = closingExplanation.length;
  const maxChars = 1000;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!closingReason) {
      setError("Please select a closing reason.");
      return;
    }

    if (closingReason === "other" && !closingExplanation.trim()) {
      setError("Please provide an explanation when selecting 'Other'.");
      return;
    }

    if (closingExplanation.length > maxChars) {
      setError(`Explanation must be ${maxChars} characters or less.`);
      return;
    }

    setClosing(true);
    try {
      const response = await fetch(`${API_URL}/leads/${leadId}/close`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          closingReason,
          closingExplanation: closingExplanation.trim() || undefined,
        }),
      });

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.message || "Could not close lead.");
      }

      showToast({ message: `Lead #${leadId} closed successfully.`, type: "success", duration: 3000 });
      onClose();
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not close lead. Please try again.");
    } finally {
      setClosing(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h4 className="text-lg font-semibold text-[var(--foreground)]">Close Lead</h4>
          <button
            type="button"
            onClick={onClose}
            disabled={closing}
            className="rounded-lg p-1 text-[var(--secondary)] hover:bg-[var(--surface-hover)] disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-4 text-sm text-[var(--secondary)]">
          Lead <span className="font-mono text-[var(--foreground)]">#{leadId}</span> —{" "}
          <span className="font-medium">{leadName}</span>
        </p>

        <form onSubmit={handleSubmit}>
          {/* Closing Reason Dropdown */}
          <div className="mb-4">
            <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">
              Closing Reason <span className="text-[var(--error)]">*</span>
            </label>
            <select
              value={closingReason}
              onChange={(e) => setClosingReason(e.target.value as ClosingReason)}
              disabled={closing}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20 disabled:opacity-50"
              required
            >
              {CLOSING_REASONS.map((reason) => (
                <option key={reason.value} value={reason.value}>
                  {reason.label}
                </option>
              ))}
            </select>
          </div>

          {/* Explanation Textarea (shown for "Other" or always optional) */}
          <div className="mb-4">
            <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">
              Explanation (optional)
              {closingReason === "other" && (
                <span className="text-[var(--error)] ml-1">* Required for "Other"</span>
              )}
            </label>
            <textarea
              value={closingExplanation}
              onChange={(e) => setClosingExplanation(e.target.value)}
              disabled={closing}
              rows={4}
              maxLength={maxChars}
              placeholder={closingReason === "other" ? "Please explain why you're closing this lead…" : "Add any additional context…"}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20 disabled:opacity-50 resize-none"
            />
            <div className="mt-1 flex justify-between text-xs">
              <span className="text-[var(--secondary)]">
                {charCount} / {maxChars} characters
              </span>
              {charCount > maxChars * 0.9 && (
                <span className={charCount > maxChars ? "text-[var(--error)]" : "text-[var(--warning)]"}>
                  {charCount > maxChars ? "Limit exceeded" : "Approaching limit"}
                </span>
              )}
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-[var(--error)]/10 border border-[var(--error)]/20 text-sm text-[var(--error)] flex items-center gap-2">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {/* Submit Buttons */}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={closing}
              className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--foreground)] hover:bg-[var(--surface-hover)] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={closing || !closingReason || (closingReason === "other" && !closingExplanation.trim()) || charCount > maxChars}
              className="flex items-center gap-2 rounded-lg bg-[var(--error)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--error)]/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {closing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Closing…
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4" />
                  Close Lead
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}