"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Moon, Sun, UserRound, LogOut, Zap, TrendingUp, TrendingDown, Minus, Download } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import LeadPool from "./LeadPool";
import ActiveLeadsView from "./ActiveLeadsView";
import SoldLeadsView from "./SoldLeadsView";
import ClosedLeadsView from "./ClosedLeadsView";
import UsersManagement from "./UsersManagement";
import CrmSidebar, { sectionRoutes } from "./components/CrmSidebar";
import AirlinesSettings from "./components/AirlinesSettings";
import SettingsPanel from "./components/SettingsPanel";
import { useTheme } from "./ThemeProvider";
import LeadsSection, {
  type Lead,
  type LeadCustomer,
  type FlightOption,
} from "./components/LeadsSection";
import { useToast } from "./components/ToastProvider";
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
import { useAuth, type AuthUser } from "./AuthProvider";

const stats = [
  { label: "Total Leads", value: "128", note: "Sample overview" },
];

// Analytics types matching backend response
type AnalyticsKPIs = {
  totalLeads: number;
  activeLeads: number;
  soldLeads: number;
  closedLeads: number;
  conversionRate: number;
  pipelineValue: number;
  avgDealSize: number;
  leadVelocity: number;
  velocityTrend: "up" | "down" | "flat";
};

type StatusDistributionItem = {
  status: string;
  count: number;
  percentage: number;
};

type AgentPerformanceItem = {
  agentId: number;
  agentName: string;
  assigned: number;
  converted: number;
  conversionRate: number;
  pipelineValue: number;
};

type ConversionFunnelItem = {
  stage: string;
  count: number;
  conversionRate: number;
};

type VelocityByWeekItem = {
  week: string;
  newLeads: number;
  processing: number;
  sold: number;
  closed: number;
};

type PipelineByAgentItem = {
  agentId: number;
  agentName: string;
  pipelineValue: number;
  leadCount: number;
};

type AnalyticsResponse = {
  kpis: AnalyticsKPIs;
  statusDistribution: StatusDistributionItem[];
  agentPerformance: AgentPerformanceItem[];
  conversionFunnel: ConversionFunnelItem[];
  velocityByWeek: VelocityByWeekItem[];
  pipelineByAgent: PipelineByAgentItem[];
};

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
  initialSection?: string;
  initialLeadId?: number;
  currentUser?: AuthUser;
  onLogout?: () => void;
  accessToken?: string;
};

// Utility function
function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

// Stat Tile Component
function StatTile({
  label,
  value,
  trend,
  trendLabel,
  note,
}: {
  label: string;
  value: string | number;
  trend?: React.ReactNode;
  trendLabel?: string;
  note: string;
}) {
  return (
    <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <p className="text-sm text-[var(--secondary)]">{label}</p>
        {trend && <span className="flex items-center gap-1 text-xs">{trend}</span>}
      </div>
      <p className="mt-3 text-3xl font-bold tabular-nums">{value}</p>
      {trendLabel && (
        <p className="mt-1 text-xs text-[var(--secondary)]">{trendLabel}</p>
      )}
      <p className="mt-2 text-xs text-[var(--secondary)]">{note}</p>
    </article>
  );
}

// Status Distribution Chart - Ranked Horizontal Bars
function StatusDistributionChart({
  data,
  title,
  subtitle,
}: {
  data: StatusDistributionItem[];
  title: string;
  subtitle: string;
}) {
  if (!data.length) return null;

  const maxCount = Math.max(...data.map((d) => d.count));
  const categoricalColors = [
    "#257de0", // blue
    "#f47230", // orange
    "#00b894", // aqua
    "#f2a600", // yellow
    "#ee7fac", // magenta
    "#008a17", // green
    "#6a4ce2", // violet
    "#ec4647", // red
  ];

  return (
    <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm" role="region" aria-label={title}>
      <header className="mb-4">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-sm text-[var(--secondary)]">{subtitle}</p>
      </header>
      <div className="space-y-3" role="list">
        {data.map((item, index) => {
          const widthPercent = maxCount > 0 ? (item.count / maxCount) * 100 : 0;
          const color = categoricalColors[index % categoricalColors.length];
          return (
            <div key={item.status} className="flex items-center gap-3" role="listitem">
              <div className="w-24 text-right text-sm text-[var(--secondary)] font-medium" style={{ minWidth: "96px" }}>
                {item.status}
              </div>
              <div className="flex-1 relative" style={{ height: "28px" }}>
                <div
                  className="absolute inset-0 rounded-full bg-[var(--border)]"
                  aria-hidden="true"
                />
                <div
                  className="absolute top-0 bottom-0 left-0 rounded-full"
                  style={{
                    width: `${widthPercent}%`,
                    backgroundColor: color,
                  }}
                  role="img"
                  aria-label={`${item.status}: ${item.count} (${item.percentage.toFixed(1)}%)`}
                />
              </div>
              <div className="w-28 text-right text-sm font-medium tabular-nums" style={{ minWidth: "112px" }}>
                {item.count.toLocaleString()}
              </div>
              <div className="w-16 text-right text-xs text-[var(--secondary)] tabular-nums" style={{ minWidth: "64px" }}>
                {item.percentage.toFixed(1)}%
              </div>
            </div>
          );
        })}
      </div>
    </article>
  );
}

