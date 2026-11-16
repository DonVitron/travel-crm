"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { useRouter } from "next/navigation";
import {
  FlightLocationPicker,
  type FlightLocation,
  type LocationOption,
} from "./FlightLocationPicker";
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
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

export type FlightOptionAirport = {
  code: string;
  name: string | null;
  city: string | null;
};

export type FlightOptionBookingInfo = {
  cabin: string | null;
  bookingCode: string | null;
};

export type FlightOptionLeg = {
  origin: FlightOptionAirport;
  destination: FlightOptionAirport;
  departureAt: string;
  arrivalAt: string;
  durationMinutes: number;
  aircraft: string | null;
  layoverAfterMinutes: number | null;
  layoverAirport: string | null;
  nextDepartureAirport: string | null;
};

export type FlightOptionSegment = {
  marketingCarrier: {
    code: string;
    sourceName: string;
    displayName?: string;
    logoUrl?: string;
  };
  marketingFlightNumber: string;
  operatingCarrier: {
    code: string;
    sourceName: string;
    displayName?: string;
    logoUrl?: string;
  } | null;
  operatingFlightNumber: string | null;
  isCodeshare: boolean;
  operationalDisclosure: string | null;
  bookingInfos: FlightOptionBookingInfo[];
  legs: FlightOptionLeg[];
};

export type FlightOptionSlice = {
  origin: FlightOptionAirport;
  destination: FlightOptionAirport;
  warnings: string[];
  segments: FlightOptionSegment[];
};

export type FlightOptionItinerary = {
  slices: FlightOptionSlice[];
};

export type FlightOption = {
  id: number;
  leadId: number;
  itinerary: FlightOptionItinerary;
  currency: "USD";
  adultNetPrice: number;
  adultSellingPrice: number;
  createdAt: string;
  updatedAt: string;
};

function formatFlightOptionAsText(itinerary: FlightOptionItinerary): string {
  const lines: string[] = [];
  let flightNumber = 1;

  for (const slice of itinerary.slices) {
    for (const segment of slice.segments) {
      const firstLeg = segment.legs[0];
      const lastLeg = segment.legs[segment.legs.length - 1];

      if (!firstLeg || !lastLeg) {
        continue;
      }

      const departure = new Date(firstLeg.departureAt);
      const arrival = new Date(lastLeg.arrivalAt);

      const date = departure
        .toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          timeZone: "UTC",
        })
        .toUpperCase();

      const weekday = departure
        .toLocaleDateString("en-US", {
          weekday: "short",
          timeZone: "UTC",
        })
        .charAt(0);

      const departureTime = departure
        .toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
          timeZone: "UTC",
        })
        .replace(":", "");

      const arrivalTime = arrival
        .toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
          timeZone: "UTC",
        })
        .replace(":", "");

      const bookingClass = segment.bookingInfos[0]?.bookingCode ?? "";

      const operatingFlight = segment.operatingCarrier &&
        segment.operatingFlightNumber
        ? ` / OP ${segment.operatingCarrier.code}${segment.operatingFlightNumber.padStart(4, "0")}`
        : "";

      lines.push(
        `${flightNumber} ${segment.marketingCarrier.code} ${segment.marketingFlightNumber}${bookingClass} ${date} ${weekday} ${firstLeg.origin.code}${lastLeg.destination.code} ${departureTime} ${arrivalTime}${operatingFlight}`,
      );

      flightNumber++;
    }
  }

  return lines.join("\n");
}

