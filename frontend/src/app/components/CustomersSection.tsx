"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { X, Loader2, UserPlus, Download, Mail, Phone, User, Clock, Trash2, Edit2 } from "lucide-react";
import { useToast } from "./ToastProvider";

const API_URL = "http://localhost:3001";

export type Client = {
  id: number;
  customerId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  createdAt: string;
  leadCount: number;
  activeLeads: number;
  soldLeads: number;
  closedLeads: number;
};

export type ClientLead = {
  id: number;
  originCode: string | null;
  destinationCode: string | null;
  cabinClass: string | null;
  departureDate: string | null;
  returnDate: string | null;
  status: string;
  source: string;
  contactability: string;
  createdAt: string;
  assignedAt: string | null;
  assignedAgentId: number | string | null;
};

export type ClientContact = {
  id: number;
  contactType: "email" | "phone";
  contactValue: string;
  isActive: number;
  createdAt: string;
  createdByName: string | null;
  removedAt: string | null;
  removedByName: string | null;
};

export type ClientNameHistory = {
  id: number;
  previousName: string;
  newName: string;
  changedAt: string;
  changedByName: string | null;
};

export type ClientDetails = Omit<Client, "leadCount"> & {
  leads: ClientLead[];
  leadCount: number;
  activeLeads: number;
  soldLeads: number;
  closedLeads: number;
  contacts: ClientContact[];
  nameHistory: ClientNameHistory[];
};

type CustomerFormData = {
  fullName: string;
  email: string;
  phone: string;
  notes: string;
};

type AuthUser = {
  id: string | number;
  email: string;
  fullName: string;
  role: string;
  isManager?: boolean;
};

type CustomersSectionProps = {
  clients: Client[];
  clientsPage: number;
  clientsTotalPages: number;
  clientsTotal: number;
  clientsSearch: string;
  clientsLoading: boolean;
  clientsError: string;
  setClientsPage: Dispatch<SetStateAction<number>>;
  setClientsSearch: Dispatch<SetStateAction<string>>;
  clientsFilterDateFrom: string;
  clientsFilterDateTo: string;
  clientsFilterLeadBucket: string;
  clientsFilterLeadStatus: string;
  setClientsFilterDateFrom: Dispatch<SetStateAction<string>>;
  setClientsFilterDateTo: Dispatch<SetStateAction<string>>;
  setClientsFilterLeadBucket: Dispatch<SetStateAction<string>>;
  setClientsFilterLeadStatus: Dispatch<SetStateAction<string>>;
  selectedClient: ClientDetails | null;
  setSelectedClient: Dispatch<SetStateAction<ClientDetails | null>>;
  clientDetailsLoading: boolean;
  clientDetailsError: string;
  openClient: (clientId: number) => Promise<void>;
  accessToken: string;
  currentUser: AuthUser | null;
};