// Agent Performance Chart - Grouped Horizontal Bars
function AgentPerformanceChart({
  data,
  title,
  subtitle,
}: {
  data: AgentPerformanceItem[];
  title: string;
  subtitle: string;
}) {
  if (!data.length) return null;

  const maxVal = Math.max(...data.flatMap((d) => [d.assigned, d.converted, d.pipelineValue / 1000]));
  const colors = {
    assigned: "#257de0",
    converted: "#00b894",
    pipeline: "#f2a600",
  };

  return (
    <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm" role="region" aria-label={title}>
      <header className="mb-4">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-sm text-[var(--secondary)]">{subtitle}</p>
        <div className="mt-2 flex gap-4 text-xs">
          <LegendDot color={colors.assigned} label="Assigned" />
          <LegendDot color={colors.converted} label="Converted" />
          <LegendDot color={colors.pipeline} label="Pipeline ($k)" />
        </div>
      </header>
      <div className="space-y-4" role="list">
        {data.map((agent, agentIndex) => (
          <div key={agent.agentId} className="space-y-2" role="listitem">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{agent.agentName}</span>
              <span className="text-xs text-[var(--secondary)]">
                {agent.assigned} assigned
              </span>
            </div>
            <div className="space-y-1.5">
              <BarRow
                label="Assigned"
                value={agent.assigned}
                max={maxVal}
                color={colors.assigned}
                unit=""
              />
              <BarRow
                label="Converted"
                value={agent.converted}
                max={maxVal}
                color={colors.converted}
                unit=""
              />
              <BarRow
                label="Pipeline"
                value={agent.pipelineValue / 1000}
                max={maxVal}
                color={colors.pipeline}
                unit="k"
              />
            </div>
          </div>
        ))}
      </div>
    </article>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5 text-[var(--secondary)]">
      <span
        className="w-2.5 h-2.5 rounded-full"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}

function BarRow({
  label,
  value,
  max,
  color,
  unit,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
  unit?: string;
}) {
  const widthPercent = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <span className="w-20 text-xs text-[var(--secondary)]" style={{ minWidth: "80px" }}>
        {label}
      </span>
      <div className="flex-1 relative h-5" role="img" aria-label={`${label}: ${value}${unit ? " " + unit : ""}`}>
        <div className="absolute inset-0 rounded-full bg-[var(--border)]" aria-hidden="true" />
        <div
          className="absolute top-0 bottom-0 left-0 rounded-full"
          style={{
            width: `${widthPercent}%`,
            backgroundColor: color,
          }}
        />
      </div>
      <span className="w-16 text-right text-xs font-medium tabular-nums" style={{ minWidth: "64px" }}>
        {value.toLocaleString()}{unit}
      </span>
    </div>
  );
}

