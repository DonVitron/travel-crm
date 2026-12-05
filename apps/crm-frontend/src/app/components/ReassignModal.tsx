"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { X, Search, UserCheck, Loader2 } from "lucide-react";

type Agent = {
  id: number;
  fullName: string;
  phone: string | null;
};

type ReassignModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onReassign: (agentId: number) => void;
  leadId: number;
  currentAgentId?: number | null;
  currentAgentName?: string | null;
  loading?: boolean;
  error?: string;
  success?: string;
};

export default function ReassignModal({
  isOpen,
  onClose,
  onReassign,
  leadId,
  currentAgentId,
  currentAgentName,
  loading,
  error,
  success,
}: ReassignModalProps) {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [filteredAgents, setFilteredAgents] = useState<Agent[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAgentId, setSelectedAgentId] = useState<number | null>(null);
  const [agentsLoading, setAgentsLoading] = useState(false);
  const [reassignLoading, setReassignLoading] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  // Fetch agents when modal opens
  useEffect(() => {
    if (isOpen) {
      fetchAgents();
      // Focus search input after modal opens
      setTimeout(() => searchInputRef.current?.focus(), 100);
    } else {
      // Reset state when modal closes
      setSearchQuery("");
      setSelectedAgentId(null);
      setFilteredAgents([]);
    }
  }, [isOpen]);

  // Filter agents based on search query
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredAgents(agents);
    } else {
      const query = searchQuery.toLowerCase();
      setFilteredAgents(
        agents.filter(
          (agent) =>
            agent.fullName.toLowerCase().includes(query) ||
            agent.phone?.toLowerCase().includes(query)
        )
      );
    }
    // Reset selection when filter changes
    if (selectedAgentId && !filteredAgents.some((a) => a.id === selectedAgentId)) {
      setSelectedAgentId(null);
    }
  }, [searchQuery, agents, selectedAgentId]);

  async function fetchAgents() {
    setAgentsLoading(true);
    try {
      const accessToken = sessionStorage.getItem("accessToken");
      if (!accessToken) return;

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"}/leads/agents`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
      const result = await response.json();
      if (response.ok && result?.data) {
        setAgents(result.data);
        setFilteredAgents(result.data);
      }
    } catch {
      // Silently handle error
    } finally {
      setAgentsLoading(false);
    }
  }

  function handleReassign() {
    if (selectedAgentId) {
      onReassign(selectedAgentId);
    }
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") {
      onClose();
    }
  }

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="reassign-modal-title"
    >
      <div
        ref={modalRef}
        className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl overflow-hidden"
        onKeyDown={handleKeyDown}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border)] px-6 py-4">
          <h2 id="reassign-modal-title" className="text-lg font-semibold text-[var(--foreground)]">
            Assign Lead #{leadId}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {/* Current Assignment */}
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-hover)] p-4">
            <p className="text-xs font-medium text-[var(--secondary)]">Currently Assigned To</p>
            <p className="mt-1 font-medium text-[var(--foreground)]">
              {currentAgentName ? `${currentAgentName} (ID: ${currentAgentId})` : "Unassigned"}
            </p>
          </div>

          {/* Search Input */}
          <div>
            <label htmlFor="agent-search" className="block text-sm font-medium text-[var(--secondary)]">
              Search Agents
            </label>
            <div className="mt-1.5 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--secondary)]" />
              <input
                ref={searchInputRef}
                id="agent-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Type to search by name or phone..."
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-10 pr-4 py-2.5 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent"
                disabled={agentsLoading}
              />
            </div>
          </div>

          {/* Agent List */}
          <div className="max-h-80 overflow-auto rounded-lg border border-[var(--border)] bg-[var(--surface)]">
            {agentsLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 text-[var(--accent)] animate-spin" />
                <span className="ml-2 text-sm text-[var(--secondary)]">Loading agents...</span>
              </div>
            ) : filteredAgents.length === 0 ? (
              <div className="flex items-center justify-center py-12">
                <p className="text-sm text-[var(--secondary)]">
                  {searchQuery ? "No agents match your search" : "No agents available"}
                </p>
              </div>
            ) : (
              <ul role="listbox" aria-label="Available agents">
                {filteredAgents.map((agent) => (
                  <li
                    key={agent.id}
                    role="option"
                    aria-selected={selectedAgentId === agent.id}
                    onClick={() => setSelectedAgentId(agent.id)}
                    className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors ${
                      selectedAgentId === agent.id
                        ? "bg-[var(--accent)]/10 text-[var(--accent)]"
                        : "text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{agent.fullName}</p>
                      {agent.phone && (
                        <p className="text-xs text-[var(--secondary)] truncate">{agent.phone}</p>
                      )}
                    </div>
                    {selectedAgentId === agent.id && (
                      <UserCheck className="w-5 h-5 text-[var(--accent)] flex-shrink-0" />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Messages */}
          {error && (
            <p role="alert" className="text-sm text-red-500">
              {error}
            </p>
          )}
          {success && (
            <p role="status" className="text-sm text-emerald-500">
              {success}
            </p>
          )}

          {/* Action Buttons */}
          <div className="flex justify-end gap-3 pt-2 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={onClose}
              disabled={reassignLoading}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface-hover)] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleReassign}
              disabled={reassignLoading || !selectedAgentId}
              className="rounded-lg bg-[var(--accent)] px-6 py-2.5 text-sm font-bold text-[var(--background)] hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {reassignLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 inline-block animate-spin" />
                  Assigning...
                </>
              ) : (
                "Assign"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}