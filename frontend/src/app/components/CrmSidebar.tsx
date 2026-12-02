"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AuthUser } from "../LoginForm";

export const sectionRoutes: Record<string, string> = {
  Dashboard: "/",
  "Active Leads": "/leads",
  "Sold Leads": "/leads/sold",
  "Closed Leads": "/leads/closed",
  "Lead Pool": "/lead-pool",
  Customers: "/customers",
  Users: "/users",
  Settings: "/settings",
  Airlines: "/airlines",
};

type CrmSidebarProps = {
  activeSection: string;
  currentUser: AuthUser;
};

const navigation = [
  { label: "Dashboard", icon: "D" },
  { label: "Customers", icon: "C" },
];

const leadsSubmenu = [
  { label: "Active Leads", icon: "A" },
  { label: "Sold Leads", icon: "S" },
  { label: "Closed Leads", icon: "C" },
];

export default function CrmSidebar({
  activeSection,
  currentUser,
}: CrmSidebarProps) {
  const router = useRouter();
  const [leadsOpen, setLeadsOpen] = useState(true);
  const isAdminOrManager = currentUser?.role === "admin" || currentUser?.isManager === true;

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-[var(--border)] bg-[var(--surface)] p-5 text-[var(--foreground)] lg:min-h-screen lg:w-64 lg:border-b-0 lg:border-r">
      <div className="mb-10">
        <h1 className="text-xl font-bold tracking-widest text-[var(--foreground)]">
          BUSINESS <span className="text-[var(--accent)]">SKY</span>
        </h1>
        <p className="mt-2 text-xs tracking-wider text-[var(--secondary)]">
          TRAVEL CRM WORKSPACE
        </p>
        <div className="mt-5 h-px w-12 bg-[var(--accent)]" />
      </div>

      <nav className="flex flex-wrap gap-2 lg:flex-col">
        {navigation.map((item) => {
          const isActive = activeSection === item.label;

          return (
            <button
              key={item.label}
              type="button"
              onClick={() => router.push(sectionRoutes[item.label])}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                isActive
                  ? "border-[#C5A059]/40 bg-[#C5A059]/15 text-[#F3E5AB]"
                  : "border-transparent text-[var(--secondary)] hover:border-[#C5A059]/30 hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
              }`}
            >
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold ${
                  isActive
                    ? "bg-[#D4AF37] text-[#0A0A0A]"
                    : "bg-[var(--surface-hover)] text-[#C5A059]"
                }`}
              >
                {item.icon}
              </span>
              {item.label}
            </button>
          );
        })}

        {/* Leads Submenu */}
        <div>
          <button
            type="button"
            onClick={() => setLeadsOpen(!leadsOpen)}
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition w-full ${
              leadsOpen || ["Active Leads", "Sold Leads", "Closed Leads"].includes(activeSection)
                ? "border-[#C5A059]/40 bg-[#C5A059]/15 text-[#F3E5AB]"
                : "border-transparent text-[var(--secondary)] hover:border-[#C5A059]/30 hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
            }`}
          >
            <span className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-hover)] text-xs font-bold text-[#C5A059]">
                L
              </span>
              Leads
            </span>
            <svg
              className={`flex-shrink-0 h-5 w-5 text-[var(--secondary)] transition-transform ${leadsOpen ? "rotate-180" : ""}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {leadsOpen && (
            <div className="mt-1 ml-11 space-y-1 border-l border-[var(--border)] pl-3 lg:pl-11">
              {leadsSubmenu.map((item) => {
                const isActive = activeSection === item.label;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => router.push(sectionRoutes[item.label])}
                    className={`flex items-center gap-3 rounded-xl border px-4 py-2.5 text-left text-sm font-medium transition w-full ${
                      isActive
                        ? "border-[#C5A059]/40 bg-[#C5A059]/15 text-[#F3E5AB]"
                        : "border-transparent text-[var(--secondary)] hover:border-[#C5A059]/30 hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-lg text-[10px] font-bold ${
                        isActive
                          ? "bg-[#D4AF37] text-[#0A0A0A]"
                          : "bg-[var(--surface-hover)] text-[#C5A059]"
                      }`}
                    >
                      {item.icon}
                    </span>
                    {item.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Lead Pool - Admin/Manager only: Agents do NOT see Lead Pool */}
        {isAdminOrManager && (
          <button
            type="button"
            onClick={() => router.push(sectionRoutes["Lead Pool"])}
            className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
              activeSection === "Lead Pool"
                ? "border-[#C5A059]/40 bg-[#C5A059]/15 text-[#F3E5AB]"
                : "border-transparent text-[var(--secondary)] hover:border-[#C5A059]/30 hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
            }`}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-hover)] text-xs font-bold text-[#C5A059]">
              P
            </span>
            Lead Pool
          </button>
        )}

        {currentUser?.role === "admin" && (
          <>
            <button
              type="button"
              onClick={() => router.push(sectionRoutes.Users)}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                activeSection === "Users"
                  ? "border-[#C5A059]/40 bg-[#C5A059]/15 text-[#F3E5AB]"
                  : "border-transparent text-[var(--secondary)] hover:border-[#C5A059]/30 hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
              }`}
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-hover)] text-xs font-bold text-[#C5A059]">
                U
              </span>
              Users
            </button>

            <button
              type="button"
              onClick={() => router.push(sectionRoutes.Settings)}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                activeSection === "Settings"
                  ? "border-[#C5A059]/40 bg-[#C5A059]/15 text-[#F3E5AB]"
                  : "border-transparent text-[var(--secondary)] hover:border-[#C5A059]/30 hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
              }`}
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-hover)] text-xs font-bold text-[#C5A059]">
                S
              </span>
              Settings
            </button>

            <button
              type="button"
              onClick={() => router.push(sectionRoutes.Airlines)}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                activeSection === "Airlines"
                  ? "border-[#C5A059]/40 bg-[#C5A059]/15 text-[#F3E5AB]"
                  : "border-transparent text-[var(--secondary)] hover:border-[#C5A059]/30 hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
              }`}
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-hover)] text-xs font-bold text-[#C5A059]">
                A
              </span>
              Airlines
            </button>
          </>
        )}
      </nav>
    </aside>
  );
}