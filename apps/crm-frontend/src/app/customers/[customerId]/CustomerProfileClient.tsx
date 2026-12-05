"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, ArrowLeft, Phone, Mail, Calendar, MapPin, User, Building2, X, ChevronDown, ChevronUp } from "lucide-react";
import type { AuthUser } from "../../LoginForm";
import BackendStatus from "../../BackendStatus";
import { ToastProvider } from "../../components/ToastProvider";
import { useToast } from "../../components/ToastProvider";

const API_URL = "http://localhost:3001";

type ClientLead = {
  id: number;
  originCode: string | null;
  destinationCode: string | null;
  cabinClass: string | null;
  departureDate: string | null;
  returnDate: string | null;
  workflowStatus: "new" | "processing" | "sold" | "closed";
  source: string;
  contactability: string;
  createdAt: string;
  assignedAt: string | null;
  assignedAgentId: number | string | null;
};

type ClientContact = {
  id: number;
  contactType: "email" | "phone";
  contactValue: string;
  normalizedValue: string;
  isActive: boolean;
  createdBy: number | null;
  createdAt: string;
  removedBy: number | null;
  removedAt: string | null;
};

type NameHistory = {
  id: number;
  clientId: number;
  previousName: string;
  newName: string;
  changedBy: number | null;
  changedAt: string;
};

type ClientDetails = {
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
  leads: ClientLead[];
  contacts: ClientContact[];
  nameHistory: NameHistory[];
};

const sectionRoutes = {
  Dashboard: "/",
  Leads: "/leads",
  "Lead Pool": "/lead-pool",
  Customers: "/customers",
  Users: "/users",
  Settings: "/settings",
  Airlines: "/airlines",
};