export type Lead = {
  id: number;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  notes: string | null;
  status: "new" | "contacted" | "qualified" | "quoted" | "won" | "lost";
  workflowStatus: "new" | "processing" | "sold" | "closed" | null;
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
  flightOptions: FlightOption[];
  flightOptionsLoading: boolean;
  flightOptionsError: string;
  saveFlightOption: (
    leadId: number,
    body: {
      jsonText: string;
      adultNetPrice: number;
      adultSellingPrice: number;
    },
    optionId?: number
  ) => Promise<void>;
  sendFlightOptionQuote: (
    leadId: number,
    optionId: number,
    recipientEmail: string,
  ) => Promise<{ message: string; messageId?: string }>;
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
  flightOptions,
  flightOptionsLoading,
  flightOptionsError,
  saveFlightOption,
  sendFlightOptionQuote,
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
  const [flightOptionModalOpen, setFlightOptionModalOpen] = useState(false);
  const [editingFlightOption, setEditingFlightOption] = useState<FlightOption | null>(null);
  const [previewFlightOption, setPreviewFlightOption] = useState<FlightOption | null>(null);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [quoteRecipientEmail, setQuoteRecipientEmail] = useState("");
  const [quoteSending, setQuoteSending] = useState(false);
  const [quoteMessage, setQuoteMessage] = useState("");
  const [quoteError, setQuoteError] = useState(false);
  const [flightOptionFormat, setFlightOptionFormat] = useState<"json" | "sabre">("json");
  const [flightOptionJson, setFlightOptionJson] = useState("");
  const [adultNetPrice, setAdultNetPrice] = useState("");
  const [adultSellingPrice, setAdultSellingPrice] = useState("");
  const [flightOptionSaving, setFlightOptionSaving] = useState(false);
  const [flightOptionMessage, setFlightOptionMessage] = useState("");
  const [flightOptionError, setFlightOptionError] = useState(false);
  const router = useRouter();
  useEffect(() => {
    if (previewFlightOption && selectedLead) {
      let cancelled = false;
      setPreviewHtml(null);
      setPreviewError(null);

      const fetchPreview = async () => {
        try {
          const url = `${API_URL}/leads/${selectedLead.id}/flight-options/${previewFlightOption.id}/preview-quote`;

          const res = await fetch(url, {
            method: "GET",
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          });

          if (cancelled) return;

          if (res.ok) {
            const data = await res.json();
            setPreviewHtml(typeof data?.html === "string" ? data.html : null);
          } else {
            setPreviewError("Unable to load email preview.");
          }
        } catch {
          if (!cancelled) {
            setPreviewError("Unable to load email preview.");
          }
        }
      };
      void fetchPreview();

      return () => {
        cancelled = true;
      };
    } else {
      setPreviewHtml(null);
      setPreviewError(null);
    }
  }, [previewFlightOption, selectedLead, accessToken]);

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

  function openNewFlightOption() {
    setEditingFlightOption(null);
    setFlightOptionFormat("json");
    setFlightOptionJson("");
    setAdultNetPrice("");
    setAdultSellingPrice("");
    setFlightOptionMessage("");
    setFlightOptionError(false);
    setFlightOptionModalOpen(true);
  }

  function openEditFlightOption(option: FlightOption) {
    const reconstructedJson = {
      itinerary: {
        slices: option.itinerary.slices.map((slice) => ({
          origin: slice.origin,
          destination: slice.destination,
          ext: {
            warnings: slice.warnings,
          },
          segments: slice.segments.map((segment) => ({
            carrier: {
              code: segment.marketingCarrier.code,
              shortName: segment.marketingCarrier.sourceName,
            },
            flight: {
              number: segment.marketingFlightNumber,
            },
            operationalFlight: segment.operatingCarrier
              ? {
                  carrier: {
                    code: segment.operatingCarrier.code,
                    shortName: segment.operatingCarrier.sourceName,
                  },
                  number: segment.operatingFlightNumber,
                }
              : undefined,
            codeshare: segment.isCodeshare,
            ext: {
              operationalDisclosure:
                segment.operationalDisclosure,
            },
            bookingInfos: segment.bookingInfos.map((booking) => ({
              cabin: booking.cabin,
              bookingCode: booking.bookingCode,
            })),
            legs: segment.legs.map((leg) => ({
              origin: leg.origin,
              destination: leg.destination,
              departure: leg.departureAt,
              arrival: leg.arrivalAt,
              duration: leg.durationMinutes,
              aircraft: leg.aircraft
                ? { shortName: leg.aircraft }
                : null,
            })),
          })),
        })),
      },
    };

    setEditingFlightOption(option);
    setFlightOptionFormat("json");
    setFlightOptionJson(
      JSON.stringify(reconstructedJson, null, 2)
    );
    setAdultNetPrice(String(option.adultNetPrice));
    setAdultSellingPrice(String(option.adultSellingPrice));
    setFlightOptionMessage("");
    setFlightOptionError(false);
    setFlightOptionModalOpen(true);
  }

  async function handleSaveFlightOption() {
    if (!selectedLead) return;

    if (flightOptionFormat === "sabre") {
      setFlightOptionError(true);
      setFlightOptionMessage(
        "Sabre format is not available yet. Please use JSON."
      );
      return;
    }

    if (!flightOptionJson.trim()) {
      setFlightOptionError(true);
      setFlightOptionMessage("Please enter the flight JSON.");
      return;
    }

    const net = Number(adultNetPrice);
    const selling = Number(adultSellingPrice);

    if (
      adultNetPrice.trim() === "" ||
      adultSellingPrice.trim() === "" ||
      !Number.isFinite(net) ||
      !Number.isFinite(selling) ||
      net < 0 ||
      selling < 0 ||
      Math.round(net * 100) !== net * 100 ||
      Math.round(selling * 100) !== selling * 100
    ) {
      setFlightOptionError(true);
      setFlightOptionMessage(
        "Enter valid non-negative Adult NET and Selling Prices with no more than two decimal places."
      );
      return;
    }

    setFlightOptionSaving(true);
    setFlightOptionMessage("");
    setFlightOptionError(false);

    try {
      await saveFlightOption(
        selectedLead.id,
        {
          jsonText: flightOptionJson,
          adultNetPrice: net,
          adultSellingPrice: selling,
        },
        editingFlightOption?.id
      );

      setFlightOptionModalOpen(false);
    } catch (error) {
      setFlightOptionError(true);
      setFlightOptionMessage(
        error instanceof Error
          ? error.message
          : "Could not save Flight Option."
      );
    } finally {
      setFlightOptionSaving(false);
    }
  }

  async function handleSendFlightQuote() {
    if (!selectedLead || !previewFlightOption) return;

    if (!quoteRecipientEmail) {
      setQuoteError(true);
      setQuoteMessage("Please select a recipient email address.");
      return;
    }

    setQuoteSending(true);
    setQuoteError(false);
    setQuoteMessage("");

    try {
      const result = await sendFlightOptionQuote(
        selectedLead.id,
        previewFlightOption.id,
        quoteRecipientEmail,
      );

      setQuoteMessage(result.message || "Quote sent successfully.");
      setQuoteError(false);
    } catch (error) {
      setQuoteMessage(
        error instanceof Error
          ? error.message
          : "Could not send the flight quote.",
      );
      setQuoteError(true);
    } finally {
      setQuoteSending(false);
    }
  }

  return (
    <div className="mt-8 grid gap-6 xl:grid-cols-3">

      <section
        className={`rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--foreground)] ${
          "xl:col-span-3"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            {initialLeadId !== undefined ? (
              <h3 className="text-lg font-semibold">
                Lead Workspace
              </h3>
            ) : (
              <>
                <h3 className="text-lg font-semibold">Recent leads</h3>
                <p className="mt-1 text-sm text-[var(--secondary)]">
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
          <div className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--foreground)] shadow-sm">
            {!selectedLead ? (
              <p className="text-sm text-[var(--secondary)]">
                Loading Lead information...
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-[var(--secondary)]">
                      Lead ID
                    </p>
                    <h2 className="mt-1 text-3xl font-bold tracking-tight text-[var(--foreground)]">
                      #{selectedLead.id}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void openLeadEditor(selectedLead.id);
                    }}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
                  >
                    Edit Lead
                  </button>

                  <span className="rounded-full border border-[var(--accent)] bg-[var(--surface-hover)] px-4 py-1.5 text-sm font-semibold capitalize text-[var(--accent)]">
                    {selectedLead.status}
                  </span>
                </div>

                <div className="mt-6 space-y-6">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {/* Customer Name */}
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-hover)] p-4">
                      <p className="text-xs font-medium text-[var(--secondary)]">Customer name</p>
                      <p className="mt-2 font-semibold text-[var(--foreground)]">
                        {selectedLead.customerName}
                      </p>
                    </div>

                    {/* Email Contacts */}
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-hover)] p-4">
                      <p className="text-xs font-medium text-[var(--secondary)]">
                        {activeEmailContacts.length > 1 ? "Email addresses" : "Email address"}
                      </p>
                      <div className="mt-2 space-y-1">
                        {leadCustomerLoading ? (
                          <p className="font-medium text-[var(--foreground)]">Loading...</p>
                        ) : activeEmailContacts.length > 0 ? (
                          activeEmailContacts.map((contact) => (
                            <p key={contact.id} className="font-medium text-[var(--foreground)] break-all">
                              {contact.contactValue}
                            </p>
                          ))
                        ) : (
                          <p className="font-medium text-[var(--secondary)]">Not provided</p>
                        )}
                      </div>
                    </div>

                    {/* Phone Contacts */}
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-hover)] p-4">
                      <p className="text-xs font-medium text-[var(--secondary)]">
                        {activePhoneContacts.length > 1 ? "Phone numbers" : "Phone number"}
                      </p>
                      <div className="mt-2 space-y-1">
                        {leadCustomerLoading ? (
                          <p className="font-medium text-[var(--foreground)]">Loading...</p>
                        ) : activePhoneContacts.length > 0 ? (
                          activePhoneContacts.map((contact) => (
                            <p key={contact.id} className="font-medium text-[var(--foreground)]">
                              {contact.contactValue}
                            </p>
                          ))
                        ) : (
                          <p className="font-medium text-[var(--secondary)]">Not provided</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Lead metadata (moved above the card group) */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <p className="text-xs text-[var(--secondary)]">Created</p>
                      <p className="mt-1 font-medium">
                        {new Date(selectedLead.createdAt).toLocaleString()}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-[var(--secondary)]">Assigned agent ID</p>
                      <p className="mt-1 font-medium">
                        {selectedLead.assignedAgentName || "Unassigned"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-[var(--secondary)]">Current assignment date</p>
                      <p className="mt-1 font-medium">
                        {selectedLead.assignedAt
                          ? new Date(selectedLead.assignedAt).toLocaleString()
                          : "Not assigned"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-[var(--secondary)]">Original assignment date</p>
                      <p className="mt-1 font-medium">
                        {selectedLead.originalAssignedAt
                          ? new Date(selectedLead.originalAssignedAt).toLocaleString()
                          : "Not assigned"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-[var(--secondary)]">Last activity</p>
                      <p className="mt-1 font-medium">
                        {selectedLead.lastActivityAt
                          ? new Date(selectedLead.lastActivityAt).toLocaleString()
                          : "No activity recorded"}
                      </p>
                    </div>
                  </div>

                  {/* Flight Details */}
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
                    <h3 className="text-base font-semibold tracking-wide text-[var(--foreground)]">
                      Flight Details
                    </h3>

                    {selectedLead.flightDetails ? (
                      <div className="mt-3 space-y-4">
                        {/* Passenger Information */}
                        <div>
                          <p className="text-xs font-medium text-[var(--secondary)]">
                            Passengers
                          </p>
                          <p className="mt-1 font-semibold text-[var(--foreground)]">
                            {selectedLead.flightDetails.adults} Adult(s)
                            {" · "}
                            {selectedLead.flightDetails.children} Child(ren)
                            {" · "}
                            {selectedLead.flightDetails.infants} Infant(s)
                          </p>
                        </div>

                        {/* Cabin Class */}
                        <div>
                          <p className="text-xs font-medium text-[var(--secondary)]">
                            Cabin class
                          </p>
                          <p className="mt-1 font-semibold text-[var(--foreground)] capitalize">
                            {selectedLead.flightDetails.cabinClass.replaceAll(
                              "_",
                              " ",
                            )}
                          </p>
                        </div>

                        {/* Flight Itinerary */}
                        <div>
                          <p className="text-xs font-medium text-[var(--secondary)]">
                            Flight itinerary
                          </p>

                          <div className="mt-2 space-y-3">
                            {selectedLead.flightDetails.segments.map(
                              (segment) => (
                                <div
                                  key={segment.segmentNumber}
                                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-hover)] p-4 shadow-sm"
                                >
                                  <p className="text-xs font-medium text-[var(--secondary)]">
                                    Segment {segment.segmentNumber}
                                  </p>

                                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                                    <div>
                                      <p className="text-xs font-medium uppercase tracking-wide text-[var(--secondary)]">
                                        From
                                      </p>
                                      <p className="mt-1 font-semibold text-[var(--foreground)]">
                                        {segment.originName} (
                                        {segment.originCode})
                                      </p>
                                    </div>

                                    <div>
                                      <p className="text-xs font-medium uppercase tracking-wide text-[var(--secondary)]">
                                        To
                                      </p>
                                      <p className="mt-1 font-semibold text-[var(--foreground)]">
                                        {segment.destinationName} (
                                        {segment.destinationCode})
                                      </p>
                                    </div>
                                  </div>

                                  <div className="mt-3">
                                    <p className="text-xs font-medium uppercase tracking-wide text-[var(--secondary)]">
                                      Departure date
                                    </p>
                                    <p className="mt-1 font-semibold text-[var(--foreground)]">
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
                              <p className="text-sm text-[var(--secondary)]">
                                No flight segments provided.
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 text-sm text-[var(--secondary)]">
                        Flight details not provided.
                      </p>
                    )}
                  </div>

                  {/* Flight Options */}
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-base font-semibold tracking-wide text-[var(--foreground)]">
                        Flight Options
                      </h3>

                      <button
                        type="button"
                        onClick={openNewFlightOption}
                        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                      >
                        + Add Flight Option
                      </button>
                    </div>

                    {flightOptionsLoading ? (
                      <p className="mt-3 text-sm text-[var(--secondary)]">
                        Loading Flight Options...
                      </p>
                    ) : flightOptionsError ? (
                      <p className="mt-3 text-sm text-red-600">
                        {flightOptionsError}
                      </p>
                    ) : flightOptions.length === 0 ? (
                      <p className="mt-3 text-sm text-[var(--secondary)]">
                        No Flight Options saved for this Lead.
                      </p>
                    ) : (
                      <div className="mt-4 space-y-5">
                        {flightOptions.map((option, optionIndex) => (
                          <div
                            key={option.id}
                            className="rounded-xl border border-[var(--border)] bg-[var(--surface-hover)] p-5 shadow-sm"
                          >
                            <div className="mb-3 flex items-center justify-between gap-3">
                              <h4 className="text-base font-bold tracking-wide text-[var(--foreground)]">
                                Flight Option {optionIndex + 1}
                              </h4>

                              <div className="flex items-center gap-4">
                                <div className="text-sm text-right">
                                  <p>
                                    <span className="text-[var(--secondary)]">Adult NET:</span>{" "}
                                    ${option.adultNetPrice.toFixed(2)}
                                  </p>
                                  <p className="font-bold text-[var(--accent)]">
                                    <span className="font-normal text-[var(--secondary)]">
                                      Adult Selling Price:
                                    </span>{" "}
                                    ${option.adultSellingPrice.toFixed(2)}
                                  </p>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setPreviewFlightOption(option);
                                    setQuoteRecipientEmail(
                                      activeEmailContacts[0]?.contactValue ?? "",
                                    );
                                    setQuoteMessage("");
                                    setQuoteError(false);
                                  }}
                                  className="rounded-lg border border-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent)] transition hover:bg-[var(--surface)]"
                                >
                                  Preview Quote
                                </button>

                                <button
                                  type="button"
                                  onClick={() => openEditFlightOption(option)}
                                  className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface)]"
                                >
                                  Edit
                                </button>
                              </div>
                            </div>

                            <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
                              <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-sm leading-7 text-[var(--foreground)]">
                                {formatFlightOptionAsText(option.itinerary)}
                              </pre>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Notes — moved to bottom, card style */}
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--secondary)]">
                      Notes
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-[var(--foreground)]">
                      {selectedLead.notes || "No notes yet."}
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {editingLead && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
            <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#374151] bg-[#0F0F11] shadow-2xl">
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-[#374151] bg-[#0A0A0A] px-6 py-4">
                <h3 className="text-lg font-semibold text-[#F9FAFB]">
                  Edit Lead #{editingLead.id}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingLead(null)}
                  disabled={savingLead}
                  className="rounded-lg border border-[#374151] px-3 py-1.5 text-sm text-[#F9FAFB] hover:bg-[#2C2C2E] disabled:opacity-50"
                >
                  Close
                </button>
              </div>

              {/* Modal Body / Form */}
              <form
                className="flex-1 overflow-y-auto space-y-4 p-6 text-[#F9FAFB]"
                onSubmit={(event) => {
                  event.preventDefault();
                  void saveLeadDetails();
                }}
              >
                <div>
                  <label className="block text-sm font-medium text-[#9CA3AF]">
                    Customer name
                  </label>
                  <input
                    required
                    maxLength={160}
                    value={editCustomerName}
                    onChange={(event) =>
                      setEditCustomerName(event.target.value)
                    }
                    className="mt-1 w-full rounded-lg border border-[#374151] bg-[#0F0F11] px-3 py-2 text-sm text-[#F9FAFB] focus:border-[#FCD34D] focus:outline-none"
                  />
                </div>

                <div className="space-y-3 border-t border-[#374151] pt-4">
                  <h5 className="text-sm font-semibold text-[#F9FAFB]">
                    Customer email addresses
                  </h5>

                  {leadCustomerLoading ? (
                    <p className="text-sm text-[#9CA3AF]">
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
                            <span className="flex-1 text-sm text-[#F9FAFB]">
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
                              className="text-sm text-red-400 hover:text-red-300"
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
                      className="min-w-0 flex-1 rounded-lg border border-[#374151] bg-[#0F0F11] px-3 py-2 text-sm text-[#F9FAFB] placeholder:text-[#6B7280] focus:border-[#FCD34D] focus:outline-none"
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
                      className="rounded-lg border border-[#374151] px-3 py-2 text-sm text-[#F9FAFB] hover:bg-[#2C2C2E] disabled:opacity-50"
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
                      <span className="flex-1 text-[#F9FAFB]">{email}</span>

                      <button
                        type="button"
                        onClick={() =>
                          setPendingCustomerEmails((items) =>
                            items.filter((item) => item !== email)
                          )
                        }
                        className="text-red-400 hover:text-red-300"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>

                <div className="space-y-3 border-t border-[#374151] pt-4">
                  <h5 className="text-sm font-semibold text-[#F9FAFB]">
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
                        <span className="flex-1 text-sm text-[#F9FAFB]">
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
                          className="text-sm text-red-400 hover:text-red-300"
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
                      className="min-w-0 flex-1 rounded-lg border border-[#374151] bg-[#0F0F11] px-3 py-2 text-sm text-[#F9FAFB] placeholder:text-[#6B7280] focus:border-[#FCD34D] focus:outline-none"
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
                      className="rounded-lg border border-[#374151] px-3 py-2 text-sm text-[#F9FAFB] hover:bg-[#2C2C2E] disabled:opacity-50"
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
                      <span className="flex-1 text-[#F9FAFB]">{phone}</span>

                      <button
                        type="button"
                        onClick={() =>
                          setPendingCustomerPhones((items) =>
                            items.filter((item) => item !== phone)
                          )
                        }
                        className="text-red-400 hover:text-red-300"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>

                {/* Flight itinerary */}
                <div className="space-y-4 border-t border-[#374151] pt-4">
                  <h5 className="text-sm font-semibold text-[#F9FAFB]">
                    Flight itinerary
                  </h5>

                  {editFlightSegments.map((segment, index) => (
                    <div
                      key={index}
                      className="space-y-3 rounded-lg border border-[#374151] bg-[#0A0A0A] p-3"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-[#F9FAFB]">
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
                            className="text-sm text-red-400 hover:text-red-300"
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

                      <label className="block text-sm font-medium text-[#9CA3AF]">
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
                          className="mt-1 w-full rounded-lg border border-[#374151] bg-[#0F0F11] px-3 py-2 text-sm text-[#F9FAFB] focus:border-[#FCD34D] focus:outline-none"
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
                    className="rounded-lg border border-[#374151] px-3 py-2 text-sm font-medium text-[#F9FAFB] hover:bg-[#2C2C2E]"
                  >
                    + Add flight segment
                  </button>
                </div>

                {/* Passengers and cabin class */}
                <div className="space-y-4 border-t border-[#374151] pt-4">
                  <h5 className="text-sm font-semibold text-[#F9FAFB]">
                    Passengers
                  </h5>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="block text-sm font-medium text-[#9CA3AF]">
                      Adults
                      <input
                        type="number"
                        min={1}
                        value={editAdults}
                        onChange={(event) =>
                          setEditAdults(Math.max(1, Number(event.target.value)))
                        }
                        className="mt-1 w-full rounded-lg border border-[#374151] bg-[#0F0F11] px-3 py-2 text-sm text-[#F9FAFB] focus:border-[#FCD34D] focus:outline-none"
                      />
                    </label>

                    <label className="block text-sm font-medium text-[#9CA3AF]">
                      Children
                      <input
                        type="number"
                        min={0}
                        value={editChildren}
                        onChange={(event) =>
                          setEditChildren(Math.max(0, Number(event.target.value)))
                        }
                        className="mt-1 w-full rounded-lg border border-[#374151] bg-[#0F0F11] px-3 py-2 text-sm text-[#F9FAFB] focus:border-[#FCD34D] focus:outline-none"
                      />
                    </label>

                    <label className="block text-sm font-medium text-[#9CA3AF]">
                      Infants
                      <input
                        type="number"
                        min={0}
                        value={editInfants}
                        onChange={(event) =>
                          setEditInfants(Math.max(0, Number(event.target.value)))
                        }
                        className="mt-1 w-full rounded-lg border border-[#374151] bg-[#0F0F11] px-3 py-2 text-sm text-[#F9FAFB] focus:border-[#FCD34D] focus:outline-none"
                      />
                    </label>
                  </div>

                  <label className="block text-sm font-medium text-[#9CA3AF]">
                    Cabin class
                    <select
                      value={editCabinClass}
                      onChange={(event) =>
                        setEditCabinClass(event.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-[#374151] bg-[#0F0F11] px-3 py-2 text-sm text-[#F9FAFB] focus:border-[#FCD34D] focus:outline-none"
                    >
                      <option value="economy">Economy</option>
                      <option value="premium_economy">Premium Economy</option>
                      <option value="business">Business</option>
                      <option value="first_class">First Class</option>
                    </select>
                  </label>
                </div>

                <div className="border-t border-[#374151] pt-4">
                  <label className="block text-sm font-medium text-[#9CA3AF]">
                    Notes
                    <textarea
                      maxLength={5000}
                      rows={4}
                      value={editNotes}
                      onChange={(event) => setEditNotes(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#374151] bg-[#0F0F11] px-3 py-2 text-sm text-[#F9FAFB] focus:border-[#FCD34D] focus:outline-none"
                    />
                  </label>
                </div>

                {editMessage && (
                  <p
                    role={editError ? "alert" : "status"}
                    className={`text-sm ${
                      editError ? "text-red-400" : "text-emerald-400"
                    }`}
                  >
                    {editMessage}
                  </p>
                )}

                <div className="flex justify-end gap-3 border-t border-[#374151] pt-4">
                  <button
                    type="button"
                    onClick={() => setEditingLead(null)}
                    disabled={savingLead}
                    className="rounded-lg border border-[#374151] px-5 py-2.5 text-sm font-medium text-[#F9FAFB] hover:bg-[#2C2C2E] disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingLead}
                    className="rounded-lg bg-[#FCD34D] px-6 py-2.5 text-sm font-bold text-[#0A0A0A] hover:bg-[#EAB308] disabled:opacity-50"
                  >
                    {savingLead ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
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
                className="w-full rounded-lg border border-[var(--border)] px-3 py-2 text-sm outline-none focus:border-blue-500"
              />

              <select
                aria-label="Filter leads by status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm"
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
                <p className="py-8 text-center text-sm text-[var(--secondary)]">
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
                <p className="py-8 text-center text-sm text-[var(--secondary)]">
                  {leads.length === 0
                    ? "No leads yet. New leads will appear here when they're added to your CRM."
                    : "No leads match your search and status filter."}
                </p>
              ) : (

                <table className="w-full min-w-[1100px] border-separate border-spacing-0 text-left text-sm">
                  <thead>
                    <tr className="bg-[var(--surface-hover)] text-xs uppercase tracking-wider text-[var(--secondary)]">
                      <th className="rounded-tl-xl border-b border-[var(--border)] px-4 py-4 font-semibold">Lead ID</th>
                      <th className="border-b border-[var(--border)] px-4 py-4 font-semibold">Client</th>
                      <th className="border-b border-[var(--border)] px-4 py-4 font-semibold">From</th>
                      <th className="border-b border-[var(--border)] px-4 py-4 font-semibold">To</th>
                      <th className="border-b border-[var(--border)] px-4 py-4 font-semibold">Departure date</th>
                      <th className="border-b border-[var(--border)] px-4 py-4 font-semibold">Created</th>
                      <th className="border-b border-[var(--border)] px-4 py-4 font-semibold">Assigned Agent</th>
                      <th className="border-b border-[var(--border)] px-4 py-4 font-semibold">Status</th>
                      <th className="rounded-tr-xl border-b border-[var(--border)] px-4 py-4 font-semibold">Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredLeads.map((lead) => {
                      const segments = lead.flightDetails?.segments ?? [];
                      const firstSegment = segments[0];
                      const lastSegment = segments[segments.length - 1];

                      const departureDate = firstSegment?.departureDate
                        ? new Date(`${firstSegment.departureDate}T00:00:00`)
                            .toLocaleDateString("en-GB", {
                              day: "2-digit",
                              month: "short",
                              year: "2-digit",
                            })
                            .toUpperCase()
                        : "—";

                      return (
                        <tr
                          key={lead.id}
                          className="transition-colors hover:bg-[var(--surface-hover)]"
                        >
                          <td className="border-b border-[var(--border)] px-4 py-4">
                            <button
                              type="button"
                              onClick={() => router.push(`/leads/${lead.id}`)}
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
                              {lastSegment?.destinationCode || "—"}
                            </span>
                          </td>

                          <td className="border-b border-[var(--border)] px-4 py-4 whitespace-nowrap">
                            <span className="font-medium text-[var(--foreground)]">
                              {departureDate}
                            </span>
                          </td>

                          <td className="border-b border-[var(--border)] px-4 py-4 whitespace-nowrap text-[var(--secondary)]">
                            {new Date(lead.createdAt).toLocaleDateString("en-GB", {
                              day: "2-digit",
                              month: "short",
                              year: "2-digit",
                            }).toUpperCase()}
                          </td>

                          <td className="border-b border-[var(--border)] px-4 py-4">
                            <span className="text-[var(--foreground)]">
                              {lead.assignedAgentName || "Unassigned"}
                            </span>
                          </td>

                          <td className="border-b border-[var(--border)] px-4 py-4">
                            <span className="inline-flex rounded-full border border-[var(--accent)]/40 bg-[var(--surface-hover)] px-3 py-1 text-xs font-semibold capitalize text-[var(--accent)]">
                              {lead.status}
                            </span>
                          </td>

                          <td className="border-b border-[var(--border)] px-4 py-4">
                            <button
                              type="button"
                              onClick={() => {
                                void openLeadEditor(lead.id);
                              }}
                              className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface-hover)]"
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <p className="text-sm text-[var(--secondary)]">
                Page {currentPage} of {Math.max(totalPages, 1)}
              </p>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1 || leadsLoading}
                  onClick={() =>
                    setCurrentPage((page) => Math.max(1, page - 1))
                  }
                  className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>

                <button
                  type="button"
                  disabled={currentPage >= totalPages || leadsLoading}
                  onClick={() => setCurrentPage((page) => page + 1)}
                  className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}

      </section>

      {flightOptionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--foreground)] shadow-xl">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-[var(--foreground)]">
                {editingFlightOption
                  ? "Edit Flight Option"
                  : "Add Flight Option"}
              </h2>

              <button
                type="button"
                onClick={() => setFlightOptionModalOpen(false)}
                className="rounded-lg px-3 py-2 text-[var(--secondary)] hover:bg-[var(--surface-hover)]"
                disabled={flightOptionSaving}
              >
                ✕
              </button>
            </div>

            <div className="space-y-5">
              <div>
                <label className="mb-2 block text-sm font-medium text-[var(--foreground)]">
                  Import format
                </label>

                <select
                  value={flightOptionFormat}
                  onChange={(event) =>
                    setFlightOptionFormat(
                      event.target.value as "json" | "sabre"
                    )
                  }
                  disabled={flightOptionSaving}
                  className="w-full rounded-lg border border-[var(--border)] px-3 py-2"
                >
                  <option value="json">JSON</option>
                  <option value="sabre">Sabre (Coming later)</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-[var(--foreground)]">
                  Flight itinerary JSON
                </label>

                <textarea
                  value={flightOptionJson}
                  onChange={(event) =>
                    setFlightOptionJson(event.target.value)
                  }
                  disabled={
                    flightOptionSaving ||
                    flightOptionFormat === "sabre"
                  }
                  placeholder='Paste the complete flight JSON here...'
                  rows={16}
                  spellCheck={false}
                  className="w-full rounded-lg border border-[var(--border)] p-3 font-mono text-xs leading-5 disabled:bg-[var(--surface-hover)]"
                />

                <p className="mt-1 text-xs text-[var(--secondary)]">
                  Maximum JSON size: 1 MB.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-[var(--foreground)]">
                    Adult NET Price (USD)
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={adultNetPrice}
                    onChange={(event) =>
                      setAdultNetPrice(event.target.value)
                    }
                    disabled={flightOptionSaving}
                    placeholder="0.00"
                    className="w-full rounded-lg border border-[var(--border)] px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-[var(--foreground)]">
                    Adult Selling Price (USD)
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={adultSellingPrice}
                    onChange={(event) =>
                      setAdultSellingPrice(event.target.value)
                    }
                    disabled={flightOptionSaving}
                    placeholder="0.00"
                    className="w-full rounded-lg border border-[var(--border)] px-3 py-2"
                  />
                </div>
              </div>

              {flightOptionMessage && (
                <div
                  className={`rounded-lg p-3 text-sm ${
                    flightOptionError
                      ? "bg-red-50 text-red-700"
                      : "bg-green-50 text-green-700"
                  }`}
                >
                  {flightOptionMessage}
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-3 border-t border-[var(--border)] pt-4">
                <button
                  type="button"
                  onClick={() =>
                    setFlightOptionModalOpen(false)
                  }
                  disabled={flightOptionSaving}
                  className="rounded-lg bg-[#D4AF37] px-5 py-2 text-sm font-semibold text-[#0A0A0A] hover:bg-[#C5A028] disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={() => void handleSaveFlightOption()}
                  disabled={flightOptionSaving}
                  className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {flightOptionSaving
                    ? "Saving..."
                    : editingFlightOption
                      ? "Save Changes"
                      : "Save Flight Option"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {previewFlightOption && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#374151] bg-[#0F0F11] shadow-2xl">

            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#374151] bg-[#0A0A0A] px-6 py-4">
              <h3 className="text-lg font-semibold text-[#F9FAFB]">Email Preview</h3>
              <button
                type="button"
                onClick={() => setPreviewFlightOption(null)}
                className="rounded-lg border border-[#374151] px-3 py-1.5 text-sm text-[#F9FAFB] hover:bg-[#2C2C2E]"
              >
                Close
              </button>
            </div>

          {/* HTML Preview Container */}
            <div className="flex-1 overflow-y-auto bg-[#0F0F11] p-4">
              {previewHtml ? (
                <iframe
                  title="Flight Quote Email Preview"
                  sandbox=""
                  srcDoc={previewHtml}
                  className="h-[520px] w-full rounded-lg border border-[#374151] bg-[#0F0F11]"
                />
              ) : previewError ? (
                <div className="flex h-64 items-center justify-center text-sm text-red-500">
                  {previewError}
                </div>
              ) : (
                <div className="flex h-64 items-center justify-center text-[#9CA3AF]">
                  Loading preview...
                </div>
              )}
            </div>

            {/* Modal Footer (Email Selection & Send) */}
            <div className="border-t border-[#374151] bg-[#1C1C1E] p-6">
              <label className="mb-2 block text-sm font-medium text-[#F9FAFB]">
                Customer Email Address
              </label>

              {activeEmailContacts.length > 0 ? (
                <select
                  value={quoteRecipientEmail}
                  onChange={(event) => setQuoteRecipientEmail(event.target.value)}
                  disabled={quoteSending}
                  className="mb-4 w-full rounded-lg border border-[#374151] bg-[#0F0F11] px-3 py-2 text-sm text-[#F9FAFB] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
                >
                  <option value="">Select an email address</option>
                  {activeEmailContacts.map((contact) => (
                    <option key={contact.id} value={contact.contactValue}>
                      {contact.contactValue}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="mb-4 text-sm text-red-500">
                  No active customer email address is available.
                </p>
              )}

              {quoteMessage && (
                <p className={`mb-4 text-sm ${quoteError ? 'text-red-500' : 'text-emerald-500'}`}>
                  {quoteMessage}
                </p>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setPreviewFlightOption(null)}
                  disabled={quoteSending}
                  className="rounded-lg border border-[#374151] px-5 py-2.5 text-sm font-medium text-[#F9FAFB] hover:bg-[#2C2C2E] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleSendFlightQuote()}
                  disabled={quoteSending || !quoteRecipientEmail || activeEmailContacts.length === 0}
                  className="rounded-lg bg-[#FCD34D] px-6 py-2.5 text-sm font-bold text-[#0A0A0A] hover:bg-[#EAB308] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {quoteSending ? 'Sending...' : 'Send Quote'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}