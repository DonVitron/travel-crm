"use client";

import { useEffect, useState } from "react";
import { Search, Filter, ChevronLeft, ChevronRight, UserPlus, Loader2, X } from "lucide-react";
import { useToast } from "./components/ToastProvider";

const API_URL = "http://localhost:3001";

export type PoolLead = {
  id: number;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  source: string;
  workflowStatus: "new" | "processing" | "sold" | "closed";
  notes: string | null;
  createdAt: string;
  itineraryType: string | null;
  departureDate: string | null;
  returnDate: string | null;
  adults: number;
  children: number;
  infants: number;
  cabinClass: string | null;
  assignedAgentId: null;
  assignedAgentName: null;
};

export type PoolLeadsResponse = {
  data: PoolLead[];
  count: number;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type Agent = {
  id: number;
  fullName: string;
  phone: string | null;
};

type LeadPoolProps = {
  accessToken: string;
  currentUser: { role: string; isManager: boolean };
  onClaimed: () => void;
};

const PAGE_SIZE = 50;

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatPassengers(adults: number, children: number, infants: number): string {
  const parts: string[] = [];
  if (adults > 0) parts.push(`${adults} Adult${adults > 1 ? "s" : ""}`);
  if (children > 0) parts.push(`${children} Child${children > 1 ? "ren" : ""}`);
  if (infants > 0) parts.push(`${infants} Infant${infants > 1 ? "s" : ""}`);
  return parts.length > 0 ? parts.join(", ") : "—";
}

function formatCabinClass(cabin: string | null): string {
  if (!cabin) return "—";
  return cabin.replaceAll("_", " ");
}

export default function LeadPool({ accessToken, currentUser, onClaimed }: LeadPoolProps) {
  const { showToast } = useToast();
  const [leads, setLeads] = useState<PoolLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [itineraryFilter, setItineraryFilter] = useState("");
  const [agents, setAgents] = useState<Agent[]>([]);
  const [agentsLoading, setAgentsLoading] = useState(false);
  const [showReassignModal, setShowReassignModal] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState<number | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState("");
  const [agentSearch, setAgentSearch] = useState("");
  const [reassigning, setReassigning] = useState(false);

  // Load agents for reassignment dropdown
  useEffect(() => {
    let cancelled = false;
    async function loadAgents() {
      setAgentsLoading(true);
      try {
        const response = await fetch(`${API_URL}/leads/agents`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Failed to load agents");
        const result = await response.json();
        if (!cancelled) setAgents(result.data ?? []);
      } catch {
        if (!cancelled) setAgents([]);
      } finally {
        if (!cancelled) setAgentsLoading(false);
      }
    }
    void loadAgents();
    return () => { cancelled = true; };
  }, [accessToken]);

  // Load pool leads
  useEffect(() => {
    let cancelled = false;
    async function loadPool() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ page: String(page) });
        const response = await fetch(`${API_URL}/leads/pool?${params.toString()}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Failed to load lead pool");
        const result: PoolLeadsResponse = await response.json();
        if (!cancelled) {
          setLeads(result.data);
          setTotalPages(result.totalPages);
          setTotal(result.total);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load lead pool.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadPool();
    return () => { cancelled = true; };
  }, [accessToken, page]);

  // Client-side filtering for search, date, and itinerary
  const filteredLeads = leads.filter((lead) => {
    const matchesSearch = !search ||
      String(lead.id).includes(search.toLowerCase()) ||
      lead.customerName.toLowerCase().includes(search.toLowerCase()) ||
      (lead.customerPhone ?? "").includes(search) ||
      (lead.customerEmail ?? "").toLowerCase().includes(search.toLowerCase());

    const matchesDate = !dateFilter || lead.createdAt.slice(0, 10) === dateFilter;

    const matchesItinerary = !itineraryFilter || lead.itineraryType === itineraryFilter;

    return matchesSearch && matchesDate && matchesItinerary;
  });

  function openReassignModal(leadId: number) {
    setSelectedLeadId(leadId);
    setSelectedAgentId("");
    setAgentSearch("");
    setShowReassignModal(true);
  }

  async function handleReassign() {
    if (!selectedLeadId || !selectedAgentId) return;
    setReassigning(true);
    try {
      const response = await fetch(`${API_URL}/leads/${selectedLeadId}/reassign`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ agentId: Number(selectedAgentId) }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.message || "Could not reassign lead.");
      }
      showToast({ message: "Lead reassigned successfully.", type: "success", duration: 3000 });
      setShowReassignModal(false);
      onClaimed();
    } catch (err) {
      showToast({ message: err instanceof Error ? err.message : "Could not reassign lead.", type: "error", duration: 5000 });
    } finally {
      setReassigning(false);
    }
  }

  async function claimLead(leadId: number) {
    try {
      const response = await fetch(`${API_URL}/leads/${leadId}/claim`, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (response.status === 409) {
        showToast({
          message: `Lead #${leadId} was just claimed by someone else`,
          type: "error",
          duration: 5000,
        });
        return;
      }

      if (!response.ok) {
        throw new Error("Could not claim this lead");
      }

      showToast({
        message: `You claimed Lead #${leadId}`,
        type: "success",
        duration: 5000,
      });
      onClaimed();
    } catch (err) {
      showToast({ message: err instanceof Error ? err.message : "Could not claim lead.", type: "error", duration: 5000 });
    }
  }

  const filteredAgents = agents.filter((agent) =>
    agent.fullName.toLowerCase().includes(agentSearch.toLowerCase()) ||
    (agent.phone ?? "").includes(agentSearch)
  );

  if (loading) {
    return (
      <section className="mt-8">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6">
          <div className="flex items-center gap-3">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--secondary)]" />
            <p className="text-sm text-[var(--secondary)]">Loading lead pool…</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mt-8 space-y-6">
      {/* Header with filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-xl font-semibold text-[var(--foreground)]">Lead Pool</h3>
          <p className="mt-1 text-sm text-[var(--secondary)]">
            Unassigned leads — oldest first. {total} lead{total === 1 ? "" : "s"} total.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-[280px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--secondary)]" />
            <input
              type="search"
              placeholder="Search ID, name, phone, email…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] pl-10 pr-4 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
            />
          </div>

          {/* Date Filter */}
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => { setDateFilter(e.target.value); setPage(1); }}
            className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
            title="Filter by creation date"
          />

          {/* Itinerary Filter */}
          <select
            value={itineraryFilter}
            onChange={(e) => { setItineraryFilter(e.target.value); setPage(1); }}
            className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
          >
            <option value="">All Itineraries</option>
            <option value="ONE_WAY">One Way</option>
            <option value="ROUND_TRIP">Round Trip</option>
            <option value="MULTI_CITY">Multi-City</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] overflow-hidden">
        {error && (
          <div className="p-4 text-sm text-[var(--error)] bg-[var(--error)]/10 border-b border-[var(--border)]">
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-[var(--secondary)] bg-[var(--surface)]">
                <th className="px-4 py-3">Lead ID</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Itinerary</th>
                <th className="px-4 py-3">Departure</th>
                <th className="px-4 py-3">Return</th>
                <th className="px-4 py-3">Passengers</th>
                <th className="px-4 py-3">Cabin</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-8 text-center text-[var(--secondary)]">
                    {search || dateFilter || itineraryFilter
                      ? "No leads match your filters."
                      : "No unassigned leads in the pool."}
                  </td>
                </tr>
              ) : (
                filteredLeads.map((lead) => (
                  <tr key={lead.id} className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--surface-hover)]">
                    <td className="px-4 py-3 font-mono text-[var(--foreground)]">#{lead.id}</td>
                    <td className="px-4 py-3 text-[var(--foreground)]">{lead.customerName}</td>
                    <td className="px-4 py-3 text-[var(--secondary)]">{lead.customerPhone ?? "—"}</td>
                    <td className="px-4 py-3 text-[var(--secondary)]">{lead.customerEmail ?? "—"}</td>
                    <td className="px-4 py-3">
                      {lead.itineraryType && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)]/10 px-2 py-0.5 text-xs font-medium text-[var(--accent)]">
                          {lead.itineraryType.replace("_", " ")}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[var(--secondary)]">{formatDate(lead.departureDate)}</td>
                    <td className="px-4 py-3 text-[var(--secondary)]">{formatDate(lead.returnDate)}</td>
                    <td className="px-4 py-3 text-[var(--foreground)]">{formatPassengers(lead.adults, lead.children, lead.infants)}</td>
                    <td className="px-4 py-3 text-[var(--foreground)]">{formatCabinClass(lead.cabinClass)}</td>
                    <td className="px-4 py-3 text-[var(--secondary)]">{formatDate(lead.createdAt)}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full border border-[var(--accent)]/40 bg-[var(--surface-hover)] px-2 py-1 text-xs font-semibold capitalize text-[var(--accent)]">
                        {lead.workflowStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {currentUser.role === "agent" && !currentUser.isManager ? (
                        <button
                          type="button"
                          onClick={() => claimLead(lead.id)}
                          className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition"
                          title="Take Lead"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Take Lead
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openReassignModal(lead.id)}
                          className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-hover)] hover:border-[var(--accent)]/50 transition"
                          title="Assign to Agent"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Assign
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[var(--border)] px-4 py-3 bg-[var(--surface)]">
            <p className="text-sm text-[var(--secondary)]">
              Page {page} of {totalPages} · {total} lead{total === 1 ? "" : "s"}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--foreground)] disabled:opacity-40 hover:bg-[var(--surface-hover)]"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--foreground)] disabled:opacity-40 hover:bg-[var(--surface-hover)]"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Reassign Modal */}
      {showReassignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-lg font-semibold text-[var(--foreground)]">Assign Lead to Agent</h4>
              <button
                type="button"
                onClick={() => setShowReassignModal(false)}
                className="rounded-lg p-1 text-[var(--secondary)] hover:bg-[var(--surface-hover)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mb-4 text-sm text-[var(--secondary)]">
              Lead <span className="font-mono text-[var(--foreground)]">#{selectedLeadId}</span>
            </p>

            <div className="mb-4">
              <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">Search Agents</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--secondary)]" />
                <input
                  type="text"
                  placeholder="Type agent name or phone…"
                  value={agentSearch}
                  onChange={(e) => setAgentSearch(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-10 pr-4 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
                />
              </div>
            </div>

            <div className="mb-4 max-h-60 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--surface)]">
              {agentsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-5 w-5 animate-spin text-[var(--secondary)]" />
                </div>
              ) : filteredAgents.length === 0 ? (
                <p className="py-8 text-center text-sm text-[var(--secondary)]">
                  {agentSearch ? "No agents match your search." : "No active agents available."}
                </p>
              ) : (
                filteredAgents.map((agent) => (
                  <button
                    key={agent.id}
                    type="button"
                    onClick={() => setSelectedAgentId(String(agent.id))}
                    className={`w-full px-4 py-2.5 text-left text-sm transition ${
                      selectedAgentId === String(agent.id)
                        ? "bg-[var(--accent)]/10 text-[var(--accent)]"
                        : "text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
                    }`}
                  >
                    <div className="font-medium">{agent.fullName}</div>
                    {agent.phone && (
                      <div className="text-xs text-[var(--secondary)]">{agent.phone}</div>
                    )}
                  </button>
                ))
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowReassignModal(false)}
                className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReassign}
                disabled={!selectedAgentId || reassigning}
                className="flex items-center gap-2 rounded-lg bg-[var(--foreground)] px-4 py-2 text-sm font-semibold text-[var(--background)] hover:bg-[var(--foreground)]/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {reassigning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Assigning…
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" />
                    Assign Agent
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}