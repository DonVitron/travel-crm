"use client";

import type { Dispatch, SetStateAction } from "react";
import { useRouter } from "next/navigation";
import {
  FlightLocationPicker,
  type FlightLocation,
  type LocationOption,
} from "./FlightLocationPicker";

export type LeadFlightSegment = {
  segmentNumber: number;
  originType: "city" | "airport";
  originCode: string;
  originName: string;
  destinationType: "city" | "airport";
  destinationCode: string;
  destinationName: string;
  departureDate: string;
};

export type LeadFlightDetails = {
  adults: number;
  children: number;
  infants: number;
  cabinClass: string;
  segments: LeadFlightSegment[];
};

export type Lead = {
  id: number;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  notes: string | null;
  status: "new" | "contacted" | "qualified" | "quoted" | "won" | "lost";
  createdAt: string;
  assignedAgentName: string | null;
  assignedAgentId: number | null;
  assignedAt: string | null;
  originalAssignedAt: string | null;
  lastActivityAt: string | null;
  clientId: number | null;
  flightDetails: LeadFlightDetails | null;
};

export type CustomerContact = {
  id: number;
  contactType: "email" | "phone";
  contactValue: string;
  isActive: boolean | number;
  createdAt: string;
  createdByName: string | null;
  removedAt: string | null;
  removedByName: string | null;
};

export type CustomerNameHistory = {
  id: number;
  previousName: string;
  newName: string;
  changedAt: string;
  changedByName: string | null;
};

export type LeadCustomer = {
  clientId: number;
  fullName: string;
  contacts: CustomerContact[];
  nameHistory: CustomerNameHistory[];
};

export type EditableFlightSegment = {
  origin: FlightLocation | null;
  destination: FlightLocation | null;
  departureDate: string;
};

type LeadsSectionProps = {
  accessToken: string;
  initialLeadId?: number;

  leads: Lead[];
  leadsLoading: boolean;
  leadsError: boolean;
  openLeadEditor: (leadId: number) => Promise<void>;

  currentPage: number;
  totalPages: number;
  setCurrentPage: Dispatch<SetStateAction<number>>;

  editingLead: Lead | null;
  selectedLead: Lead | null;
  setEditingLead: Dispatch<SetStateAction<Lead | null>>;

  leadCustomer: LeadCustomer | null;
  leadCustomerLoading: boolean;
  loadLeadCustomer: (leadId: number) => Promise<void>;

  newCustomerEmail: string;
  setNewCustomerEmail: Dispatch<SetStateAction<string>>;
  newCustomerPhone: string;
  setNewCustomerPhone: Dispatch<SetStateAction<string>>;

  pendingCustomerEmails: string[];
  setPendingCustomerEmails: Dispatch<SetStateAction<string[]>>;
  pendingCustomerPhones: string[];
  setPendingCustomerPhones: Dispatch<SetStateAction<string[]>>;

  removedContactIds: number[];
  setRemovedContactIds: Dispatch<SetStateAction<number[]>>;

  editCustomerName: string;
  setEditCustomerName: Dispatch<SetStateAction<string>>;
  editNotes: string;
  setEditNotes: Dispatch<SetStateAction<string>>;
  editAdults: number;
  setEditAdults: Dispatch<SetStateAction<number>>;
  editChildren: number;
  setEditChildren: Dispatch<SetStateAction<number>>;
  editInfants: number;
  setEditInfants: Dispatch<SetStateAction<number>>;
  editCabinClass: string;
  setEditCabinClass: Dispatch<SetStateAction<string>>;

  editFlightSegments: EditableFlightSegment[];
  setEditFlightSegments: Dispatch<
    SetStateAction<EditableFlightSegment[]>
  >;

  editLocationOptions: LocationOption[];

  savingLead: boolean;
  saveLeadDetails: () => Promise<void>;
  editMessage: string;
  editError: boolean;

  searchText: string;
  setSearchText: Dispatch<SetStateAction<string>>;
  statusFilter: string;
  setStatusFilter: Dispatch<SetStateAction<string>>;

  updateLeadStatus: (
    leadId: number,
    status: Lead["status"]
  ) => Promise<void>;
  updatingLeadId: number | null;
  statusUpdateMessage: string;
  statusUpdateError: boolean;

  onCreated: () => void;
};