export default function CustomersSection({
  clients,
  clientsPage,
  clientsTotalPages,
  clientsTotal,
  clientsSearch,
  clientsLoading,
  clientsError,
  setClientsPage,
  setClientsSearch,
  clientsFilterDateFrom,
  clientsFilterDateTo,
  clientsFilterLeadBucket,
  clientsFilterLeadStatus,
  setClientsFilterDateFrom,
  setClientsFilterDateTo,
  setClientsFilterLeadBucket,
  setClientsFilterLeadStatus,
  selectedClient,
  setSelectedClient,
  clientDetailsLoading,
  clientDetailsError,
  openClient,
  accessToken,
  currentUser,
}: CustomersSectionProps) {
  const { showToast } = useToast();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [formData, setFormData] = useState<CustomerFormData>({
    fullName: "",
    email: "",
    phone: "",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const isAdmin = currentUser?.role === "admin";

  function resetForm() {
    setFormData({ fullName: "", email: "", phone: "", notes: "" });
  }

  function openCreateModal() {
    resetForm();
    setShowCreateModal(true);
  }

  function openEditModal(client: ClientDetails) {
    setFormData({
      fullName: client.fullName,
      email: client.email || "",
      phone: client.phone || "",
      notes: "",
    });
    setShowEditModal(true);
  }

  function closeModals() {
    setShowCreateModal(false);
    setShowEditModal(false);
    resetForm();
  }

  function formatDate(dateString: string | null): string {
    if (!dateString) return "—";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  async function handleExportCsv() {
    setExporting(true);
    try {
      // Build query params for export (same as list)
      const params = new URLSearchParams();
      if (clientsSearch) params.set("search", clientsSearch);
      if (clientsFilterDateFrom) params.set("createdAtFrom", clientsFilterDateFrom);
      if (clientsFilterDateTo) params.set("createdAtTo", clientsFilterDateTo);
      if (clientsFilterLeadBucket) params.set("leadCountBucket", clientsFilterLeadBucket);
      if (clientsFilterLeadStatus) params.set("leadStatus", clientsFilterLeadStatus);
      // Remove pagination to get all results
      params.set("page", "1");
      params.set("pageSize", "10000");

      const response = await fetch(`${API_URL}/clients?${params.toString()}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!response.ok) {
        throw new Error("Failed to fetch customers for export");
      }

      const data = await response.json();
      const customers = data.data || [];

      // Build CSV
      const headers = [
        "Customer ID",
        "Name",
        "Email",
        "Phone",
        "Active Leads",
        "Sold Leads",
        "Closed Leads",
        "Total Leads",
        "Created At",
      ];

      const rows = customers.map((c: Client) => [
        c.customerId || `C-${String(c.id).padStart(4, "0")}`,
        c.fullName,
        c.email || "",
        c.phone || "",
        c.activeLeads || 0,
        c.soldLeads || 0,
        c.closedLeads || 0,
        c.leadCount,
        c.createdAt ? new Date(c.createdAt).toLocaleDateString("en-US") : "",
      ]);

      const csvContent = [headers.join(","), ...rows.map((r: string[]) => r.map((v: string) => `"${String(v).replace(/"/g, '""')}"`).join(","))].join("\n");

      // Download
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `customers-export-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href);

      showToast({ message: "Customers exported to CSV successfully.", type: "success", duration: 3000 });
    } catch (error) {
      showToast({
        message: error instanceof Error ? error.message : "Could not export customers.",
        type: "error",
        duration: 5000,
      });
    } finally {
      setExporting(false);
    }
  }

  async function handleCreate() {
    if (!formData.fullName.trim()) {
      showToast({ message: "Customer name is required.", type: "error", duration: 3000 });
      return;
    }
    if (!formData.email.trim() && !formData.phone.trim()) {
      showToast({ message: "At least email or phone is required.", type: "error", duration: 3000 });
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/clients`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName: formData.fullName.trim(),
          email: formData.email.trim() || null,
          phone: formData.phone.trim() || null,
        }),
      });

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.message || "Could not create customer.");
      }

      showToast({ message: "Customer created successfully.", type: "success", duration: 3000 });
      closeModals();
      window.dispatchEvent(new CustomEvent("customers-refresh"));
    } catch (error) {
      showToast({
        message: error instanceof Error ? error.message : "Could not create customer.",
        type: "error",
        duration: 5000,
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEdit(clientId: number) {
    if (!formData.fullName.trim()) {
      showToast({ message: "Customer name is required.", type: "error", duration: 3000 });
      return;
    }

    setEditSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/clients/${clientId}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName: formData.fullName.trim(),
          email: formData.email.trim() || null,
          phone: formData.phone.trim() || null,
        }),
      });

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.message || "Could not update customer.");
      }

      showToast({ message: "Customer updated successfully.", type: "success", duration: 3000 });
      closeModals();
      window.dispatchEvent(new CustomEvent("customers-refresh"));
      if (selectedClient) {
        await openClient(clientId);
      }
    } catch (error) {
      showToast({
        message: error instanceof Error ? error.message : "Could not update customer.",
        type: "error",
        duration: 5000,
      });
    } finally {
      setEditSubmitting(false);
    }
  }

  async function handleDelete(clientId: number) {
    if (!confirm("Are you sure you want to delete this customer? This action cannot be undone.")) {
      return;
    }

    try {
      const response = await fetch(`${API_URL}/clients/${clientId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.message || "Could not delete customer.");
      }

      showToast({ message: "Customer deleted successfully.", type: "success", duration: 3000 });
      setSelectedClient(null);
      window.dispatchEvent(new CustomEvent("customers-refresh"));
    } catch (error) {
      showToast({
        message: error instanceof Error ? error.message : "Could not delete customer.",
        type: "error",
        duration: 5000,
      });
    }
  }

  return (
    <section className="mt-8 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6">
      {selectedClient ? (
        <>
          <div className="mb-5 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setSelectedClient(null)}
              className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm text-[var(--secondary)] hover:bg-[var(--surface-hover)]"
            >
              ← Back to customers
            </button>
            <div className="flex gap-2">
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => openEditModal(selectedClient)}
                    className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(selectedClient.id)}
                    className="rounded-lg border border-[var(--error)] px-3 py-2 text-sm text-[var(--error)] hover:bg-[var(--error)]/10"
                  >
                    Delete
                  </button>
                </>
              )}
            </div>
          </div>

          <h3 className="text-xl font-semibold text-[var(--foreground)]">
            {selectedClient.fullName}
          </h3>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <p className="text-sm text-[var(--secondary)]">
              Customer ID: <span className="font-mono font-medium text-[var(--foreground)]">{selectedClient.customerId || `C-${String(selectedClient.id).padStart(4, '0')}`}</span>
            </p>
            <p className="text-sm text-[var(--secondary)]">
              Email: {selectedClient.email || "—"}
            </p>
            <p className="text-sm text-[var(--secondary)]">
              Phone: {selectedClient.phone || "—"}
            </p>
            <p className="text-sm text-[var(--secondary)]">
              Active: <span className="text-[var(--success)] font-medium">{selectedClient.activeLeads || 0}</span>
            </p>
            <p className="text-sm text-[var(--secondary)]">
              Sold: <span className="text-[var(--accent)] font-medium">{selectedClient.soldLeads || 0}</span>
            </p>
            <p className="text-sm text-[var(--secondary)]">
              Closed: <span className="text-[var(--error)] font-medium">{selectedClient.closedLeads || 0}</span>
            </p>
            <p className="text-sm text-[var(--secondary)]">
              Total leads: <span className="font-medium">{selectedClient.leadCount}</span>
            </p>
          </div>

          {/* Contact History */}
          {(selectedClient.contacts && selectedClient.contacts.length > 0) && (
            <div className="mt-8">
              <h4 className="text-lg font-semibold text-[var(--foreground)] flex items-center gap-2">
                <Mail className="h-4 w-4 text-[var(--accent)]" />
                Contact History
              </h4>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[var(--secondary)]">
                      <th className="py-2 pr-4">Type</th>
                      <th className="py-2 pr-4">Value</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 pr-4">Added</th>
                      <th className="py-2 pr-4">Added By</th>
                      <th className="py-2 pr-4">Removed</th>
                      <th className="py-2">Removed By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedClient.contacts.map((contact) => (
                      <tr key={contact.id} className="border-b border-[var(--border)] last:border-0">
                        <td className="py-3 pr-4">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${
                            contact.contactType === "email"
                              ? "bg-[var(--accent)]/10 text-[var(--accent)]"
                              : "bg-[var(--success)]/10 text-[var(--success)]"
                          }`}>
                            {contact.contactType === "email" ? <Mail className="h-3 w-3" /> : <Phone className="h-3 w-3" />}
                            {contact.contactType.charAt(0).toUpperCase() + contact.contactType.slice(1)}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-[var(--foreground)] font-mono text-sm">{contact.contactValue}</td>
                        <td className="py-3 pr-4">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${
                            contact.isActive
                              ? "bg-[var(--success)]/10 text-[var(--success)]"
                              : "bg-[var(--secondary)]/10 text-[var(--secondary)]"
                          }`}>
                            {contact.isActive ? "Active" : "Removed"}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-[var(--secondary)] text-sm">{formatDate(contact.createdAt)}</td>
                        <td className="py-3 pr-4 text-[var(--secondary)] text-sm">{contact.createdByName || "—"}</td>
                        <td className="py-3 pr-4 text-[var(--secondary)] text-sm">{contact.removedAt ? formatDate(contact.removedAt) : "—"}</td>
                        <td className="py-3 text-[var(--secondary)] text-sm">{contact.removedByName || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Name Change History */}
          {(selectedClient.nameHistory && selectedClient.nameHistory.length > 0) && (
            <div className="mt-8">
              <h4 className="text-lg font-semibold text-[var(--foreground)] flex items-center gap-2">
                <User className="h-4 w-4 text-[var(--accent)]" />
                Name Change History
              </h4>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[var(--secondary)]">
                      <th className="py-2 pr-4">Previous Name</th>
                      <th className="py-2 pr-4">New Name</th>
                      <th className="py-2 pr-4">Changed</th>
                      <th className="py-2">Changed By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedClient.nameHistory.map((history) => (
                      <tr key={history.id} className="border-b border-[var(--border)] last:border-0">
                        <td className="py-3 pr-4 text-[var(--foreground)]">{history.previousName}</td>
                        <td className="py-3 pr-4 text-[var(--foreground)] font-medium">{history.newName}</td>
                        <td className="py-3 pr-4 text-[var(--secondary)] text-sm">{formatDate(history.changedAt)}</td>
                        <td className="py-3 text-[var(--secondary)] text-sm">{history.changedByName || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <h4 className="mt-8 text-lg font-semibold text-[var(--foreground)]">Travel requests</h4>

          {selectedClient.leads.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--secondary)]">
              No travel requests found for this customer.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[var(--secondary)]">
                    <th className="py-3 pr-4">Lead</th>
                    <th className="py-3 pr-4">Route</th>
                    <th className="py-3 pr-4">Cabin</th>
                    <th className="py-3 pr-4">Departure</th>
                    <th className="py-3 pr-4">Return</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 pr-4">Source</th>
                    <th className="py-3">Contactability</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedClient.leads.map((lead) => (
                    <tr
                      key={lead.id}
                      className="border-b border-[var(--border)] last:border-0"
                    >
                      <td className="py-3 pr-4 text-[var(--foreground)]">#{lead.id}</td>
                      <td className="py-3 pr-4 text-[var(--foreground)]">
                        {lead.originCode || "—"} →{" "}
                        {lead.destinationCode || "—"}
                      </td>
                      <td className="py-3 pr-4 text-[var(--foreground)]">
                        {lead.cabinClass?.replaceAll("_", " ") || "—"}
                      </td>
                      <td className="py-3 pr-4 text-[var(--foreground)]">
                        {lead.departureDate?.slice(0, 10) || "—"}
                      </td>
                      <td className="py-3 pr-4 text-[var(--foreground)]">
                        {lead.returnDate?.slice(0, 10) || "One-way"}
                      </td>
                      <td className="py-3 pr-4 text-[var(--foreground)]">{lead.status}</td>
                      <td className="py-3 pr-4 text-[var(--foreground)]">{lead.source}</td>
                      <td className="py-3 text-[var(--foreground)]">{lead.contactability}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-xl font-semibold text-[var(--foreground)]">Customers</h3>
              <p className="mt-1 text-sm text-[var(--secondary)]">
                Search customers and review their linked travel requests.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {isAdmin && (
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={exporting}
                  className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--background)] px-4 py-2 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface-hover)] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Download className="h-4 w-4" />
                  {exporting ? "Exporting…" : "Export CSV"}
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--background)] hover:bg-[var(--accent)]/90"
                >
                  <UserPlus className="h-4 w-4" />
                  Create Customer
                </button>
              )}
            </div>
          </div>

          <input
            type="search"
            aria-label="Search customers"
            placeholder="Search name, email, or phone..."
            value={clientsSearch}
            onChange={(event) => {
              setClientsPage(1);
              setClientsSearch(event.target.value);
            }}
            className="mt-5 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] sm:max-w-md outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
          />

          {/* Filters */}
          <div className="mt-4 flex flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <label className="text-xs text-[var(--secondary)]">Created from:</label>
              <input
                type="date"
                value={clientsFilterDateFrom}
                onChange={(e) => {
                  setClientsPage(1);
                  setClientsFilterDateFrom(e.target.value);
                }}
                className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 py-1.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-[var(--secondary)]">to:</label>
              <input
                type="date"
                value={clientsFilterDateTo}
                onChange={(e) => {
                  setClientsPage(1);
                  setClientsFilterDateTo(e.target.value);
                }}
                className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 py-1.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-[var(--secondary)]">Leads:</label>
              <select
                value={clientsFilterLeadBucket}
                onChange={(e) => {
                  setClientsPage(1);
                  setClientsFilterLeadBucket(e.target.value);
                }}
                className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 py-1.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
              >
                <option value="">All</option>
                <option value="0">0</option>
                <option value="1-5">1-5</option>
                <option value="6-20">6-20</option>
                <option value="21+">21+</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-[var(--secondary)]">Status:</label>
              <select
                value={clientsFilterLeadStatus}
                onChange={(e) => {
                  setClientsPage(1);
                  setClientsFilterLeadStatus(e.target.value);
                }}
                className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 py-1.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
              >
                <option value="">All</option>
                <option value="active">Active</option>
                <option value="sold">Sold</option>
                <option value="closed">Closed</option>
              </select>
            </div>
            {(clientsFilterDateFrom || clientsFilterDateTo || clientsFilterLeadBucket || clientsFilterLeadStatus) && (
              <button
                type="button"
                onClick={() => {
                  setClientsPage(1);
                  setClientsFilterDateFrom("");
                  setClientsFilterDateTo("");
                  setClientsFilterLeadBucket("");
                  setClientsFilterLeadStatus("");
                }}
                className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--secondary)] hover:bg-[var(--surface-hover)]"
              >
                Clear Filters
              </button>
            )}
          </div>

          {clientsLoading && (
            <p className="py-6 text-sm text-[var(--secondary)]">
              Loading customers…
            </p>
          )}

          {clientsError && (
            <p role="alert" className="py-6 text-sm text-[var(--error)]">
              {clientsError}
            </p>
          )}

          {!clientsLoading && !clientsError && (
            <>
              <p className="mt-4 text-sm text-[var(--secondary)]">
                {clientsTotal} customer{clientsTotal === 1 ? "" : "s"} found
              </p>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[800px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[var(--secondary)]">
                      <th className="py-3 pr-4">Customer ID</th>
                      <th className="py-3 pr-4">Name</th>
                      <th className="py-3 pr-4">Email</th>
                      <th className="py-3 pr-4">Phone</th>
                      <th className="py-3 pr-4">Active</th>
                      <th className="py-3 pr-4">Sold</th>
                      <th className="py-3 pr-4">Closed</th>
                      <th className="py-3 pr-4">Total</th>
                      <th className="py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clients.map((client) => (
                      <tr
                        key={client.id}
                        className="border-b border-[var(--border)] last:border-0"
                      >
                        <td className="py-4 pr-4 font-mono text-sm text-[var(--secondary)]">
                          {client.customerId || `C-${String(client.id).padStart(4, '0')}`}
                        </td>
                        <td className="py-4 pr-4 font-medium text-[var(--foreground)]">
                          {client.fullName}
                        </td>
                        <td className="py-4 pr-4 text-[var(--secondary)]">
                          {client.email || "—"}
                        </td>
                        <td className="py-4 pr-4 text-[var(--secondary)]">
                          {client.phone || "—"}
                        </td>
                        <td className="py-4 pr-4 text-[var(--success)] font-medium">{client.activeLeads || 0}</td>
                        <td className="py-4 pr-4 text-[var(--accent)] font-medium">{client.soldLeads || 0}</td>
                        <td className="py-4 pr-4 text-[var(--error)] font-medium">{client.closedLeads || 0}</td>
                        <td className="py-4 pr-4 text-[var(--secondary)] font-medium">{client.leadCount}</td>
                        <td className="py-4">
                          <button
                            type="button"
                            onClick={() => void openClient(client.id)}
                            className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {clients.length === 0 && (
                  <p className="py-8 text-center text-sm text-[var(--secondary)]">
                    No customers match your search.
                  </p>
                )}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-4">
                <p className="text-sm text-[var(--secondary)]">
                  Page {clientsPage} of {Math.max(clientsTotalPages, 1)}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={clientsPage <= 1}
                    onClick={() =>
                      setClientsPage((page) => Math.max(1, page - 1))
                    }
                    className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm text-[var(--foreground)] disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={
                      clientsPage >= clientsTotalPages ||
                      clientsTotalPages === 0
                    }
                    onClick={() => setClientsPage((page) => page + 1)}
                    className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm text-[var(--foreground)] disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}

          {clientDetailsLoading && (
            <p role="status" className="mt-4 text-sm text-[var(--secondary)]">
              Loading customer details…
            </p>
          )}

          {clientDetailsError && (
            <p role="alert" className="mt-4 text-sm text-[var(--error)]">
              {clientDetailsError}
            </p>
          )}
        </>
      )}

      {/* Create Customer Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-lg font-semibold text-[var(--foreground)]">Create Customer</h4>
              <button
                type="button"
                onClick={closeModals}
                className="rounded-lg p-1 text-[var(--secondary)] hover:bg-[var(--surface-hover)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={(e) => { e.preventDefault(); handleCreate(); }}>
              <div className="mb-4">
                <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">Full Name *</label>
                <input
                  type="text"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
                  placeholder="Enter full name"
                  required
                  autoFocus
                />
              </div>

              <div className="mb-4">
                <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
                  placeholder="Enter email address"
                />
              </div>

              <div className="mb-4">
                <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">Phone</label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
                  placeholder="Enter phone number"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeModals}
                  className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-2 rounded-lg bg-[var(--foreground)] px-4 py-2 text-sm font-semibold text-[var(--background)] hover:bg-[var(--foreground)]/90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating…
                    </>
                  ) : (
                    "Create Customer"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Customer Modal */}
      {showEditModal && selectedClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-lg font-semibold text-[var(--foreground)]">Edit Customer</h4>
              <button
                type="button"
                onClick={closeModals}
                className="rounded-lg p-1 text-[var(--secondary)] hover:bg-[var(--surface-hover)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={(e) => { e.preventDefault(); handleEdit(selectedClient.id); }}>
              <div className="mb-4">
                <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">Full Name *</label>
                <input
                  type="text"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
                  placeholder="Enter full name"
                  required
                  autoFocus
                />
              </div>

              <div className="mb-4">
                <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
                  placeholder="Enter email address"
                />
              </div>

              <div className="mb-4">
                <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">Phone</label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
                  placeholder="Enter phone number"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeModals}
                  className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="flex items-center gap-2 rounded-lg bg-[var(--foreground)] px-4 py-2 text-sm font-semibold text-[var(--background)] hover:bg-[var(--foreground)]/90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {editSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    "Save Changes"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}