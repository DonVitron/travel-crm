
"use client";

import type { Dispatch, SetStateAction } from "react";

export type Client = {
  id: number;
  fullName: string;
  email: string | null;
  phone: string | null;
  createdAt: string;
  leadCount: number;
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

export type ClientDetails = Omit<Client, "leadCount"> & {
  leads: ClientLead[];
  leadCount: number;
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
  selectedClient: ClientDetails | null;
  setSelectedClient: Dispatch<SetStateAction<ClientDetails | null>>;
  clientDetailsLoading: boolean;
  clientDetailsError: string;
  openClient: (clientId: number) => Promise<void>;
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
  selectedClient,
  setSelectedClient,
  clientDetailsLoading,
  clientDetailsError,
  openClient,
}: CustomersSectionProps) {
  return (
    <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
      {selectedClient ? (
        <>
          <button
            type="button"
            onClick={() => setSelectedClient(null)}
            className="mb-5 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50"
          >
            ← Back to customers
          </button>

          <h3 className="text-xl font-semibold">
            {selectedClient.fullName}
          </h3>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <p className="text-sm text-slate-600">
              Email: {selectedClient.email || "—"}
            </p>
            <p className="text-sm text-slate-600">
              Phone: {selectedClient.phone || "—"}
            </p>
            <p className="text-sm text-slate-600">
              Client ID: {selectedClient.id}
            </p>
            <p className="text-sm text-slate-600">
              Total leads: {selectedClient.leadCount}
            </p>
          </div>

          <h4 className="mt-8 text-lg font-semibold">Travel requests</h4>

          {selectedClient.leads.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              No travel requests found for this customer.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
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
                      className="border-b border-slate-100 last:border-0"
                    >
                      <td className="py-3 pr-4">#{lead.id}</td>
                      <td className="py-3 pr-4">
                        {lead.originCode || "—"} →{" "}
                        {lead.destinationCode || "—"}
                      </td>
                      <td className="py-3 pr-4">
                        {lead.cabinClass?.replaceAll("_", " ") || "—"}
                      </td>
                      <td className="py-3 pr-4">
                        {lead.departureDate?.slice(0, 10) || "—"}
                      </td>
                      <td className="py-3 pr-4">
                        {lead.returnDate?.slice(0, 10) || "One-way"}
                      </td>
                      <td className="py-3 pr-4">{lead.status}</td>
                      <td className="py-3 pr-4">{lead.source}</td>
                      <td className="py-3">{lead.contactability}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <>
          <h3 className="text-xl font-semibold">Customers</h3>
          <p className="mt-1 text-sm text-slate-500">
            Search customers and review their linked travel requests.
          </p>

          <input
            type="search"
            aria-label="Search customers"
            placeholder="Search name, email, or phone..."
            value={clientsSearch}
            onChange={(event) => {
              setClientsPage(1);
              setClientsSearch(event.target.value);
            }}
            className="mt-5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm sm:max-w-md"
          />

          {clientsLoading && (
            <p className="py-6 text-sm text-slate-500">
              Loading customers…
            </p>
          )}

          {clientsError && (
            <p role="alert" className="py-6 text-sm text-red-600">
              {clientsError}
            </p>
          )}

          {!clientsLoading && !clientsError && (
            <>
              <p className="mt-4 text-sm text-slate-500">
                {clientsTotal} customer{clientsTotal === 1 ? "" : "s"} found
              </p>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-3 pr-4">Name</th>
                      <th className="py-3 pr-4">Email</th>
                      <th className="py-3 pr-4">Phone</th>
                      <th className="py-3 pr-4">Leads</th>
                      <th className="py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clients.map((client) => (
                      <tr
                        key={client.id}
                        className="border-b border-slate-100 last:border-0"
                      >
                        <td className="py-4 pr-4 font-medium">
                          {client.fullName}
                        </td>
                        <td className="py-4 pr-4">
                          {client.email || "—"}
                        </td>
                        <td className="py-4 pr-4">
                          {client.phone || "—"}
                        </td>
                        <td className="py-4 pr-4">{client.leadCount}</td>
                        <td className="py-4">
                          <button
                            type="button"
                            onClick={() => void openClient(client.id)}
                            className="rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {clients.length === 0 && (
                  <p className="py-8 text-center text-sm text-slate-500">
                    No customers match your search.
                  </p>
                )}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                <p className="text-sm text-slate-500">
                  Page {clientsPage} of {Math.max(clientsTotalPages, 1)}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={clientsPage <= 1}
                    onClick={() =>
                      setClientsPage((page) => Math.max(1, page - 1))
                    }
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:opacity-40"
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
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}

          {clientDetailsLoading && (
            <p role="status" className="mt-4 text-sm text-slate-500">
              Loading customer details…
            </p>
          )}

          {clientDetailsError && (
            <p role="alert" className="mt-4 text-sm text-red-600">
              {clientDetailsError}
            </p>
          )}
        </>
      )}
    </section>
  );
}
