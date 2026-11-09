"use client";

import { useEffect, useState } from "react";
import { Moon, Sun, UserRound, LogOut } from "lucide-react";
import { usePathname } from "next/navigation";
import LeadPool from "./LeadPool";
import type { AuthUser } from "./LoginForm";
import UsersManagement from "./UsersManagement";
import CrmSidebar, { sectionRoutes } from "./components/CrmSidebar";
import AirlinesSettings from "./components/AirlinesSettings";
import { useTheme } from "./ThemeProvider";
import LeadsSection, {
  type Lead,
  type LeadCustomer,
  type FlightOption,
} from "./components/LeadsSection";
import CustomersSection, {
  type Client,
  type ClientDetails,
} from "./components/CustomersSection";
import {
  type FlightLocation,
  type AirportRecord,
  type AirportDataset,
  buildLocationOptions,
} from "./components/FlightLocationPicker";

const stats = [
  { label: "Total Leads", value: "128", note: "Sample overview" },
];

type LeadsResponse = {
  data: Lead[];
  count: number;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

type ClientsResponse = {
  data: Client[];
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

const API_URL = "http://localhost:3001";

type CrmDashboardProps = {
  accessToken: string;
  currentUser: AuthUser;
  onLogout: () => void;
  initialSection?: string;
  initialLeadId?: number;
};

export default function CrmDashboard({
  accessToken,
  currentUser,
  onLogout,
  initialSection,
  initialLeadId,
}: CrmDashboardProps) {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();

  const [leads, setLeads] = useState<Lead[]>([]);

  const [clients, setClients] = useState<Client[]>([]);
  const [clientsPage, setClientsPage] = useState(1);
  const [clientsTotalPages, setClientsTotalPages] = useState(0);
  const [clientsTotal, setClientsTotal] = useState(0);
  const [clientsSearch, setClientsSearch] = useState("");
  const [clientsLoading, setClientsLoading] = useState(false);
  const [clientsError, setClientsError] = useState("");
  const [selectedClient, setSelectedClient] =
    useState<ClientDetails | null>(null);
  const [clientDetailsLoading, setClientDetailsLoading] = useState(false);
  const [clientDetailsError, setClientDetailsError] = useState("");
  const [activeSection, setActiveSection] = useState(
    initialSection ?? "Dashboard"
  );

  useEffect(() => {
    const section = Object.entries(sectionRoutes).find(
      ([, route]) => route === pathname
    )?.[0];

    if (section) {
      setActiveSection(section);
    } else if (pathname.startsWith("/leads/")) {
      setActiveSection("Leads");
    }
  }, [pathname]);

  useEffect(() => {
    if (initialLeadId !== undefined) {
      void loadLeadWorkspace(initialLeadId);
    }
  }, [initialLeadId, accessToken]);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [flightOptions, setFlightOptions] = useState<FlightOption[]>([]);
  const [flightOptionsLoading, setFlightOptionsLoading] = useState(false);
  const [flightOptionsError, setFlightOptionsError] = useState("");
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [leadCustomer, setLeadCustomer] =
  useState<LeadCustomer | null>(null);
  const [leadCustomerLoading, setLeadCustomerLoading] = useState(false);
  const [leadCustomerError, setLeadCustomerError] = useState("");
  const [newCustomerEmail, setNewCustomerEmail] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [pendingCustomerEmails, setPendingCustomerEmails] = useState<string[]>([]);
  const [pendingCustomerPhones, setPendingCustomerPhones] = useState<string[]>([]);
  const [removedContactIds, setRemovedContactIds] = useState<number[]>([]);
  const [editCustomerName, setEditCustomerName] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const [editAdults, setEditAdults] = useState(1);
  const [editChildren, setEditChildren] = useState(0);
  const [editInfants, setEditInfants] = useState(0);
  const [editCabinClass, setEditCabinClass] = useState("business");

  const [editFlightSegments, setEditFlightSegments] = useState<
    EditableFlightSegment[]
  >([{ ...EMPTY_FLIGHT_SEGMENT }]);

  const [airportRecords, setAirportRecords] = useState<AirportRecord[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function loadAirportDataset() {
      try {
        const response = await fetch("/data/airports.json");

        if (!response.ok) {
          throw new Error("Could not load airport dataset.");
        }

        const data = (await response.json()) as AirportDataset;

        if (!Array.isArray(data.airports)) {
          throw new Error("Invalid airport dataset.");
        }

        if (!cancelled) {
          setAirportRecords(data.airports);
        }
      } catch (error) {
        console.error("Airport dataset error:", error);
      }
    }

    void loadAirportDataset();

    return () => {
      cancelled = true;
    };
  }, []);

  const editLocationOptions = buildLocationOptions(airportRecords);

  const [savingLead, setSavingLead] = useState(false);
  const [editMessage, setEditMessage] = useState("");
  const [editError, setEditError] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [leadsLoading, setLeadsLoading] = useState(true);
  const [leadsError, setLeadsError] = useState(false);
  const [leadsRefreshKey, setLeadsRefreshKey] = useState(0);
  const [totalLeads, setTotalLeads] = useState<number | null>(null);
  const [totalLeadsError, setTotalLeadsError] = useState(false);
  const [updatingLeadId, setUpdatingLeadId] = useState<number | null>(null);
  const [statusUpdateMessage, setStatusUpdateMessage] = useState("");
  const [statusUpdateError, setStatusUpdateError] = useState(false);

  async function updateLeadStatus(leadId: number, status: Lead["status"]) {
    setUpdatingLeadId(leadId);
    setStatusUpdateMessage("");
    setStatusUpdateError(false);

    try {
      const response = await fetch(`${API_URL}/leads/${leadId}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });

      if (!response.ok) {
        throw new Error("Status update failed");
      }

      setStatusUpdateMessage(`Lead #${leadId} updated to ${status}.`);
      setLeadsRefreshKey((key) => key + 1);
    } catch {
      setStatusUpdateError(true);
      setStatusUpdateMessage(
        `Couldn't update lead #${leadId}. Please try again.`
      );
    } finally {
      setUpdatingLeadId(null);
    }
  }

  async function loadLeadCustomer(leadId: number) {
    setLeadCustomerLoading(true);
    setLeadCustomerError("");
    setLeadCustomer(null);
    setRemovedContactIds([]);
    setNewCustomerEmail("");
    setNewCustomerPhone("");
    setPendingCustomerEmails([]);
    setPendingCustomerPhones([]);

    try {
      const response = await fetch(
        `${API_URL}/clients/from-lead/${leadId}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          cache: "no-store",
        }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.message || "Could not load customer information."
        );
      }

      setLeadCustomer(result.data);
    } catch (error) {
      setLeadCustomerError(
        error instanceof Error
          ? error.message
          : "Could not load customer information."
      );
    } finally {
      setLeadCustomerLoading(false);
    }
  }

  async function loadFlightOptions(leadId: number) {
    setFlightOptionsLoading(true);
    setFlightOptionsError("");
    setFlightOptions([]);

    try {
      const response = await fetch(
        `${API_URL}/leads/${leadId}/flight-options`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          cache: "no-store",
        }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.message || "Could not load Flight Options."
        );
      }

      setFlightOptions(result.data ?? []);
    } catch (error) {
      setFlightOptionsError(
        error instanceof Error
          ? error.message
          : "Could not load Flight Options."
      );
    } finally {
      setFlightOptionsLoading(false);
    }
  }

  async function saveFlightOption(
    leadId: number,
    body: {
      jsonText: string;
      adultNetPrice: number;
      adultSellingPrice: number;
    },
    optionId?: number
  ) {
    const url = optionId
      ? `${API_URL}/leads/${leadId}/flight-options/${optionId}`
      : `${API_URL}/leads/${leadId}/flight-options`;

    const response = await fetch(url, {
      method: optionId ? "PATCH" : "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const result = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(
        result?.message || "Could not save Flight Option."
      );
    }

    await loadFlightOptions(leadId);
  }

  async function sendFlightOptionQuote(
    leadId: number,
    optionId: number,
    recipientEmail: string,
  ) {
    const response = await fetch(
      `${API_URL}/leads/${leadId}/flight-options/${optionId}/send-quote`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ recipientEmail }),
      },
    );

    const result = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(
        result?.message || "Could not send the flight quote.",
      );
    }

    return result;
  }

  async function loadLeadWorkspace(leadId: number) {
    setSelectedLead(null);
    setLeadCustomer(null);
    setEditingLead(null);
    setLeadCustomerError("");
    setEditMessage("");
    setEditError(false);

    try {
      const response = await fetch(`${API_URL}/leads/${leadId}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.data) {
        throw new Error(result?.message || "Could not load this Lead.");
      }

      const lead = result.data as Lead;

      setSelectedLead(lead);
      setEditCustomerName(lead.customerName);
      setEditNotes(lead.notes ?? "");

      await loadLeadCustomer(leadId);
      await loadFlightOptions(leadId);
    } catch (error) {
      setLeadCustomerError(
        error instanceof Error ? error.message : "Could not load this Lead."
      );
    }
  }

  async function openLeadEditor(leadId: number) {
    setEditMessage("");
    setEditError(false);

    try {
      const response = await fetch(`${API_URL}/leads/${leadId}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.data) {
        throw new Error(
          result?.message || "Could not load Lead details for editing."
        );
      }

      const lead = result.data as Lead;

      setEditingLead(lead);
      setEditCustomerName(lead.customerName);
      setEditNotes(lead.notes ?? "");

      setPendingCustomerEmails([]);
      setPendingCustomerPhones([]);
      setRemovedContactIds([]);
      setNewCustomerEmail("");
      setNewCustomerPhone("");

      if (lead.flightDetails) {
        setEditAdults(lead.flightDetails.adults);
        setEditChildren(lead.flightDetails.children);
        setEditInfants(lead.flightDetails.infants);
        setEditCabinClass(lead.flightDetails.cabinClass);

        setEditFlightSegments(
          lead.flightDetails.segments.map((segment) => ({
            origin: {
              type: segment.originType,
              code: segment.originCode,
              name: segment.originName,
            },
            destination: {
              type: segment.destinationType,
              code: segment.destinationCode,
              name: segment.destinationName,
            },
            departureDate: segment.departureDate,
          }))
        );
      } else {
        setEditAdults(1);
        setEditChildren(0);
        setEditInfants(0);
        setEditCabinClass("business");
        setEditFlightSegments([{ ...EMPTY_FLIGHT_SEGMENT }]);
      }

      await loadLeadCustomer(leadId);
    } catch (error) {
      setEditError(true);
      setEditMessage(
        error instanceof Error
          ? error.message
          : "Could not load Lead details for editing."
      );
    }
  }


  async function saveLeadDetails() {
    if (!editingLead) return;

    setSavingLead(true);
    setEditMessage("");
    setEditError(false);

    try {
      const hasAnyFlightInput = editFlightSegments.some(
        (segment) =>
          segment.origin !== null ||
          segment.destination !== null ||
          segment.departureDate !== ""
      );

      const hasIncompleteSegment = hasAnyFlightInput &&
        editFlightSegments.some(
          (segment) =>
            !segment.origin ||
            !segment.destination ||
            !segment.departureDate
        );

      if (hasIncompleteSegment) {
        throw new Error(
          "Please complete every flight segment or remove the empty segment."
        );
      }

      const flightDetails = hasAnyFlightInput
        ? {
            adults: editAdults,
            children: editChildren,
            infants: editInfants,
            cabinClass: editCabinClass,
            segments: editFlightSegments.map((segment) => ({
              originType: segment.origin!.type,
              originCode: segment.origin!.code,
              originName: segment.origin!.name,
              destinationType: segment.destination!.type,
              destinationCode: segment.destination!.code,
              destinationName: segment.destination!.name,
              departureDate: segment.departureDate,
            })),
          }
        : null;

      const response = await fetch(
        `${API_URL}/clients/from-lead/${editingLead.id}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            fullName: editCustomerName,
            addEmails: pendingCustomerEmails,
            addPhones: pendingCustomerPhones,
            removedContactIds,
            notes: editNotes || null,
          }),
        }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.message || "Could not save customer information."
        );
      }

      const flightResponse = await fetch(
        `${API_URL}/leads/${editingLead.id}/flight-details`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ flightDetails }),
        }
      );

      const flightResult = await flightResponse.json().catch(() => null);

      if (!flightResponse.ok) {
        throw new Error(
          flightResult?.message ||
            "Customer information was saved, but flight details could not be saved."
        );
      }

      const savedLeadId = editingLead.id;

      setLeadsRefreshKey((key) => key + 1);
      setEditingLead(null);

      await loadLeadWorkspace(savedLeadId);

      setEditMessage(`Lead #${savedLeadId} saved successfully.`);
    } catch (error) {
      setEditError(true);
      setEditMessage(
        error instanceof Error
          ? error.message
          : "Could not save lead details. Please try again."
      );
    } finally {
      setSavingLead(false);
    }
  }

  async function openClient(clientId: number) {
    setSelectedClient(null);
    setClientDetailsLoading(true);
    setClientDetailsError("");

    try {
      const response = await fetch(`${API_URL}/clients/${clientId}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Could not load client details.");
      }

      const result: { data: ClientDetails } = await response.json();
      setSelectedClient(result.data);
    } catch (error) {
      setClientDetailsError(
        error instanceof Error
          ? error.message
          : "Could not load client details."
      );
    } finally {
      setClientDetailsLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();

    async function loadLeads() {
      try {
        const response = await fetch(
          `${API_URL}/leads?page=${currentPage}`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
            signal: controller.signal,
            cache: "no-store",
          }
        );

        if (!response.ok) {
          throw new Error("Failed to load leads");
        }

        const result: LeadsResponse = await response.json();

        setLeads(result.data);
        setTotalPages(result.totalPages);
        setLeadsError(false);
      } catch {
        if (!controller.signal.aborted) {
          setLeadsError(true);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLeadsLoading(false);
        }
      }
    }

    void loadLeads();

    return () => controller.abort();
  }, [accessToken, leadsRefreshKey, currentPage]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadTotalLeads() {
      try {
        const response = await fetch(`${API_URL}/leads/count`, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          signal: controller.signal,
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Failed to load total lead count");
        }

        const result: { total: number } = await response.json();
        setTotalLeads(result.total);
        setTotalLeadsError(false);
      } catch {
        if (!controller.signal.aborted) {
          setTotalLeadsError(true);
        }
      }
    }

    void loadTotalLeads();

    return () => controller.abort();
  }, [accessToken, leadsRefreshKey]);

  useEffect(() => {
    if (activeSection !== "Customers") return;

    const controller = new AbortController();

    async function loadClients() {
      setClientsLoading(true);
      setClientsError("");

      try {
        const params = new URLSearchParams({
          page: String(clientsPage),
          search: clientsSearch.trim(),
        });

        const response = await fetch(
          `${API_URL}/clients?${params.toString()}`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
            signal: controller.signal,
            cache: "no-store",
          }
        );

        if (!response.ok) {
          throw new Error("Could not load clients.");
        }

        const result: ClientsResponse = await response.json();

        setClients(result.data);
        setClientsTotal(result.total);
        setClientsTotalPages(result.totalPages);
      } catch (error) {
        if (!controller.signal.aborted) {
          setClientsError(
            error instanceof Error
              ? error.message
              : "Could not load clients."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setClientsLoading(false);
        }
      }
    }

    void loadClients();

    return () => controller.abort();
  }, [activeSection, accessToken, clientsPage, clientsSearch]);

  return (
    <main className="min-h-screen bg-[var(--background)] text-[var(--foreground)] lg:flex">
<CrmSidebar
  activeSection={activeSection}
  currentUser={currentUser}
/>

      <div className="flex min-w-0 flex-1 flex-col">


<div className="sticky top-0 z-40 flex min-h-20 items-center justify-end border-b border-[var(--border)] bg-[var(--surface)] px-6 py-4 shadow-sm">
  <div className="flex items-center gap-3">
    <button
      type="button"
      onClick={() => setTheme(theme === "light" ? "dark" : "light")}
      title={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
      aria-label="Toggle theme"
      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--accent)] transition hover:bg-[#D4AF37]/15"
    >
      {theme === "light" ? <Moon size={20} /> : <Sun size={20} />}
    </button>

    <button
      type="button"
      title="Profile"
      aria-label="Profile"
      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--accent)] transition hover:bg-[#D4AF37]/15"
    >
      <UserRound size={20} />
    </button>

    <button
      type="button"
      onClick={onLogout}
      title="Sign out"
      aria-label="Sign out"
      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--accent)] transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400"
    >
      <LogOut size={20} />
    </button>
  </div>
</div>



        <section className="min-w-0 flex-1 p-5 md:p-8">
          <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-[var(--secondary)]">Workspace / Dashboard</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight">
                {activeSection === "Dashboard" ? "Overview" : activeSection}
              </h2>
              <p className="mt-2 text-sm text-[var(--secondary)]">
                Your agency activity at a glance.
              </p>
            </div>

            <div className="rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-4 py-3 text-sm text-[var(--foreground)]">
              Demo dashboard · Sample data
            </div>
          </header>

          {activeSection === "Dashboard" && (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {stats.map((stat) => (
                <article
                  key={stat.label}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
                >
                  <p className="text-sm text-[var(--secondary)]">{stat.label}</p>
                  <p className="mt-3 text-3xl font-bold">
                    {stat.label === "Total Leads"
                      ? totalLeadsError
                        ? "Unavailable"
                        : totalLeads === null
                        ? "…"
                        : totalLeads
                      : stat.value}
                  </p>
                  <p className="mt-2 text-xs text-[var(--secondary)]">
                    {stat.label === "Total Leads"
                      ? totalLeadsError
                        ? "Could not load count"
                        : "Live database count"
                      : stat.note}
                  </p>
                </article>
              ))}
            </div>
          )}

          {activeSection === "Lead Pool" && (
            <LeadPool
              accessToken={accessToken}
              onClaimed={() => {
                setCurrentPage(1);
                setLeadsRefreshKey((key) => key + 1);
              }}
            />
          )}

          {activeSection === "Leads" && (
            <LeadsSection
              accessToken={accessToken}
              initialLeadId={initialLeadId}
              leads={leads}
              leadsLoading={leadsLoading}
              leadsError={leadsError}
              openLeadEditor={openLeadEditor}
              currentPage={currentPage}
              totalPages={totalPages}
              setCurrentPage={setCurrentPage}
              editingLead={editingLead}
              selectedLead={selectedLead}
              flightOptions={flightOptions}
              flightOptionsLoading={flightOptionsLoading}
              flightOptionsError={flightOptionsError}
              saveFlightOption={saveFlightOption}
              sendFlightOptionQuote={sendFlightOptionQuote}
              setEditingLead={setEditingLead}
              leadCustomer={leadCustomer}
              leadCustomerLoading={leadCustomerLoading}
              loadLeadCustomer={loadLeadCustomer}
              newCustomerEmail={newCustomerEmail}
              setNewCustomerEmail={setNewCustomerEmail}
              newCustomerPhone={newCustomerPhone}
              setNewCustomerPhone={setNewCustomerPhone}
              pendingCustomerEmails={pendingCustomerEmails}
              setPendingCustomerEmails={setPendingCustomerEmails}
              pendingCustomerPhones={pendingCustomerPhones}
              setPendingCustomerPhones={setPendingCustomerPhones}
              removedContactIds={removedContactIds}
              setRemovedContactIds={setRemovedContactIds}
              editCustomerName={editCustomerName}
              setEditCustomerName={setEditCustomerName}
              editNotes={editNotes}
              setEditNotes={setEditNotes}
              editAdults={editAdults}
              setEditAdults={setEditAdults}
              editChildren={editChildren}
              setEditChildren={setEditChildren}
              editInfants={editInfants}
              setEditInfants={setEditInfants}
              editCabinClass={editCabinClass}
              setEditCabinClass={setEditCabinClass}
              editFlightSegments={editFlightSegments}
              setEditFlightSegments={setEditFlightSegments}
              editLocationOptions={editLocationOptions}
              savingLead={savingLead}
              saveLeadDetails={saveLeadDetails}
              editMessage={editMessage}
              editError={editError}
              searchText={searchText}
              setSearchText={setSearchText}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              updateLeadStatus={updateLeadStatus}
              updatingLeadId={updatingLeadId}
              statusUpdateMessage={statusUpdateMessage}
              statusUpdateError={statusUpdateError}
              onCreated={() => {
                setCurrentPage(1);
                setLeadsRefreshKey((key) => key + 1);
              }}
            />
          )}

          {activeSection === "Customers" && currentUser?.role === "admin" ? (
            <CustomersSection
              clients={clients}
              clientsPage={clientsPage}
              clientsTotalPages={clientsTotalPages}
              clientsTotal={clientsTotal}
              clientsSearch={clientsSearch}
              clientsLoading={clientsLoading}
              clientsError={clientsError}
              setClientsPage={setClientsPage}
              setClientsSearch={setClientsSearch}
              selectedClient={selectedClient}
              setSelectedClient={setSelectedClient}
              clientDetailsLoading={clientDetailsLoading}
              clientDetailsError={clientDetailsError}
              openClient={openClient}
            />
          ) : activeSection === "Users" && currentUser?.role === "admin" ? (
            <section className="mt-8">
              <UsersManagement accessToken={accessToken} />
            </section>
          ) : activeSection === "Settings" &&
            currentUser?.id === "1" &&
            currentUser?.role === "admin" ? (
            <AirlinesSettings accessToken={accessToken} />
          ) : null}

          <footer className="mt-8 border-t border-slate-200 py-5 text-xs text-slate-500">
            Travel CRM · Initial dashboard prototype
          </footer>
        </section>
      </div>
    </main>
  );
}