function CrmSidebar({ activeSection, currentUser, onNavigate }: { activeSection: string; currentUser: AuthUser; onNavigate: (section: string) => void }) {
  return (
    <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-[var(--border)] lg:bg-[var(--surface)]">
      <div className="flex h-16 items-center justify-center border-b border-[var(--border)]">
        <h1 className="text-xl font-bold text-[var(--accent)]">Travel CRM</h1>
      </div>
      <nav className="flex-1 overflow-y-auto p-4 space-y-1">
        {Object.entries(sectionRoutes).map(([section, href]) => (
          <button
            key={section}
            type="button"
            onClick={() => onNavigate(section)}
            className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
              activeSection === section
                ? "bg-[var(--accent)]/10 text-[var(--accent)]"
                : "text-[var(--secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
            }`}
          >
            {section === "Dashboard" && <Home className="h-5 w-5" />}
            {section === "Leads" && <FileText className="h-5 w-5" />}
            {section === "Lead Pool" && <FileText className="h-5 w-5" />}
            {section === "Customers" && <Users className="h-5 w-5" />}
            {section === "Users" && <Users className="h-5 w-5" />}
            {section === "Settings" && <Settings className="h-5 w-5" />}
            {section === "Airlines" && <Plane className="h-5 w-5" />}
            {section}
          </button>
        ))}
      </nav>
      <div className="border-t border-[var(--border)] p-4">
        <div className="flex items-center gap-3 text-sm text-[var(--secondary)]">
          <User className="h-5 w-5" />
          <div>
            <p className="font-medium text-[var(--foreground)]">{currentUser.fullName}</p>
            <p className="capitalize">{currentUser.role}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}

import { Home, FileText, Users, Settings, Plane } from "lucide-react";

interface CustomerProfileClientProps {
  params: Promise<{ customerId: string }>;
}

export default function CustomerProfileClient({ params }: CustomerProfileClientProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [client, setClient] = useState<ClientDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeSection, setActiveSection] = useState("Customers");
  const [showContacts, setShowContacts] = useState(true);
  const [showNameHistory, setShowNameHistory] = useState(false);

  const resolvedParams = useParams<{ customerId: string }>();
  const customerId = resolvedParams.customerId;

  useEffect(() => {
    const token = sessionStorage.getItem("accessToken");
    const storedUser = sessionStorage.getItem("currentUser");

    if (!token || !storedUser) {
      router.replace("/");
      return;
    }

    try {
      const user = JSON.parse(storedUser) as AuthUser;
      setAccessToken(token);
      setCurrentUser(user);
      setCheckingSession(false);
    } catch {
      router.replace("/");
    }
  }, [router]);

  useEffect(() => {
    if (!accessToken || !customerId) return;

    let cancelled = false;

    async function fetchClient() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`${API_URL}/clients/${customerId}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: "no-store",
        });

        if (!response.ok) {
          if (response.status === 404) throw new Error("Customer not found");
          throw new Error("Failed to load customer");
        }

        const result = await response.json();
        if (!cancelled) setClient(result.data);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load customer");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void fetchClient();
    return () => { cancelled = true; };
  }, [accessToken, customerId]);

  function formatDate(dateStr: string | null): string {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }

  function getStatusColor(status: string): string {
    switch (status) {
      case "new": return "bg-blue-500/20 text-blue-600 border-blue-500/30";
      case "processing": return "bg-amber-500/20 text-amber-600 border-amber-500/30";
      case "sold": return "bg-emerald-500/20 text-emerald-600 border-emerald-500/30";
      case "closed": return "bg-slate-500/20 text-slate-600 border-slate-500/30";
      default: return "bg-[var(--surface-hover)] text-[var(--secondary)] border-[var(--border)]";
    }
  }

  if (checkingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--accent)]" />
      </div>
    );
  }

  if (!accessToken || !currentUser) {
    return null;
  }

  return (
    <ToastProvider>
      <div className="min-h-screen flex">
        <CrmSidebar activeSection={activeSection} currentUser={currentUser} onNavigate={setActiveSection} />

        <main className="flex-1 overflow-auto">
          <BackendStatus />

        <div className="p-6 lg:p-8 space-y-6">
          {/* Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <button
                type="button"
                onClick={() => router.back()}
                className="mb-4 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[var(--secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)] lg:hidden"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <h1 className="text-2xl font-bold text-[var(--foreground)]">{client?.fullName || "Loading…"}</h1>
              <p className="mt-1 text-sm text-[var(--secondary)]">Customer ID: {client?.customerId || "—"}</p>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href={`/customers/${customerId}/edit`}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
              >
                Edit Customer
              </Link>
            </div>
          </div>

          {/* Stats Cards */}
          {client && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
                <p className="text-sm text-[var(--secondary)]">Total Leads</p>
                <p className="mt-1 text-3xl font-bold text-[var(--foreground)]">{client.leadCount}</p>
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
                <p className="text-sm text-[var(--secondary)]">Active</p>
                <p className="mt-1 text-3xl font-bold text-blue-600">{client.activeLeads}</p>
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
                <p className="text-sm text-[var(--secondary)]">Sold</p>
                <p className="mt-1 text-3xl font-bold text-emerald-600">{client.soldLeads}</p>
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
                <p className="text-sm text-[var(--secondary)]">Closed</p>
                <p className="mt-1 text-3xl font-bold text-slate-600">{client.closedLeads}</p>
              </div>
            </div>
          )}

          {/* Contact Info */}
          {client && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <h2 className="text-lg font-semibold text-[var(--foreground)]">Contact Information</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div className="flex items-center gap-3">
                  <Mail className="h-5 w-5 text-[var(--secondary)]" />
                  <div>
                    <p className="text-xs text-[var(--secondary)]">Email</p>
                    <p className="text-[var(--foreground)]">{client.email || "—"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="h-5 w-5 text-[var(--secondary)]" />
                  <div>
                    <p className="text-xs text-[var(--secondary)]">Phone</p>
                    <p className="text-[var(--foreground)]">{client.phone || "—"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Calendar className="h-5 w-5 text-[var(--secondary)]" />
                  <div>
                    <p className="text-xs text-[var(--secondary)]">Created</p>
                    <p className="text-[var(--foreground)]">{formatDate(client.createdAt)}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Leads Table */}
          {client && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
              <div className="border-b border-[var(--border)] p-4">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">Leads ({client.leads.length})</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[var(--secondary)] bg-[var(--surface-hover)]">
                      <th className="px-4 py-3">Lead ID</th>
                      <th className="px-4 py-3">Itinerary</th>
                      <th className="px-4 py-3">Departure</th>
                      <th className="px-4 py-3">Return</th>
                      <th className="px-4 py-3">Cabin</th>
                      <th className="px-4 py-3">Source</th>
                      <th className="px-4 py-3">Contactability</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Assigned</th>
                      <th className="px-4 py-3">Created</th>
                      <th className="px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {client.leads.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="px-4 py-8 text-center text-[var(--secondary)]">
                          No leads for this customer.
                        </td>
                      </tr>
                    ) : (
                      client.leads.map((lead) => (
                        <tr key={lead.id} className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--surface-hover)]">
                          <td className="px-4 py-3 font-mono text-[var(--foreground)]">
                            <Link href={`/leads/${lead.id}`} className="hover:text-[var(--accent)] underline">
                              #{lead.id}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-[var(--foreground)]">
                            {lead.originCode && lead.destinationCode && (
                              <>
                                {lead.originCode} → {lead.destinationCode}
                              </>
                            )}
                          </td>
                          <td className="px-4 py-3 text-[var(--secondary)]">{formatDate(lead.departureDate)}</td>
                          <td className="px-4 py-3 text-[var(--secondary)]">{formatDate(lead.returnDate)}</td>
                          <td className="px-4 py-3 text-[var(--foreground)]">{lead.cabinClass || "—"}</td>
                          <td className="px-4 py-3 text-[var(--secondary)]">{lead.source}</td>
                          <td className="px-4 py-3 text-[var(--secondary)]">{lead.contactability}</td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center rounded-full border px-2 py-1 text-xs font-semibold capitalize ${getStatusColor(lead.workflowStatus)}`}>
                              {lead.workflowStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-[var(--secondary)]">{lead.assignedAt ? formatDate(lead.assignedAt) : "—"}</td>
                          <td className="px-4 py-3 text-[var(--secondary)]">{formatDate(lead.createdAt)}</td>
                          <td className="px-4 py-3">
                            <Link
                              href={`/leads/${lead.id}`}
                              className="text-sm text-[var(--accent)] hover:underline"
                            >
                              View
                            </Link>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Contacts Section */}
          {client && showContacts && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
              <div className="border-b border-[var(--border)] p-4">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">Contact History ({client.contacts.length})</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[var(--secondary)] bg-[var(--surface-hover)]">
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Value</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Created By</th>
                      <th className="px-4 py-3">Created At</th>
                      <th className="px-4 py-3">Removed By</th>
                      <th className="px-4 py-3">Removed At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {client.contacts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-[var(--secondary)]">
                          No contact history.
                        </td>
                      </tr>
                    ) : (
                      client.contacts.map((contact) => (
                        <tr key={contact.id} className="border-b border-[var(--border)] last:border-0">
                          <td className="px-4 py-3">
                            <span className={`inline-flex rounded-full border px-2 py-1 text-xs font-semibold ${
                              contact.contactType === "email" ? "bg-blue-500/10 text-blue-600 border-blue-500/20" : "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                            }`}>
                              {contact.contactType}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-[var(--foreground)]">{contact.contactValue}</td>
                          <td className="px-4 py-3">
                            <span className={contact.isActive ? "text-emerald-600" : "text-slate-500"}>
                              {contact.isActive ? "Active" : "Removed"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-[var(--secondary)]">{contact.createdBy || "—"}</td>
                          <td className="px-4 py-3 text-[var(--secondary)]">{formatDate(contact.createdAt)}</td>
                          <td className="px-4 py-3 text-[var(--secondary)]">{contact.removedBy || "—"}</td>
                          <td className="px-4 py-3 text-[var(--secondary)]">{contact.removedAt ? formatDate(contact.removedAt) : "—"}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Name History Section */}
          {client && showNameHistory && client.nameHistory.length > 0 && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
              <div className="border-b border-[var(--border)] p-4">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">Name History ({client.nameHistory.length})</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[var(--secondary)] bg-[var(--surface-hover)]">
                      <th className="px-4 py-3">Previous Name</th>
                      <th className="px-4 py-3">New Name</th>
                      <th className="px-4 py-3">Changed By</th>
                      <th className="px-4 py-3">Changed At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {client.nameHistory.map((history) => (
                      <tr key={history.id} className="border-b border-[var(--border)] last:border-0">
                        <td className="px-4 py-3 text-[var(--secondary)]">{history.previousName}</td>
                        <td className="px-4 py-3 text-[var(--foreground)]">{history.newName}</td>
                        <td className="px-4 py-3 text-[var(--secondary)]">{history.changedBy || "—"}</td>
                        <td className="px-4 py-3 text-[var(--secondary)]">{formatDate(history.changedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {client && client.nameHistory.length === 0 && !showNameHistory && (
            <p className="text-center text-[var(--secondary)]">No name history available.</p>
          )}

          {!showContacts && !showNameHistory && (
            <div className="flex justify-center gap-4 py-8">
              <button
                type="button"
                onClick={() => setShowContacts(true)}
                className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
              >
                Show Contacts
              </button>
              <button
                type="button"
                onClick={() => setShowNameHistory(true)}
                className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
              >
                Show Name History
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
    </ToastProvider>
  );
}