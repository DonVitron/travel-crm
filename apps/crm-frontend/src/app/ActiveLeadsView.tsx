"use client";

import { useEffect, useState, useRef } from "react";
import { Search, Filter, ChevronUp, ChevronDown, RefreshCw, Plus, XCircle } from "lucide-react";
import type { AuthUser } from "./LoginForm";
import { useRouter } from "next/navigation";
import { ToastProvider, useToast } from "./components/ToastProvider";
import CustomSelect from "./components/CustomSelect";
import CloseLeadModal from "./components/CloseLeadModal";
import {
  type FlightLocation,
  type AirportRecord,
  type AirportDataset,
  buildLocationOptions,
} from "./components/FlightLocationPicker";

const API_URL = "http://localhost:3001";

function SortIcon({ field, sortField, sortOrder }: { field: string; sortField: string; sortOrder: "ASC" | "DESC" }) {
  if (sortField !== field) return null;
  return sortOrder === "ASC" ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />;
}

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

type ActiveLeadsViewProps = {
  accessToken: string;
  currentUser: AuthUser;
};

export default function ActiveLeadsView({
  accessToken,
  currentUser,
}: ActiveLeadsViewProps) {
  const router = useRouter();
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
  const [sortField, setSortField] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState<"ASC" | "DESC">("DESC");
  const [agents, setAgents] = useState<
    Array<{ id: number; name: string; email: string }>
  >([]);
  const [airportRecords, setAirportRecords] = useState<AirportRecord[]>([]);
  // Close Lead Modal state
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closeLeadId, setCloseLeadId] = useState<number | null>(null);
  const [closeLeadName, setCloseLeadName] = useState("");

  const isAdminOrManager = currentUser?.role === "admin" || currentUser?.isManager === true;

  const editLocationOptions = buildLocationOptions(airportRecords);

  useEffect(() => {
    const cancelledRef = { current: false };
    async function loadAirportDataset() {
      try {
        const response = await fetch("/data/airports.json");
        if (!response.ok) throw new Error("Could not load airport dataset.");
        const data = (await response.json()) as AirportDataset;
        if (!Array.isArray(data.airports)) throw new Error("Invalid airport dataset.");
        if (!cancelledRef.current) setAirportRecords(data.airports);
      } catch {
        // Airport dataset load failed - silently handle
      }
    }
    void loadAirportDataset();
    return () => { cancelledRef.current = true; };
  }, []);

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

  useEffect(() => {
    if (isAdminOrManager) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      fetchAgents();
    }
  }, [accessToken, isAdminOrManager, fetchAgents]);

  const fetchLeads = async (page = 1) => {
    setLeadsLoading(true);
    setLeadsError("");

    const params = new URLSearchParams({
      page: String(page),
      workflowStatus: "new,processing",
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

      if (!cancelledRef.current) {
        setLeads(data.data);
        setCurrentPage(data.page);
        setTotalPages(data.totalPages);
        setTotalLeads(data.total);
      }
    } catch (error) {
      if (!cancelledRef.current) {
        setLeadsError("Failed to load leads. Please try again.");
        showToast({ message: "Error loading leads", type: "error" });
      }
    } finally {
      if (!cancelledRef.current) setLeadsLoading(false);
    }
  };

  const handleCloseLead = (leadId: number, leadName: string) => {
    setCloseLeadId(leadId);
    setCloseLeadName(leadName);
    setShowCloseModal(true);
  };

  const handleCloseSuccess = () => {
    fetchLeads(currentPage);
  };

  const cancelledRef = useRef(false);

  useEffect(() => {
    cancelledRef.current = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchLeads(1);
    return () => { cancelledRef.current = true; };
  }, [searchText, departureDateFilter, agentFilter, sortField, sortOrder, accessToken]);

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "ASC" ? "DESC" : "ASC");
    } else {
      setSortField(field);
      setSortOrder("DESC");
    }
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
      new: "border-amber-500/40 bg-amber-500/10 text-amber-400",
      processing: "border-blue-500/40 bg-blue-500/10 text-blue-400",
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

  return (
    <section className="flex-1 overflow-y-auto p-6 lg:p-8">
      <div className="max-w-full mx-auto">
        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">
              Active Leads
            </h1>
            <p className="mt-1 text-sm text-[var(--secondary)]">
              {totalLeads} lead{totalLeads !== 1 ? "s" : ""} • New & Processing
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.push("/leads/new")}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
            >
              <Plus className="w-4 h-4" />
              Create Lead
            </button>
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
              <p className="mt-3 text-[var(--secondary)]">Loading active leads…</p>
            </div>
          ) : leadsError ? (
            <div className="py-12 text-center text-red-600">{leadsError}</div>
          ) : leads.length === 0 ? (
            <div className="py-12 text-center text-[var(--secondary)]">
              No active leads found.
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
                          Lead ID <SortIcon field="id" sortField={sortField} sortOrder={sortOrder} />
                        </button>
                      </th>
                      <th className="border-b border-[var(--border)] px-4 py-4 font-semibold">
                        <button
                          type="button"
                          onClick={() => handleSort("customerName")}
                          className="flex items-center gap-1 font-semibold text-[var(--foreground)] hover:underline"
                        >
                          Client <SortIcon field="customerName" sortField={sortField} sortOrder={sortOrder} />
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
                          Departure Date <SortIcon field="departureDate" sortField={sortField} sortOrder={sortOrder} />
                        </button>
                      </th>
                      <th className="border-b border-[var(--border)] px-4 py-4 font-semibold">
                        <button
                          type="button"
                          onClick={() => handleSort("createdAt")}
                          className="flex items-center gap-1 font-semibold text-[var(--foreground)] hover:underline"
                        >
                          Created <SortIcon field="createdAt" sortField={sortField} sortOrder={sortOrder} />
                        </button>
                      </th>
                      <th className="border-b border-[var(--border)] px-4 py-4 font-semibold">
                        <button
                          type="button"
                          onClick={() => handleSort("assignedAgentName")}
                          className="flex items-center gap-1 font-semibold text-[var(--foreground)] hover:underline"
                        >
                          Assigned Agent <SortIcon field="assignedAgentName" sortField={sortField} sortOrder={sortOrder} />
                        </button>
                      </th>
                      <th className="border-b border-[var(--border)] px-4 py-4 font-semibold">
                        <button
                          type="button"
                          onClick={() => handleSort("workflowStatus")}
                          className="flex items-center gap-1 font-semibold text-[var(--foreground)] hover:underline"
                        >
                          Status <SortIcon field="workflowStatus" sortField={sortField} sortOrder={sortOrder} />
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
                              <button
                                type="button"
                                onClick={() => handleCloseLead(lead.id, lead.customerName)}
                                className="flex items-center gap-1 rounded-lg bg-[var(--error)]/10 border border-[var(--error)]/30 px-3 py-2 text-xs font-semibold text-[var(--error)] hover:bg-[var(--error)]/20 transition-colors"
                                title="Close Lead"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Close
                              </button>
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

        {/* Close Lead Modal */}
        <CloseLeadModal
          isOpen={showCloseModal}
          onClose={() => setShowCloseModal(false)}
          leadId={closeLeadId ?? 0}
          leadName={closeLeadName}
          accessToken={accessToken}
          onSuccess={handleCloseSuccess}
        />
      </div>
    </section>
  );
}