"use client";

import { useRouter } from "next/navigation";
import type { AuthUser } from "../LoginForm";

export const sectionRoutes: Record<string, string> = {
  Dashboard: "/",
  Leads: "/leads",
  "Lead Pool": "/lead-pool",
  Customers: "/customers",
  Users: "/users",
};

type CrmSidebarProps = {
  activeSection: string;
  currentUser: AuthUser;
  onLogout: () => void;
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
  onLogout,
}: CrmSidebarProps) {
  const router = useRouter();

  return (
    <aside className="flex w-full flex-col border-b border-slate-200 bg-white p-5 lg:min-h-screen lg:w-64 lg:border-b-0 lg:border-r">
      <div className="mb-8">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Travel CRM
        </h1>
        <p className="mt-1 text-sm text-slate-500">Workspace</p>
      </div>

      <nav className="flex flex-wrap gap-2 lg:flex-col">
        {navigation.map((item) => {
          const isActive = activeSection === item.label;

          return (
            <button
              key={item.label}
              type="button"
              onClick={() => router.push(sectionRoutes[item.label])}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition ${
                isActive
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-xs font-bold">
                {item.icon}
              </span>
              {item.label}
            </button>
          );
        })}

        {currentUser?.id === "1" && currentUser?.role === "admin" && (
          <button
            type="button"
            onClick={() => router.push(sectionRoutes.Users)}
            className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition ${
              activeSection === "Users"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-xs font-bold">
              U
            </span>
            Users
          </button>
        )}
      </nav>

      <div className="mt-8 rounded-xl bg-slate-50 p-4 lg:mt-auto">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Access
        </p>
        <p className="mt-2 text-sm font-medium text-slate-700">
          {currentUser?.role === "admin" ? "Administrator" : "Agent"}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {currentUser?.email}
        </p>
      </div>

      <button
        type="button"
        onClick={onLogout}
        className="mt-4 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
      >
        Sign out
      </button>
    </aside>
  );
}