export default function LeadsSection({
  accessToken,
  initialLeadId,
  leads,
  leadsLoading,
  leadsError,
  openLeadEditor,
  currentPage,
  totalPages,
  setCurrentPage,
  editingLead,
  selectedLead,
  setEditingLead,
  leadCustomer,
  leadCustomerLoading,
  loadLeadCustomer,
  newCustomerEmail,
  setNewCustomerEmail,
  newCustomerPhone,
  setNewCustomerPhone,
  pendingCustomerEmails,
  setPendingCustomerEmails,
  pendingCustomerPhones,
  setPendingCustomerPhones,
  removedContactIds,
  setRemovedContactIds,
  editCustomerName,
  setEditCustomerName,
  editNotes,
  setEditNotes,
  editAdults,
  setEditAdults,
  editChildren,
  setEditChildren,
  editInfants,
  setEditInfants,
  editCabinClass,
  setEditCabinClass,
  editFlightSegments,
  setEditFlightSegments,
  editLocationOptions,
  savingLead,
  saveLeadDetails,
  editMessage,
  editError,
  searchText,
  setSearchText,
  statusFilter,
  setStatusFilter,
  updateLeadStatus,
  updatingLeadId,
  statusUpdateMessage,
  statusUpdateError,
  onCreated,
}: LeadsSectionProps) {
  const router = useRouter();
  const activeEmailContacts = (leadCustomer?.contacts ?? []).filter(
  (contact) =>
    contact.contactType === "email" &&
    (contact.isActive === true || Number(contact.isActive) === 1)
);

const activePhoneContacts = (leadCustomer?.contacts ?? []).filter(
  (contact) =>
    contact.contactType === "phone" &&
    (contact.isActive === true || Number(contact.isActive) === 1)
);

  const filteredLeads = leads.filter((lead) => {
    const matchesName = lead.customerName
      .toLowerCase()
      .includes(searchText.trim().toLowerCase());

    const matchesStatus =
      statusFilter === "all" || lead.status === statusFilter;

    return matchesName && matchesStatus;
  });

  return (
    <div className="mt-8 grid gap-6 xl:grid-cols-3">

      <section
        className={`rounded-2xl border border-slate-200 bg-white p-6 ${
          initialLeadId !== undefined ? "xl:col-span-3" : "xl:col-span-2"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            {initialLeadId !== undefined ? (
              <>
                <h3 className="text-lg font-semibold">
                  Lead #{initialLeadId}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {selectedLead
                    ? selectedLead.customerName
                    : "Loading lead details..."}
                </p>
              </>
            ) : (
              <>
                <h3 className="text-lg font-semibold">Recent leads</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Live records from your CRM database.
                </p>
              </>
            )}
          </div>

        {initialLeadId === undefined && (
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-700">
              {leadsLoading
                ? "Loading"
                : leadsError
                  ? "Unavailable"
                  : `${filteredLeads.length} leads`}
            </span>

            <button
              type="button"
              onClick={() => router.push("/leads/new")}
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              + Create Lead
            </button>
          </div>
        )}
        </div>

        {initialLeadId !== undefined && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
            {!selectedLead ? (
              <p className="text-sm text-slate-500">
                Loading Lead information...
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Lead ID
                    </p>
                    <h2 className="mt-1 text-2xl font-bold">
                      #{selectedLead.id}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void openLeadEditor(selectedLead.id);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50"
                  >
                    Edit Lead
                  </button>

                  <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-medium capitalize text-blue-700">
                    {selectedLead.status}
                  </span>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-500">Customer name</p>
                    <p className="mt-1 font-medium">
                      {selectedLead.customerName}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      {activeEmailContacts.length > 1
                        ? "Email addresses"
                        : "Email address"}
                    </p>

                    <div className="mt-1 space-y-1">
                      {leadCustomerLoading ? (
                        <p className="font-medium text-slate-500">Loading...</p>
                      ) : activeEmailContacts.length > 0 ? (
                        activeEmailContacts.map((contact) => (
                          <p key={contact.id} className="font-medium">
                            {contact.contactValue}
                          </p>
                        ))
                      ) : (
                        <p className="font-medium">Not provided</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      {activePhoneContacts.length > 1
                        ? "Phone numbers"
                        : "Phone number"}
                    </p>

                    <div className="mt-1 space-y-1">
                      {leadCustomerLoading ? (
                        <p className="font-medium text-slate-500">Loading...</p>
                      ) : activePhoneContacts.length > 0 ? (
                        activePhoneContacts.map((contact) => (
                          <p key={contact.id} className="font-medium">
                            {contact.contactValue}
                          </p>
                        ))
                      ) : (
                        <p className="font-medium">Not provided</p>
                      )}
                    </div>
                  </div>

                  {/* Flight Details */}
                  <div className="sm:col-span-2 border-t border-slate-200 pt-4">
                    <h3 className="text-sm font-semibold text-slate-700">
                      Flight Details
                    </h3>

                    {selectedLead.flightDetails ? (
                      <div className="mt-3 space-y-4">
                        {/* Passenger Information */}
                        <div>
                          <p className="text-xs text-slate-500">
                            Passengers
                          </p>
                          <p className="mt-1 font-medium">
                            {selectedLead.flightDetails.adults} Adult(s)
                            {" · "}
                            {selectedLead.flightDetails.children} Child(ren)
                            {" · "}
                            {selectedLead.flightDetails.infants} Infant(s)
                          </p>
                        </div>

                        {/* Cabin Class */}
                        <div>
                          <p className="text-xs text-slate-500">
                            Cabin class
                          </p>
                          <p className="mt-1 font-medium capitalize">
                            {selectedLead.flightDetails.cabinClass.replaceAll(
                              "_",
                              " ",
                            )}
                          </p>
                        </div>

                        {/* Flight Itinerary */}
                        <div>
                          <p className="text-xs text-slate-500">
                            Flight itinerary
                          </p>

                          <div className="mt-2 space-y-3">
                            {selectedLead.flightDetails.segments.map(
                              (segment) => (
                                <div
                                  key={segment.segmentNumber}
                                  className="rounded-lg border border-slate-200 bg-white p-3"
                                >
                                  <p className="text-xs font-medium text-slate-500">
                                    Segment {segment.segmentNumber}
                                  </p>

                                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                                    <div>
                                      <p className="text-xs text-slate-500">
                                        From
                                      </p>
                                      <p className="mt-1 font-medium">
                                        {segment.originName} (
                                        {segment.originCode})
                                      </p>
                                    </div>

                                    <div>
                                      <p className="text-xs text-slate-500">
                                        To
                                      </p>
                                      <p className="mt-1 font-medium">
                                        {segment.destinationName} (
                                        {segment.destinationCode})
                                      </p>
                                    </div>
                                  </div>

                                  <div className="mt-3">
                                    <p className="text-xs text-slate-500">
                                      Departure date
                                    </p>
                                    <p className="mt-1 font-medium">
                                      {new Date(
                                        `${segment.departureDate}T00:00:00`,
                                      ).toLocaleDateString()}
                                    </p>
                                  </div>
                                </div>
                              ),
                            )}

                            {selectedLead.flightDetails.segments.length ===
                              0 && (
                              <p className="text-sm text-slate-500">
                                No flight segments provided.
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 text-sm text-slate-500">
                        Flight details not provided.
                      </p>
                    )}
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">Created</p>
                    <p className="mt-1 font-medium">
                      {new Date(selectedLead.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">Assigned agent ID</p>
                    <p className="mt-1 font-medium">
                      {selectedLead.assignedAgentName || "Unassigned"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">Current assignment date</p>
                    <p className="mt-1 font-medium">
                      {selectedLead.assignedAt
                        ? new Date(selectedLead.assignedAt).toLocaleString()
                        : "Not assigned"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">Original assignment date</p>
                    <p className="mt-1 font-medium">
                      {selectedLead.originalAssignedAt
                        ? new Date(selectedLead.originalAssignedAt).toLocaleString()
                        : "Not assigned"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">Last activity</p>
                    <p className="mt-1 font-medium">
                      {selectedLead.lastActivityAt
                        ? new Date(selectedLead.lastActivityAt).toLocaleString()
                        : "No activity recorded"}
                    </p>
                  </div>
                </div>

                <div className="mt-5 border-t border-slate-200 pt-4">
                  <p className="text-xs text-slate-500">Notes</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm">
                    {selectedLead.notes || "No notes yet."}
                  </p>
                </div>
              </>
            )}
          </div>
        )}

        {editingLead && (
          <form
            className="mt-6 space-y-4 rounded-xl border border-slate-200 p-4"
            onSubmit={(event) => {
              event.preventDefault();
              void saveLeadDetails();
            }}
          >
            <h4 className="font-semibold">
              Edit lead #{editingLead.id}
            </h4>

            <label className="block text-sm font-medium">
              Customer name
              <input
                required
                maxLength={160}
                value={editCustomerName}
                onChange={(event) =>
                  setEditCustomerName(event.target.value)
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </label>

            <div className="space-y-3">
              <h5 className="text-sm font-semibold">
                Customer email addresses
              </h5>

              {leadCustomerLoading ? (
                <p className="text-sm text-slate-500">
                  Loading contacts...
                </p>
              ) : (
                <>
                  {leadCustomer?.contacts
                    .filter(
                      (contact) =>
                        contact.contactType === "email" &&
                        (contact.isActive === true ||
                          Number(contact.isActive) === 1) &&
                        !removedContactIds.includes(contact.id)
                    )
                    .map((contact) => (
                      <div
                        key={contact.id}
                        className="flex items-center gap-2"
                      >
                        <span className="flex-1 text-sm">
                          {contact.contactValue}
                        </span>

                        <button
                          type="button"
                          onClick={() =>
                            setRemovedContactIds((ids) => [
                              ...ids,
                              contact.id,
                            ])
                          }
                          className="text-sm text-red-600"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                </>
              )}

              <div className="flex gap-2">
                <input
                  type="email"
                  maxLength={254}
                  value={newCustomerEmail}
                  onChange={(event) =>
                    setNewCustomerEmail(event.target.value)
                  }
                  placeholder="Add email address"
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2"
                />

                <button
                  type="button"
                  onClick={() => {
                    const value = newCustomerEmail.trim();

                    if (
                      value &&
                      !pendingCustomerEmails.includes(value)
                    ) {
                      setPendingCustomerEmails((items) => [
                        ...items,
                        value,
                      ]);
                      setNewCustomerEmail("");
                    }
                  }}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  disabled={!newCustomerEmail.trim()}
                >
                  Add
                </button>
              </div>

              {pendingCustomerEmails.map((email) => (
                <div
                  key={email}
                  className="flex items-center gap-2 text-sm"
                >
                  <span className="flex-1">{email}</span>

                  <button
                    type="button"
                    onClick={() =>
                      setPendingCustomerEmails((items) =>
                        items.filter((item) => item !== email)
                      )
                    }
                    className="text-red-600"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <h5 className="text-sm font-semibold">
                Customer phone numbers
              </h5>

              {leadCustomer?.contacts
                .filter(
                  (contact) =>
                    contact.contactType === "phone" &&
                    (contact.isActive === true ||
                      Number(contact.isActive) === 1) &&
                    !removedContactIds.includes(contact.id)
                )
                .map((contact) => (
                  <div
                    key={contact.id}
                    className="flex items-center gap-2"
                  >
                    <span className="flex-1 text-sm">
                      {contact.contactValue}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        setRemovedContactIds((ids) => [
                          ...ids,
                          contact.id,
                        ])
                      }
                      className="text-sm text-red-600"
                    >
                      Remove
                    </button>
                  </div>
                ))}

              <div className="flex gap-2">
                <input
                  type="tel"
                  maxLength={40}
                  value={newCustomerPhone}
                  onChange={(event) =>
                    setNewCustomerPhone(event.target.value)
                  }
                  placeholder="Add phone number"
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2"
                />

                <button
                  type="button"
                  onClick={() => {
                    const value = newCustomerPhone.trim();

                    if (
                      value &&
                      !pendingCustomerPhones.includes(value)
                    ) {
                      setPendingCustomerPhones((items) => [
                        ...items,
                        value,
                      ]);
                      setNewCustomerPhone("");
                    }
                  }}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  disabled={!newCustomerPhone.trim()}
                >
                  Add
                </button>
              </div>

              {pendingCustomerPhones.map((phone) => (
                <div
                  key={phone}
                  className="flex items-center gap-2 text-sm"
                >
                  <span className="flex-1">{phone}</span>

                  <button
                    type="button"
                    onClick={() =>
                      setPendingCustomerPhones((items) =>
                        items.filter((item) => item !== phone)
                      )
                    }
                    className="text-red-600"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            {/* Flight itinerary */}
            <div className="space-y-4 border-t border-slate-200 pt-4">
              <h5 className="text-sm font-semibold">Flight itinerary</h5>

              {editFlightSegments.map((segment, index) => (
                <div
                  key={index}
                  className="space-y-3 rounded-lg border border-slate-200 p-3"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">
                      Flight segment {index + 1}
                    </p>

                    {editFlightSegments.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditFlightSegments((segments) =>
                            segments.filter((_, i) => i !== index)
                          )
                        }
                        className="text-sm text-red-600"
                      >
                        Remove segment
                      </button>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <FlightLocationPicker
                      label="Departure"
                      value={segment.origin}
                      options={editLocationOptions}
                      onChange={(location) =>
                        setEditFlightSegments((segments) =>
                          segments.map((item, i) =>
                            i === index
                              ? { ...item, origin: location }
                              : item
                          )
                        )
                      }
                    />

                    <FlightLocationPicker
                      label="Destination"
                      value={segment.destination}
                      options={editLocationOptions}
                      onChange={(location) =>
                        setEditFlightSegments((segments) =>
                          segments.map((item, i) =>
                            i === index
                              ? { ...item, destination: location }
                              : item
                          )
                        )
                      }
                    />
                  </div>

                  <label className="block text-sm font-medium">
                    Departure date
                    <input
                      type="date"
                      value={segment.departureDate}
                      onChange={(event) =>
                        setEditFlightSegments((segments) =>
                          segments.map((item, i) =>
                            i === index
                              ? {
                                  ...item,
                                  departureDate: event.target.value,
                                }
                              : item
                          )
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
                    />
                  </label>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  setEditFlightSegments((segments) => [
                    ...segments,
                    {
                      origin: null,
                      destination: null,
                      departureDate: "",
                    },
                  ])
                }
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium"
              >
                + Add flight segment
              </button>
            </div>

            {/* Passengers and cabin class */}
            <div className="space-y-4 border-t border-slate-200 pt-4">
              <h5 className="text-sm font-semibold">Passengers</h5>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block text-sm font-medium">
                  Adults
                  <input
                    type="number"
                    min={1}
                    value={editAdults}
                    onChange={(event) =>
                      setEditAdults(Math.max(1, Number(event.target.value)))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
                  />
                </label>

                <label className="block text-sm font-medium">
                  Children
                  <input
                    type="number"
                    min={0}
                    value={editChildren}
                    onChange={(event) =>
                      setEditChildren(Math.max(0, Number(event.target.value)))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
                  />
                </label>

                <label className="block text-sm font-medium">
                  Infants
                  <input
                    type="number"
                    min={0}
                    value={editInfants}
                    onChange={(event) =>
                      setEditInfants(Math.max(0, Number(event.target.value)))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
                  />
                </label>
              </div>

              <label className="block text-sm font-medium">
                Cabin class
                <select
                  value={editCabinClass}
                  onChange={(event) =>
                    setEditCabinClass(event.target.value)
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
                >
                  <option value="economy">Economy</option>
                  <option value="premium_economy">Premium Economy</option>
                  <option value="business">Business</option>
                  <option value="first_class">First Class</option>
                </select>
              </label>
            </div>

            <label className="block text-sm font-medium">
              Notes
              <textarea
                maxLength={5000}
                rows={4}
                value={editNotes}
                onChange={(event) => setEditNotes(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </label>

            {editMessage && (
              <p
                role={editError ? "alert" : "status"}
                className={`text-sm ${
                  editError ? "text-red-600" : "text-green-700"
                }`}
              >
                {editMessage}
              </p>
            )}

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={savingLead}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {savingLead ? "Saving..." : "Save changes"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingLead(null);
                }}
                disabled={savingLead}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {initialLeadId === undefined && (
          <>
            {statusUpdateMessage && (
              <p
                role={statusUpdateError ? "alert" : "status"}
                className={`mt-4 text-sm ${
                  statusUpdateError ? "text-red-600" : "text-green-700"
                }`}
              >
                {statusUpdateMessage}
              </p>
            )}

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <input
                type="search"
                aria-label="Search leads by customer name"
                placeholder="Search customer name..."
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />

              <select
                aria-label="Filter leads by status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="all">All statuses</option>
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="qualified">Qualified</option>
                <option value="quoted">Quoted</option>
                <option value="won">Won</option>
                <option value="lost">Lost</option>
              </select>
            </div>

            <div className="mt-5 overflow-x-auto">
              {leadsLoading ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  Loading leads…
                </p>
              ) : leadsError ? (
                <p
                  role="alert"
                  className="py-8 text-center text-sm text-red-600"
                >
                  Couldn't load leads. Check that the backend is running and
                  try refreshing.
                </p>
              ) : filteredLeads.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  {leads.length === 0
                    ? "No leads yet. New leads will appear here when they're added to your CRM."
                    : "No leads match your search and status filter."}
                </p>
              ) : (
                <table className="w-full min-w-[480px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-500">
                      <th className="py-3 pr-4 font-medium">Lead</th>
                      <th className="py-3 pr-4 font-medium">ID</th>
                      <th className="py-3 font-medium">Status</th>
                      <th className="py-3 font-medium">Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredLeads.map((lead) => (
                      <tr
                        key={lead.id}
                        className="border-b border-slate-100 last:border-0"
                      >
                        <td className="py-4 pr-4 font-medium">
                          {lead.customerName}
                        </td>

                        <td className="py-4 pr-4">
                          <button
                            type="button"
                            onClick={() => router.push(`/leads/${lead.id}`)}
                            className="font-medium text-blue-600 hover:text-blue-800 hover:underline"
                          >
                            {lead.id}
                          </button>
                        </td>

                        <td className="py-4">
                          <select
                            aria-label={`Status for lead ${lead.id}`}
                            value={lead.status}
                            disabled={updatingLeadId === lead.id}
                            onChange={(event) => {
                              const nextStatus = event.target
                                .value as Lead["status"];

                              void updateLeadStatus(lead.id, nextStatus);
                            }}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm capitalize disabled:opacity-50"
                          >
                            <option value="new">New</option>
                            <option value="contacted">Contacted</option>
                            <option value="qualified">Qualified</option>
                            <option value="quoted">Quoted</option>
                            <option value="won">Won</option>
                            <option value="lost">Lost</option>
                          </select>
                        </td>

                        <td className="py-4">
                          <button
                            type="button"
                            onClick={() => {
                              void openLeadEditor(lead.id);
                            }}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <p className="text-sm text-slate-500">
                Page {currentPage} of {Math.max(totalPages, 1)}
              </p>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1 || leadsLoading}
                  onClick={() =>
                    setCurrentPage((page) => Math.max(1, page - 1))
                  }
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>

                <button
                  type="button"
                  disabled={currentPage >= totalPages || leadsLoading}
                  onClick={() => setCurrentPage((page) => page + 1)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}