// Conversion Funnel Chart - Tall Segmented Bar
function ConversionFunnelChart({
  data,
  title,
  subtitle,
}: {
  data: ConversionFunnelItem[];
  title: string;
  subtitle: string;
}) {
  if (!data.length) return null;

  const categoricalColors = [
    "#257de0", // blue
    "#f47230", // orange
    "#00b894", // aqua
    "#f2a600", // yellow
    "#ee7fac", // magenta
    "#008a17", // green
    "#6a4ce2", // violet
    "#ec4647", // red
  ];

  return (
    <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm" role="region" aria-label={title}>
      <header className="mb-4">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-sm text-[var(--secondary)]">{subtitle}</p>
      </header>
      <div className="flex gap-4">
        {/* Funnel visualization */}
        <div className="flex-1 max-w-xs mx-auto" role="img" aria-label="Conversion funnel visualization">
          <div className="space-y-1" style={{ minHeight: "200px" }}>
            {data.map((stage, index) => {
              const color = categoricalColors[index % categoricalColors.length];
              const isLast = index === data.length - 1;
              return (
                <div
                  key={stage.stage}
                  className="relative flex items-center"
                  style={{ minHeight: isLast ? "60px" : "44px" }}
                >
                  <div
                    className="w-full rounded-t-lg"
                    style={{
                      backgroundColor: color,
                      height: isLast ? "60px" : "44px",
                    }}
                    role="img"
                    aria-label={`${stage.stage}: ${stage.count} (${stage.conversionRate.toFixed(1)}%)`}
                  >
                    <div className="flex items-center justify-between px-4 h-full">
                      <span className="text-sm font-medium text-white truncate pr-2">
                        {stage.stage}
                      </span>
                      <span className="text-sm font-bold text-white tabular-nums whitespace-nowrap">
                        {stage.count.toLocaleString()}
                      </span>
                    </div>
                  </div>
                  {!isLast && (
                    <div
                      className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-transparent"
                      style={{ borderTopColor: color }}
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
        {/* Legend/Table */}
        <div className="flex-1 min-w-0" role="table" aria-label="Funnel stage details">
          <div className="space-y-2 text-sm">
            {data.map((stage, index) => {
              const color = categoricalColors[index % categoricalColors.length];
              return (
                <div
                  key={stage.stage}
                  className="flex items-center gap-3 p-2 rounded-lg hover:bg-[var(--border)]"
                  role="row"
                >
                  <span
                    className="w-3 h-3 rounded flex-shrink-0"
                    style={{ backgroundColor: color }}
                    aria-hidden="true"
                  />
                  <span className="flex-1 font-medium truncate" role="cell">{stage.stage}</span>
                  <span className="font-bold tabular-nums text-right w-20" role="cell" style={{ minWidth: "80px" }}>
                    {stage.count.toLocaleString()}
                  </span>
                  <span className="text-[var(--secondary)] tabular-nums w-14 text-right" role="cell" style={{ minWidth: "56px" }}>
                    {stage.conversionRate.toFixed(1)}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </article>
  );
}

// Velocity Trend Chart - Sparkline / Line Chart
function VelocityTrendChart({
  data,
  title,
  subtitle,
}: {
  data: VelocityByWeekItem[];
  title: string;
  subtitle: string;
}) {
  if (!data.length) return null;

  const maxLeads = Math.max(...data.map((d) => d.newLeads));
  const points = data.map((d, i) => ({
    x: (i / (data.length - 1)) * 100,
    y: maxLeads > 0 ? 100 - (d.newLeads / maxLeads) * 80 : 50,
    value: d.newLeads,
    week: d.week,
  }));

  const pathData = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
    .join(" ");

  const colors = {
    line: "#257de0",
    area: "rgba(37, 125, 224, 0.15)",
    dot: "#257de0",
  };

  return (
    <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm" role="region" aria-label={title}>
      <header className="mb-4">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-sm text-[var(--secondary)]">{subtitle}</p>
      </header>
      <div className="relative h-48" role="img" aria-label={`Line chart showing weekly new leads. ${data.length} weeks, peak at ${maxLeads} leads.`}>
        {/* Grid lines */}
        <div className="absolute inset-0" aria-hidden="true">
          {[0, 25, 50, 75, 100].map((pct) => (
            <div
              key={pct}
              className="absolute left-0 right-0 border-t border-[var(--border)]"
              style={{ top: `${pct}%` }}
            />
          ))}
        </div>
        {/* Area */}
        <svg className="absolute inset-0 w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="velocityGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={colors.area} stopOpacity="0.5" />
              <stop offset="100%" stopColor={colors.area} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d={`${pathData} L100 100 L0 100 Z`}
            fill="url(#velocityGradient)"
          />
          <path
            d={pathData}
            stroke={colors.line}
            strokeWidth="2.5"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {points.map((p, i) => (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r="4"
              fill={colors.dot}
              stroke="var(--surface)"
              strokeWidth="2"
            />
          ))}
        </svg>
        {/* Tooltip - simplified hover state via CSS */}
        <div className="absolute bottom-0 left-0 right-0 flex justify-between text-xs text-[var(--secondary)] px-1" aria-hidden="true">
          <span>{data[0]?.week}</span>
          <span>{data[data.length - 1]?.week}</span>
        </div>
        {/* Current value badge */}
        <div className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-[var(--surface)]/95 backdrop-blur border border-[var(--border)] text-sm font-medium">
          Latest: {data[data.length - 1]?.newLeads ?? 0} leads
        </div>
      </div>
    </article>
  );
}

// Pipeline by Agent Chart - Horizontal Bar Chart
function PipelineByAgentChart({
  data,
  title,
  subtitle,
}: {
  data: PipelineByAgentItem[];
  title: string;
  subtitle: string;
}) {
  if (!data.length) return null;

  const maxValue = Math.max(...data.map((d) => d.pipelineValue));
  const color = "#257de0";

  return (
    <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm" role="region" aria-label={title}>
      <header className="mb-4">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-sm text-[var(--secondary)]">{subtitle}</p>
      </header>
      <div className="space-y-3" role="list">
        {data.map((agent) => {
          const widthPercent = maxValue > 0 ? (agent.pipelineValue / maxValue) * 100 : 0;
          return (
            <div key={agent.agentId} className="flex items-center gap-3" role="listitem">
              <div className="w-32 text-right text-sm font-medium" style={{ minWidth: "128px" }}>
                {agent.agentName}
              </div>
              <div className="flex-1 relative h-8" role="img" aria-label={`${agent.agentName}: ${formatCurrency(agent.pipelineValue)} pipeline, ${agent.leadCount} leads`}>
                <div className="absolute inset-0 rounded-full bg-[var(--border)]" aria-hidden="true" />
                <div
                  className="absolute top-0 bottom-0 left-0 rounded-full"
                  style={{
                    width: `${widthPercent}%`,
                    backgroundColor: color,
                  }}
                />
              </div>
              <div className="w-40 text-right text-sm font-medium tabular-nums" style={{ minWidth: "160px" }}>
                {formatCurrency(agent.pipelineValue)}
              </div>
              <div className="w-16 text-right text-xs text-[var(--secondary)] tabular-nums" style={{ minWidth: "64px" }}>
                {agent.leadCount} leads
              </div>
            </div>
          );
        })}
      </div>
    </article>
  );
}

export default function CrmDashboard({
  currentUser: currentUserProp,
  onLogout: onLogoutProp,
  accessToken: accessTokenProp,
  initialSection,
  initialLeadId,
}: CrmDashboardProps) {
  // Only use useAuth() as fallback when props aren't provided
  const needsAuthContext = !currentUserProp || !onLogoutProp || !accessTokenProp;
  const { accessToken: authAccessToken, currentUser: authCurrentUser, logout: authLogout, fetchWithAuth: authFetchWithAuth } = needsAuthContext ? useAuth() : { accessToken: null, currentUser: null, logout: () => {}, fetchWithAuth: async () => new Response() };
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  const currentUser = currentUserProp ?? authCurrentUser;
  const onLogout = onLogoutProp ?? authLogout;
  const accessToken = accessTokenProp ?? authAccessToken;

  // Create fetchWithAuth that uses accessToken prop when not using AuthProvider
  // Use ref to avoid re-creating on every render and breaking useEffect dependencies
  const fetchWithAuthRef = useRef<typeof fetch>(
    // Initial function that will be replaced by useEffect
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      if (needsAuthContext) {
        return authFetchWithAuth(input, init);
      }
      const headers = new Headers(init?.headers);
      if (accessToken) {
        headers.set("Authorization", `Bearer ${accessToken}`);
      }
      return fetch(input, { ...init, headers });
    }
  );

  // Update ref current only when dependencies change
  useEffect(() => {
    fetchWithAuthRef.current = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      if (needsAuthContext) {
        return authFetchWithAuth(input, init);
      }
      const headers = new Headers(init?.headers);
      if (accessToken) {
        headers.set("Authorization", `Bearer ${accessToken}`);
      }
      return fetch(input, { ...init, headers });
    };
  }, [needsAuthContext, accessToken, authFetchWithAuth]);

  // Use the ref directly - stable reference for useEffect dependencies
  const fetchWithAuth = fetchWithAuthRef.current;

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
  const [clientsFilterDateFrom, setClientsFilterDateFrom] = useState("");
  const [clientsFilterDateTo, setClientsFilterDateTo] = useState("");
  const [clientsFilterLeadBucket, setClientsFilterLeadBucket] = useState("");
  const [clientsFilterLeadStatus, setClientsFilterLeadStatus] = useState("");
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
  }, [initialLeadId]);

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

  // Edit Flight Details modal state
  const [editingFlightDetails, setEditingFlightDetails] = useState(false);
  const [savingFlightDetails, setSavingFlightDetails] = useState(false);
  const [flightDetailsMessage, setFlightDetailsMessage] = useState("");
  const [flightDetailsError, setFlightDetailsError] = useState(false);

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
      } catch {
        // Airport dataset load failed - silently handle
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
  const [customersRefreshKey, setCustomersRefreshKey] = useState(0);
  const [totalLeads, setTotalLeads] = useState<number | null>(null);
  const [totalLeadsError, setTotalLeadsError] = useState(false);
  const [updatingLeadId, setUpdatingLeadId] = useState<number | null>(null);
  const [statusUpdateMessage, setStatusUpdateMessage] = useState("");
  const [statusUpdateError, setStatusUpdateError] = useState(false);
  const { showToast } = useToast();

  // Analytics state
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState("");
  const [analyticsDays, setAnalyticsDays] = useState(30);
  const [exportingAnalytics, setExportingAnalytics] = useState(false);

  // Take Lead functionality for Agents
  const [takingLead, setTakingLead] = useState(false);

  async function takeLead() {
    if (takingLead) return;
    setTakingLead(true);

    try {
      // First, fetch the pool to get the oldest unassigned lead (FIFO)
      const poolResponse = await fetchWithAuth(`${API_URL}/leads/pool?page=1`);

      if (!poolResponse.ok) {
        throw new Error("Failed to load lead pool");
      }

      const poolResult = await poolResponse.json();
      const oldestLead = poolResult.data?.[0];

      if (!oldestLead) {
        showToast({
          message: "No unassigned leads available",
          type: "info",
          duration: 3000,
        });
        return;
      }

      // Claim the oldest lead
      const claimResponse = await fetchWithAuth(`${API_URL}/leads/${oldestLead.id}/claim`, {
        method: "POST",
      });

      if (claimResponse.status === 409) {
        showToast({
          message: `Lead #${oldestLead.id} was just claimed by someone else`,
          type: "error",
          duration: 5000,
        });
        return;
      }

      if (!claimResponse.ok) {
        throw new Error("Could not claim this lead");
      }

      showToast({
        message: `You claimed Lead #${oldestLead.id} (${oldestLead.customerName})`,
        type: "success",
        action: {
          label: "Open Lead",
          onClick: () => {
            router.push(`/leads/${oldestLead.id}`);
          },
        },
        duration: 8000,
      });

      // Refresh the leads list if we're on a leads page
      setLeadsRefreshKey((key) => key + 1);
    } catch (error) {
      showToast({
        message: error instanceof Error ? error.message : "Could not take lead. Please try again.",
        type: "error",
        duration: 5000,
      });
    } finally {
      setTakingLead(false);
    }
  }

  async function updateLeadStatus(leadId: number, workflowStatus: Lead["workflowStatus"]) {
    setUpdatingLeadId(leadId);
    setStatusUpdateMessage("");
    setStatusUpdateError(false);

    try {
      const response = await fetchWithAuth(`${API_URL}/leads/${leadId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ workflowStatus }),
      });

      if (!response.ok) {
        throw new Error("Status update failed");
      }

      setStatusUpdateMessage(`Lead #${leadId} updated to ${workflowStatus}.`);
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
      const response = await fetchWithAuth(
        `${API_URL}/clients/from-lead/${leadId}`,
        {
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
      const response = await fetchWithAuth(
        `${API_URL}/leads/${leadId}/flight-options`,
        {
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

    const response = await fetchWithAuth(url, {
      method: optionId ? "PATCH" : "POST",
      headers: {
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
    const response = await fetchWithAuth(
      `${API_URL}/leads/${leadId}/flight-options/${optionId}/send-quote`,
      {
        method: "POST",
        headers: {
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

  async function loadAnalytics() {
    if (currentUser?.role === "agent") return;

    setAnalyticsLoading(true);
    setAnalyticsError("");

    try {
      const response = await fetchWithAuth(`${API_URL}/leads/analytics?days=${analyticsDays}`, {
        cache: "no-store",
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(result?.message || "Could not load analytics.");
      }

      setAnalytics(result);
    } catch (error) {
      setAnalyticsError(
        error instanceof Error ? error.message : "Could not load analytics."
      );
    } finally {
      setAnalyticsLoading(false);
    }
  }

  async function exportAnalyticsCsv() {
    if (currentUser?.role === "agent") return;

    setExportingAnalytics(true);

    try {
      const response = await fetchWithAuth(`${API_URL}/leads/analytics/export?days=${analyticsDays}`, {
        cache: "no-store",
      });

      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.message || "Could not export analytics.");
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `analytics-export-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      showToast({
        message: "Analytics exported successfully",
        type: "success",
        duration: 3000,
      });
    } catch (error) {
      showToast({
        message: error instanceof Error ? error.message : "Could not export analytics.",
        type: "error",
        duration: 5000,
      });
    } finally {
      setExportingAnalytics(false);
    }
  }

  async function loadLeadWorkspace(leadId: number) {
    setSelectedLead(null);
    setLeadCustomer(null);
    setEditingLead(null);
    setLeadCustomerError("");
    setEditMessage("");
    setEditError(false);

    try {
      const response = await fetchWithAuth(`${API_URL}/leads/${leadId}`, {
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
      const response = await fetchWithAuth(`${API_URL}/leads/${leadId}`, {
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

      const response = await fetchWithAuth(
        `${API_URL}/clients/from-lead/${editingLead.id}`,
        {
          method: "PATCH",
          headers: {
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

      const flightResponse = await fetchWithAuth(
        `${API_URL}/leads/${editingLead.id}/flight-details`,
        {
          method: "PATCH",
          headers: {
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

  async function saveFlightDetails() {
    if (!selectedLead) return;

    setSavingFlightDetails(true);
    setFlightDetailsMessage("");
    setFlightDetailsError(false);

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

      const response = await fetchWithAuth(
        `${API_URL}/leads/${selectedLead.id}/flight-details`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ flightDetails }),
        }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.message || "Could not save flight details."
        );
      }

      const savedLeadId = selectedLead.id;

      setLeadsRefreshKey((key) => key + 1);
      setEditingFlightDetails(false);

      await loadLeadWorkspace(savedLeadId);

      setFlightDetailsMessage(`Flight details for Lead #${savedLeadId} saved successfully.`);
    } catch (error) {
      setFlightDetailsError(true);
      setFlightDetailsMessage(
        error instanceof Error
          ? error.message
          : "Could not save flight details. Please try again."
      );
    } finally {
      setSavingFlightDetails(false);
    }
  }

  async function openClient(clientId: number) {
    setSelectedClient(null);
    setClientDetailsLoading(true);
    setClientDetailsError("");

    try {
      const response = await fetchWithAuth(`${API_URL}/clients/${clientId}`, {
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
        const response = await fetchWithAuth(
          `${API_URL}/leads?page=${currentPage}`,
          {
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
  }, [fetchWithAuthRef, leadsRefreshKey, currentPage]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadTotalLeads() {
      try {
        const response = await fetchWithAuth(`${API_URL}/leads/count`, {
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
  }, [fetchWithAuthRef, leadsRefreshKey]);

  // Listen for customers-refresh event to re-fetch client list
  useEffect(() => {
    function handleRefresh() {
      setCustomersRefreshKey((key) => key + 1);
    }

    window.addEventListener("customers-refresh", handleRefresh);
    return () => window.removeEventListener("customers-refresh", handleRefresh);
  }, []);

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

        if (clientsFilterDateFrom) params.append("createdAtFrom", clientsFilterDateFrom);
        if (clientsFilterDateTo) params.append("createdAtTo", clientsFilterDateTo);
        if (clientsFilterLeadBucket) params.append("leadCountBucket", clientsFilterLeadBucket);
        if (clientsFilterLeadStatus) params.append("leadStatus", clientsFilterLeadStatus);

        const response = await fetchWithAuth(
          `${API_URL}/clients?${params.toString()}`,
          {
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
  }, [
    activeSection,
    fetchWithAuthRef,
    clientsPage,
    clientsSearch,
    clientsFilterDateFrom,
    clientsFilterDateTo,
    clientsFilterLeadBucket,
    clientsFilterLeadStatus,
    customersRefreshKey,
  ]);

  // Load analytics when on Dashboard section
  useEffect(() => {
    if (activeSection !== "Dashboard") return;
    if (currentUser?.role === "agent") return;

    loadAnalytics();
  }, [activeSection, fetchWithAuthRef, analyticsDays, currentUser?.role, leadsRefreshKey]);

  // currentUser is guaranteed non-null by parent (page.tsx checks before rendering)
  const user = currentUser!;

  return (
      <main className="min-h-screen bg-[var(--background)] text-[var(--foreground)] lg:flex">
<CrmSidebar
  activeSection={activeSection}
  currentUser={user}
/>

      <div className="flex min-w-0 flex-1 flex-col">


<div className="sticky top-0 z-40 flex min-h-20 items-center justify-end border-b border-[var(--dark-border)] bg-[var(--dark-surface)] px-6 py-4 shadow-sm">
  <div className="flex items-center gap-3">
    <button
      type="button"
      onClick={() => setTheme(theme === "light" ? "dark" : "light")}
      title={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
      aria-label="Toggle theme"
      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--dark-border)] text-[var(--dark-accent)] transition hover:bg-[var(--dark-accent)]/15"
    >
      {theme === "light" ? <Moon size={20} /> : <Sun size={20} />}
    </button>

    <button
      type="button"
      title="Profile"
      aria-label="Profile"
      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--dark-border)] text-[var(--dark-accent)] transition hover:bg-[var(--dark-accent)]/15"
    >
      <UserRound size={20} />
    </button>

    <button
      type="button"
      onClick={onLogout}
      title="Sign out"
      aria-label="Sign out"
      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--dark-border)] text-[var(--dark-accent)] transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400"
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

            {currentUser?.role === "agent" ? (
              <button
                type="button"
                onClick={takeLead}
                disabled={takingLead}
                title="Take Lead (FIFO - oldest unassigned)"
                aria-label="Take Lead"
                className="flex items-center gap-2 h-10 px-4 rounded-xl bg-blue-600 text-white text-sm font-medium transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Zap size={18} />
                <span>Take Lead</span>
                {takingLead && (
                  <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                )}
              </button>
            ) : (
              <div className="rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-4 py-3 text-sm text-[var(--foreground)]">
                Demo dashboard · Sample data
              </div>
            )}
          </header>

          {activeSection === "Dashboard" && (
            <>
              {/* Time range selector */}
              <div className="mt-6 flex items-center gap-4">
                <label className="text-sm text-[var(--secondary)]" htmlFor="analytics-days">
                  Time range:
                </label>
                <select
                  id="analytics-days"
                  value={analyticsDays}
                  onChange={(e) => setAnalyticsDays(Number(e.target.value))}
                  className="h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                >
                  <option value={7}>Last 7 days</option>
                  <option value={30}>Last 30 days</option>
                  <option value={90}>Last 90 days</option>
                </select>
                <button
                  type="button"
                  onClick={exportAnalyticsCsv}
                  disabled={exportingAnalytics || currentUser?.role === "agent"}
                  className="ml-auto h-10 px-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-sm text-[var(--foreground)] hover:bg-[var(--border)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  {exportingAnalytics ? "Exporting..." : "Export CSV"}
                </button>
              </div>

              {/* KPI Row - Stat Tiles */}
              {analyticsLoading ? (
                <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
                  {[...Array(8)].map((_, i) => (
                    <article key={i} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm animate-pulse">
                      <div className="h-4 w-1/3 bg-[var(--border)] rounded mb-3" />
                      <div className="h-8 w-3/4 bg-[var(--border)] rounded" />
                      <div className="mt-2 h-3 w-1/2 bg-[var(--border)] rounded" />
                    </article>
                  ))}
                </div>
              ) : analyticsError ? (
                <div className="mt-8 rounded-2xl border border-red-500/30 bg-red-500/10 p-5 text-red-400 text-sm">
                  Failed to load analytics: {analyticsError}
                  <button
                    type="button"
                    onClick={loadAnalytics}
                    className="ml-4 text-xs underline hover:no-underline"
                  >
                    Retry
                  </button>
                </div>
              ) : analytics ? (
                <>
                  {/* KPI Stat Tiles */}
                  <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" role="region" aria-label="Key Performance Indicators">
                    <StatTile
                      label="Total Leads"
                      value={analytics.kpis.totalLeads.toLocaleString()}
                      trend={
                        analytics.kpis.velocityTrend === "up" ? (
                          <TrendingUp className="w-4 h-4 text-green-500" aria-hidden="true" />
                        ) : analytics.kpis.velocityTrend === "down" ? (
                          <TrendingDown className="w-4 h-4 text-red-500" aria-hidden="true" />
                        ) : (
                          <Minus className="w-4 h-4 text-[var(--secondary)]" aria-hidden="true" />
                        )
                      }
                      trendLabel={
                        analytics.kpis.velocityTrend === "up"
                          ? `+${analytics.kpis.leadVelocity} this period`
                          : analytics.kpis.velocityTrend === "down"
                          ? `${analytics.kpis.leadVelocity} this period`
                          : "No change"
                      }
                      note="All leads in period"
                    />
                    <StatTile
                      label="Active"
                      value={analytics.kpis.activeLeads.toLocaleString()}
                      note="New + Processing"
                    />
                    <StatTile
                      label="Sold"
                      value={analytics.kpis.soldLeads.toLocaleString()}
                      note="Won deals"
                    />
                    <StatTile
                      label="Closed"
                      value={analytics.kpis.closedLeads.toLocaleString()}
                      note="Lost deals"
                    />
                    <StatTile
                      label="Conversion Rate"
                      value={`${analytics.kpis.conversionRate.toFixed(1)}%`}
                      note="Sold / Total Leads"
                    />
                    <StatTile
                      label="Pipeline Value"
                      value={formatCurrency(analytics.kpis.pipelineValue)}
                      note="Active + Quoted deals"
                    />
                    <StatTile
                      label="Avg Deal Size"
                      value={formatCurrency(analytics.kpis.avgDealSize)}
                      note="Sold leads only"
                    />
                    <StatTile
                      label="Lead Velocity"
                      value={analytics.kpis.leadVelocity.toLocaleString()}
                      trend={
                        analytics.kpis.velocityTrend === "up" ? (
                          <TrendingUp className="w-4 h-4 text-green-500" aria-hidden="true" />
                        ) : analytics.kpis.velocityTrend === "down" ? (
                          <TrendingDown className="w-4 h-4 text-red-500" aria-hidden="true" />
                        ) : (
                          <Minus className="w-4 h-4 text-[var(--secondary)]" aria-hidden="true" />
                        )
                      }
                      trendLabel={
                        analytics.kpis.velocityTrend === "up"
                          ? `+${analytics.kpis.leadVelocity} vs prior period`
                          : analytics.kpis.velocityTrend === "down"
                          ? `${analytics.kpis.leadVelocity} vs prior period`
                          : "Flat vs prior period"
                      }
                      note="New leads per week"
                    />
                  </div>

                  {/* Charts Row 1: Status Distribution & Agent Performance */}
                  <div className="mt-8 grid gap-6 lg:grid-cols-2">
                    <StatusDistributionChart
                      data={analytics.statusDistribution}
                      title="Lead Status Distribution"
                      subtitle={`By status (${analytics.kpis.totalLeads} total leads)`}
                    />
                    <AgentPerformanceChart
                      data={analytics.agentPerformance}
                      title="Agent Performance"
                      subtitle="Assigned vs Converted vs Pipeline"
                    />
                  </div>

                  {/* Charts Row 2: Conversion Funnel & Velocity Trend */}
                  <div className="mt-6 grid gap-6 lg:grid-cols-2">
                    <ConversionFunnelChart
                      data={analytics.conversionFunnel}
                      title="Conversion Funnel"
                      subtitle="Lead progression through pipeline stages"
                    />
                    <VelocityTrendChart
                      data={analytics.velocityByWeek}
                      title="Lead Velocity Trend"
                      subtitle={`Weekly new leads over ${analyticsDays} days`}
                    />
                  </div>

                  {/* Charts Row 3: Pipeline by Agent */}
                  {analytics.pipelineByAgent.length > 0 && (
                    <div className="mt-6" role="region" aria-label="Pipeline by Agent">
                      <PipelineByAgentChart
                        data={analytics.pipelineByAgent}
                        title="Pipeline Value by Agent"
                        subtitle="Total pipeline value and lead count per agent"
                      />
                    </div>
                  )}
                </>
              ) : null}
            </>
          )}

          {activeSection === "Lead Pool" && (
            <LeadPool
              accessToken={accessToken ?? ""}
              currentUser={{ role: user.role, isManager: user.isManager ?? false }}
              onClaimed={() => {
                setCurrentPage(1);
                setLeadsRefreshKey((key) => key + 1);
              }}
            />
          )}

          {activeSection === "Active" && (
            <ActiveLeadsView accessToken={accessToken ?? ""} currentUser={user} />
          )}

          {activeSection === "Sold" && (
            <SoldLeadsView accessToken={accessToken ?? ""} currentUser={user} />
          )}

          {activeSection === "Closed" && (
            <ClosedLeadsView accessToken={accessToken ?? ""} currentUser={user} />
          )}

          {activeSection === "Leads" && (
            <LeadsSection
              accessToken={accessToken ?? ""}
              initialLeadId={initialLeadId}
              currentUser={user}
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
              // Edit Flight Details
              editingFlightDetails={editingFlightDetails}
              setEditingFlightDetails={setEditingFlightDetails}
              saveFlightDetails={saveFlightDetails}
              savingFlightDetails={savingFlightDetails}
              flightDetailsMessage={flightDetailsMessage}
              flightDetailsError={flightDetailsError}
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
              onRefresh={() => {
                setCurrentPage(1);
                setLeadsRefreshKey((key) => key + 1);
                if (selectedLead) {
                  loadLeadWorkspace(selectedLead.id);
                }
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
              clientsFilterDateFrom={clientsFilterDateFrom}
              clientsFilterDateTo={clientsFilterDateTo}
              clientsFilterLeadBucket={clientsFilterLeadBucket}
              clientsFilterLeadStatus={clientsFilterLeadStatus}
              setClientsFilterDateFrom={setClientsFilterDateFrom}
              setClientsFilterDateTo={setClientsFilterDateTo}
              setClientsFilterLeadBucket={setClientsFilterLeadBucket}
              setClientsFilterLeadStatus={setClientsFilterLeadStatus}
              selectedClient={selectedClient}
              setSelectedClient={setSelectedClient}
              clientDetailsLoading={clientDetailsLoading}
              clientDetailsError={clientDetailsError}
              openClient={openClient}
              accessToken={accessToken ?? ""}
              currentUser={user}
            />
          ) : activeSection === "Users" && user.role === "admin" ? (
            <section className="mt-8">
              <UsersManagement accessToken={accessToken ?? ""} />
            </section>
          ) : activeSection === "Settings" &&
            currentUser?.role === "admin" ? (
            <SettingsPanel accessToken={accessToken ?? ""} />
          ) : activeSection === "Airlines" &&
            currentUser?.role === "admin" ? (
            <AirlinesSettings accessToken={accessToken ?? ""} />
          ) : null}

          <footer className="mt-8 border-t border-[var(--border)] py-5 text-xs text-[var(--secondary)]">
            Travel CRM · Initial dashboard prototype
          </footer>
        </section>
      </div>
    </main>
  );
}