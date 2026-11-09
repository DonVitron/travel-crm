"use client";

import { useRouter } from "next/navigation";
import type { AuthUser } from "../LoginForm";

export const sectionRoutes: Record<string, string> = {
  Dashboard: "/",
  Leads: "/leads",
  "Lead Pool": "/lead-pool",
  Customers: "/customers",
  Users: "/users",
  Settings: "/settings",
};

type CrmSidebarProps = {
  activeSection: string;
  currentUser: AuthUser;
};

const navigation = [
  { label: "Dashboard", icon: "D" },
  { label: "Leads", icon: "L" },
  { label: "Lead Pool", icon: "P" },
  { label: "Customers", icon: "C" },
];

export default function CrmSidebar({
  activeSection,
  currentUser,
}: CrmSidebarProps) {
  const router = useRouter();

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-[var(--border)] bg-[var(--surface)] p-5 text-[var(--foreground)] lg:min-h-screen lg:w-64 lg:border-b-0 lg:border-r">
      <div className="mb-10">
        <h1 className="text-xl font-bold tracking-widest text-[var(--foreground)]">
          BUSINESS <span className="text-[#C5A059]">SKY</span>
        </h1>
        <p className="mt-2 text-xs tracking-wider text-[var(--secondary)]">
          TRAVEL CRM WORKSPACE
        </p>
        <div className="mt-5 h-px w-12 bg-[#C5A059]" />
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

        {currentUser?.id === "1" && currentUser?.role === "admin" && (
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
          </>
        )}
      </nav>
    </aside>
  );
}