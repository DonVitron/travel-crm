
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import CrmSidebar from "../../components/CrmSidebar";
import CreateLeadForm from "../../CreateLeadForm";
import BackendStatus from "../../BackendStatus";
import type { AuthUser } from "../../LoginForm";

export default function CreateLeadPage() {
  const router = useRouter();

  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    const token = sessionStorage.getItem("accessToken");
    const storedUser = sessionStorage.getItem("currentUser");

    if (!token || !storedUser) {
      router.replace("/");
      return;
    }

    try {
      const user = JSON.parse(storedUser) as AuthUser;

      if (
        typeof user.id !== "string" ||
        (user.role !== "admin" && user.role !== "agent")
      ) {
        throw new Error("Invalid user session");
      }

      setCurrentUser(user);
      setAccessToken(token);
      setCheckingSession(false);
    } catch {
      sessionStorage.removeItem("currentUser");
      router.replace("/");
    }
  }, [router]);

  function handleLogout() {
    sessionStorage.removeItem("accessToken");
    sessionStorage.removeItem("currentUser");
    setAccessToken(null);
    setCurrentUser(null);
    router.replace("/");
  }

  if (checkingSession || !accessToken || !currentUser) {
    return null;
  }

  return (
    <>
      <div className="min-h-screen bg-slate-50 lg:flex">
        <CrmSidebar
          activeSection="Leads"
          currentUser={currentUser}
          onLogout={handleLogout}
        />

        <main className="min-w-0 flex-1 p-5 lg:p-8">
          <div className="mx-auto max-w-5xl">
            <button
              type="button"
              onClick={() => router.push("/leads")}
              className="mb-5 text-sm font-medium text-slate-500 hover:text-slate-900"
            >
              ← Back to Leads
            </button>

            <CreateLeadForm
              accessToken={accessToken}
              onCreated={(leadId) => router.replace(`/leads/${leadId}`)}
            />
          </div>
        </main>
      </div>

      <div className="fixed bottom-4 right-4 z-50">
        <BackendStatus />
      </div>
    </>
  );
}
