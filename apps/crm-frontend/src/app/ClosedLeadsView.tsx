"use client";

import { useEffect, useState } from "react";
import { Search, Filter, ChevronUp, ChevronDown, RefreshCw, RotateCcw, AlertTriangle } from "lucide-react";
import type { AuthUser } from "./LoginForm";
import { ToastProvider, useToast } from "./components/ToastProvider";
import CustomSelect from "./components/CustomSelect";
import {
  type FlightLocation,
  type AirportRecord,
  type AirportDataset,
  buildLocationOptions,
} from "./components/FlightLocationPicker";

const API_URL = "http://localhost:3001";

type Lead = {
  id: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  status: string;
  workflowStatus: string;
  assignedAgentId: number | null;
  assignedAgentName: string | null;
  assignedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  flightDetails: {
    segments: Array<{
      originCode: string;
      destinationCode: string;
      departureDate: string;
      departureTime: string;
      arrivalDate: string;
      arrivalTime: string;
      airlineCode: string;
      flightNumber: string;
      cabinClass: string;
    }>;
    passengers: {
      adults: number;
      children: number;
      infants: number;
    };
    cabinClass: string;
  } | null;
  notes: string | null;
};

type LeadsResponse = {
  data: Lead[];
  count: number;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

type EditableFlightSegment = {
  origin: FlightLocation | null;
  destination: FlightLocation | null;
  departureDate: string;
};

const EMPTY_FLIGHT_SEGMENT: EditableFlightSegment = {
  origin: null,
  destination: null,
  departureDate: "",
};

type ClosedLeadsViewProps = {
  accessToken: string;
  currentUser: AuthUser;
};

export default function ClosedLeadsView({
  accessToken,
  currentUser,
}: ClosedLeadsViewProps) {
  const { showToast } = useToast();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalLeads, setTotalLeads] = useState(0);
  const [leadsLoading, setLeadsLoading] = useState(true);
  const [leadsError, setLeadsError] = useState("");
  const [searchText, setSearchText] = useState("");
  const [departureDateFilter, setDepartureDateFilter] = useState("");
  const [agentFilter, setAgentFilter] = useState("");
  const [sortField, setSortField] = useState("closedAt");
  const [sortOrder, setSortOrder] = useState<"ASC" | "DESC">("DESC");
  const [agents, setAgents] = useState<
    Array<{ id: number; name: string; email: string }>
  >([]);
  const [airportRecords, setAirportRecords] = useState<AirportRecord[]>([]);
  const [reopeningLeadId, setReopeningLeadId] = useState<number | null>(null);
  const [reopenModalLead, setReopenModalLead] = useState<Lead | null>(null);
  const [reopenAssignmentOption, setReopenAssignmentOption] = useState<"pool" | "lastAgent" | "newAgent">("lastAgent");
  const [reopenSelectedAgentId, setReopenSelectedAgentId] = useState<number | null>(null);

  const isAdmin = currentUser?.role === "admin";
  const isAdminOrManager = currentUser?.role === "admin" || currentUser?.isManager === true;

  const editLocationOptions = buildLocationOptions(airportRecords);

  useEffect(() => {
    let cancelled = false;
    async function loadAirportDataset() {
      try {
        const response = await fetch("/data/airports.json");
        if (!response.ok) throw new Error("Could not load airport dataset.");
        const data = (await response.json()) as AirportDataset;
        if (!Array.isArray(data.airports)) throw new Error("Invalid airport dataset.");
        if (!cancelled) setAirportRecords(data.airports);
      } catch {
        // Airport dataset load failed - silently handle
      }
    }
    void loadAirportDataset();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (isAdminOrManager) {
      fetchAgents();
    }
  }, [accessToken, isAdminOrManager]);

  const fetchAgents = async () => {
    try {
      const response = await fetch(`${API_URL}/leads/agents`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (response.ok) {
        const data = await response.json();
        // Backend returns { id, fullName, phone }, transform to { id, name, email }
        setAgents(
          (data.data || []).map((agent: { id: number; fullName: string; phone: string | null }) => ({
            id: agent.id,
            name: agent.fullName,
            email: agent.phone || "",
          }))
        );
      }
    } catch {
      // Failed to load agents - silently handle
    }
  };

  let cancelled = false;

  const fetchLeads = async (page = 1) => {
    setLeadsLoading(true);
    setLeadsError("");

    const params = new URLSearchParams({
      page: String(page),
      workflowStatus: "closed",
      sort: sortField,
      order: sortOrder,
    });

    if (searchText) params.set("search", searchText);
    if (departureDateFilter) params.set("departureDate", departureDateFilter);
    if (isAdminOrManager && agentFilter) params.set("agentId", agentFilter);

    try {
      const response = await fetch(`${API_URL}/leads?${params.toString()}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data: LeadsResponse = await response.json();

      if (!cancelled) {
        setLeads(data.data);
        setCurrentPage(data.page);
        setTotalPages(data.totalPages);
        setTotalLeads(data.total);
      }
    } catch (error) {
      if (!cancelled) {
        setLeadsError("Failed to load leads. Please try again.");
        showToast({ message: "Error loading leads", type: "error" });
      }
    } finally {
      if (!cancelled) setLeadsLoading(false);
    }
  };

  useEffect(() => {
    cancelled = false;
    fetchLeads(1);
    return () => { cancelled = true; };
  }, [searchText, departureDateFilter, agentFilter, sortField, sortOrder, accessToken]);

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "ASC" ? "DESC" : "ASC");
    } else {
      setSortField(field);
      setSortOrder("DESC");
    }
  };

  const SortIcon = ({ field }: { field: string }) => {
    if (sortField !== field) return null;
    return sortOrder === "ASC" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />;
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const formatDepartureDate = (lead: Lead) => {
    const segments = lead.flightDetails?.segments ?? [];
    const firstSegment = segments[0];
    if (!firstSegment?.departureDate) return "—";
    return new Date(`${firstSegment.departureDate}T00:00:00`)
      .toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
  };

  const getStatusBadge = (status: string) => {
    const statusColors: Record<string, string> = {
      new: "border-blue-500/40 bg-blue-500/10 text-blue-400",
      processing: "border-amber-500/40 bg-amber-500/10 text-amber-400",
      sold: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
      closed: "border-slate-500/40 bg-slate-500/10 text-slate-400",
    };
    return (
      <span
        className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold capitalize ${
          statusColors[status] || "border-[var(--border)] bg-[var(--surface-hover)] text-[var(--foreground)]"
        }`}
      >
        {status}
      </span>
    );
  };

  const handleReopenClick = (lead: Lead) => {
    // Default to last agent if exists, otherwise pool
    const defaultOption = lead.assignedAgentId ? "lastAgent" : "pool";
    setReopenAssignmentOption(defaultOption);
    setReopenSelectedAgentId(null);
    setReopenModalLead(lead);
  };

  const closeReopenModal = () => {
    setReopenModalLead(null);
  };

  const confirmReopen = async () => {
    const lead = reopenModalLead;
    if (!lead) return;

    const leadId = lead.id;
    let assignedAgentId: number | null = null;

    if (reopenAssignmentOption === "lastAgent") {
      assignedAgentId = lead.assignedAgentId ?? null;
    } else if (reopenAssignmentOption === "newAgent") {
      assignedAgentId = reopenSelectedAgentId;
    } else if (reopenAssignmentOption === "pool") {
      assignedAgentId = null;
    }

    setReopeningLeadId(leadId);
    try {
      const response = await fetch(`${API_URL}/leads/${leadId}/reopen`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ assignedAgentId }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to reopen lead");
      }

      showToast({ message: "Lead reopened successfully", type: "success" });
      fetchLeads(currentPage);
      closeReopenModal();
    } catch (error) {
      showToast({ message: error instanceof Error ? error.message : "Failed to reopen lead", type: "error" });
    } finally {
      setReopeningLeadId(null);
    }
  };

  return (
    <>
      <section className="flex-1 overflow-y-auto p-6 lg:p-8">
        <div className="max-w-full mx-auto">
          {/* Header */}
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">
                Closed Leads
              </h1>
              <p className="mt-1 text-sm text-[var(--secondary)]">
                {totalLeads} lead{totalLeads !== 1 ? "s" : ""} • Sorted by status change date
              </p>
            </div>
          <button
            type="button"
            onClick={() => fetchLeads(currentPage)}
            disabled={leadsLoading}
            className="flex items-center gap-2 rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-hover)] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-4 h-4 ${leadsLoading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {/* Filters */}
        <div className="mb-5 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--secondary)]" />
            <input
              type="text"
              placeholder="Search by customer name..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-10 pr-4 py-2.5 text-sm text-[var(--foreground)] placeholder-[var(--secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent"
            />
          </div>

          <div className="relative flex-1 min-w-[180px]">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--secondary)]" />
            <input
              type="date"
              value={departureDateFilter}
              onChange={(e) => setDepartureDateFilter(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-10 pr-4 py-2.5 text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent"
            />
          </div>

          {isAdminOrManager && agents.length > 0 && (
            <div className="min-w-[180px]">
              <CustomSelect
                value={agentFilter}
                onChange={setAgentFilter}
                options={[
                  { value: "", label: "All Agents" },
                  ...agents.map((agent) => ({
                    value: String(agent.id),
                    label: agent.name,
                  })),
                ]}
                aria-label="Filter by agent"
              />
            </div>
          )}
        </div>

        {/* Leads Table */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          {leadsLoading && leads.length === 0 ? (
            <div className="py-12 text-center">
              <div className="inline-flex h-8 w-8 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
              <p className="mt-3 text-[var(--secondary)]">Loading closed leads…</p>
            </div>
          ) : leadsError ? (
            <div className="py-12 text-center text-red-600">{leadsError}</div>
          ) : leads.length === 0 ? (
            <div className="py-12 text-center text-[var(--secondary)]">
              No closed leads found.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1200px] border-separate border-spacing-0 text-left text-sm">
                  <thead>
                    <tr className="bg-[var(--surface-hover)] text-xs uppercase tracking-wider text-[var(--secondary)]">
                      <th className="rounded-tl-xl border-b border-[var(--border)] px-4 py-4 font-semibold">
                        <button
                          type="button"
                          onClick={() => handleSort("id")}
                          className="flex items-center gap-1 font-bold text-[var(--accent)] hover:underline"
                        >
                          Lead ID <SortIcon field="id" />
                        </button>
                      </th>
                      <th className="border-b border-[var(--border)] px-4 py-4 font-semibold">
                        <button
                          type="button"
                          onClick={() => handleSort("customerName")}
                          className="flex items-center gap-1 font-semibold text-[var(--foreground)] hover:underline"
                        >
                          Client <SortIcon field="customerName" />
                        </button>
                      </th>
                      <th className="border-b border-[var(--border)] px-4 py-4 font-semibold">From</th>
                      <th className="border-b border-[var(--border)] px-4 py-4 font-semibold">To</th>
                      <th className="border-b border-[var(--border)] px-4 py-4 font-semibold">
                        <button
                          type="button"
                          onClick={() => handleSort("departureDate")}
                          className="flex items-center gap-1 font-semibold text-[var(--foreground)] hover:underline"
                        >
                          Departure Date <SortIcon field="departureDate" />
                        </button>
                      </th>
                      <th className="border-b border-[var(--border)] px-4 py-4 font-semibold">
                        <button
                          type="button"
                          onClick={() => handleSort("createdAt")}
                          className="flex items-center gap-1 font-semibold text-[var(--foreground)] hover:underline"
                        >
                          Created <SortIcon field="createdAt" />
                        </button>
                      </th>
                      <th className="border-b border-[var(--border)] px-4 py-4 font-semibold">
                        <button
                          type="button"
                          onClick={() => handleSort("assignedAgentName")}
                          className="flex items-center gap-1 font-semibold text-[var(--foreground)] hover:underline"
                        >
                          Assigned Agent <SortIcon field="assignedAgentName" />
                        </button>
                      </th>
                      <th className="border-b border-[var(--border)] px-4 py-4 font-semibold">
                        <button
                          type="button"
                          onClick={() => handleSort("closedAt")}
                          className="flex items-center gap-1 font-semibold text-[var(--foreground)] hover:underline"
                        >
                          Status Change Date <SortIcon field="closedAt" />
                        </button>
                      </th>
                      <th className="border-b border-[var(--border)] px-4 py-4 font-semibold">
                        <button
                          type="button"
                          onClick={() => handleSort("workflowStatus")}
                          className="flex items-center gap-1 font-semibold text-[var(--foreground)] hover:underline"
                        >
                          Status <SortIcon field="workflowStatus" />
                        </button>
                      </th>
                      <th className="rounded-tr-xl border-b border-[var(--border)] px-4 py-4 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leads.map((lead) => {
                      const segments = lead.flightDetails?.segments ?? [];
                      const firstSegment = segments[0];
                      const lastSegment = segments[segments.length - 1];
                      const isReopening = reopeningLeadId === lead.id;

                      return (
                        <tr
                          key={lead.id}
                          className="transition-colors hover:bg-[var(--surface-hover)]"
                        >
                          <td className="border-b border-[var(--border)] px-4 py-4">
                            <button
                              type="button"
                              onClick={() => window.open(`/leads/${lead.id}`, "_blank")}
                              className="font-bold text-[var(--accent)] hover:underline"
                            >
                              #{lead.id}
                            </button>
                          </td>

                          <td className="border-b border-[var(--border)] px-4 py-4">
                            <span className="font-semibold text-[var(--foreground)]">
                              {lead.customerName}
                            </span>
                          </td>

                          <td className="border-b border-[var(--border)] px-4 py-4">
                            <span className="font-bold tracking-wide text-[var(--foreground)]">
                              {firstSegment?.originCode || "—"}
                            </span>
                          </td>

                          <td className="border-b border-[var(--border)] px-4 py-4">
                            <span className="font-bold tracking-wide text-[var(--foreground)]">
                              {firstSegment?.destinationCode || "—"}
                            </span>
                          </td>

                          <td className="border-b border-[var(--border)] px-4 py-4 whitespace-nowrap">
                            <span className="font-medium text-[var(--foreground)]">
                              {formatDepartureDate(lead)}
                            </span>
                          </td>

                          <td className="border-b border-[var(--border)] px-4 py-4 whitespace-nowrap text-[var(--secondary)]">
                            {formatDate(lead.createdAt)}
                          </td>

                          <td className="border-b border-[var(--border)] px-4 py-4">
                            <span className="text-[var(--foreground)]">
                              {lead.assignedAgentName || "Unassigned"}
                            </span>
                          </td>

                          <td className="border-b border-[var(--border)] px-4 py-4 whitespace-nowrap text-[var(--secondary)]">
                            {lead.closedAt ? formatDate(lead.closedAt) : (lead.assignedAt ? formatDate(lead.assignedAt) : "—")}
                          </td>

                          <td className="border-b border-[var(--border)] px-4 py-4">
                            {getStatusBadge(lead.workflowStatus || lead.status)}
                          </td>

                          <td className="border-b border-[var(--border)] px-4 py-4">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => window.open(`/leads/${lead.id}`, "_blank")}
                                className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface-hover)]"
                              >
                                View
                              </button>
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleReopenClick(lead)}
                                  disabled={isReopening}
                                  className="flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-400 transition-colors hover:bg-amber-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                  {isReopening ? (
                                    <>
                                      <RefreshCw className="w-3 h-3 animate-spin" />
                                      Reopening…
                                    </>
                                  ) : (
                                    <>
                                      <RotateCcw className="w-3 h-3" />
                                      Reopen
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="px-4 py-4 border-t border-[var(--border)] flex flex-col sm:flex-row items-center justify-between gap-3">
                <p className="text-sm text-[var(--secondary)]">
                  Page {currentPage} of {Math.max(totalPages, 1)} ({totalLeads} total)
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={currentPage <= 1 || leadsLoading}
                    onClick={() => fetchLeads(currentPage - 1)}
                    className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages || leadsLoading}
                    onClick={() => fetchLeads(currentPage + 1)}
                    className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </section>

    {/* Reopen Modal */}
    {reopenModalLead && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={closeReopenModal}>
        <div className="w-full max-w-md rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xl p-6" onClick={(e) => e.stopPropagation()}>
          <h2 className="text-lg font-semibold text-[var(--foreground)] mb-4">Reopen Lead #{reopenModalLead.id}</h2>
          <p className="text-sm text-[var(--secondary)] mb-6">
            This lead will be moved back to <strong>Processing</strong> status. Choose assignment:
          </p>

          <div className="space-y-3 mb-6">
            {/* Option 1: Last Agent */}
            {reopenModalLead.assignedAgentId && (
              <label className="flex items-center gap-3 cursor-pointer p-3 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-hover)] transition-colors">
                <input
                  type="radio"
                  name="reopenAssignment"
                  checked={reopenAssignmentOption === "lastAgent"}
                  onChange={() => setReopenAssignmentOption("lastAgent")}
                  className="w-4 h-4 accent-[var(--accent)]"
                />
                <div className="flex-1">
                  <p className="font-medium text-[var(--foreground)]">Reassign to last agent</p>
                  <p className="text-sm text-[var(--secondary)]">{reopenModalLead.assignedAgentName}</p>
                </div>
              </label>
            )}

            {/* Option 2: New Agent */}
            {isAdminOrManager && agents.length > 0 && (
              <label className="flex items-start gap-3 cursor-pointer p-3 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-hover)] transition-colors">
                <input
                  type="radio"
                  name="reopenAssignment"
                  checked={reopenAssignmentOption === "newAgent"}
                  onChange={() => setReopenAssignmentOption("newAgent")}
                  className="w-4 h-4 accent-[var(--accent)] mt-1"
                />
                <div className="flex-1">
                  <p className="font-medium text-[var(--foreground)]">Assign to new agent</p>
                  <CustomSelect
                    value={reopenSelectedAgentId ? String(reopenSelectedAgentId) : ""}
                    onChange={(val) => setReopenSelectedAgentId(val ? Number(val) : null)}
                    options={agents.map((agent) => ({
                      value: String(agent.id),
                      label: agent.name,
                    }))}
                    aria-label="Select agent"
                    className="mt-2 w-full"
                  />
                </div>
              </label>
            )}

            {/* Option 3: Pool */}
            <label className="flex items-center gap-3 cursor-pointer p-3 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-hover)] transition-colors">
              <input
                type="radio"
                name="reopenAssignment"
                checked={reopenAssignmentOption === "pool"}
                onChange={() => setReopenAssignmentOption("pool")}
                className="w-4 h-4 accent-[var(--accent)]"
              />
              <div className="flex-1">
                <p className="font-medium text-[var(--foreground)]">Back to lead pool (unassigned)</p>
                <p className="text-sm text-[var(--secondary)]">Any agent can claim this lead</p>
              </div>
            </label>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={closeReopenModal}
              className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmReopen}
              disabled={reopenAssignmentOption === "newAgent" && !reopenSelectedAgentId || reopeningLeadId === reopenModalLead.id}
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-foreground)] hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {reopeningLeadId === reopenModalLead.id ? "Reopening…" : "Reopen Lead"}
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}