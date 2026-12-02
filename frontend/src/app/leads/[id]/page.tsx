"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import CrmDashboard from "../../CrmDashboard";
import BackendStatus from "../../BackendStatus";
import type { AuthUser } from "../../LoginForm";
import { ToastProvider } from "../../components/ToastProvider";


function LeadWorkspaceContent() {
  const router = useRouter();
  const params = useParams<{ id: string }>();

  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  const leadId = Number(params.id);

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

  if (!Number.isSafeInteger(leadId) || leadId <= 0) {
    return <p className="p-8">Invalid Lead ID.</p>;
  }

  if (checkingSession || !accessToken || !currentUser) {
    return null;
  }

  return (
    <>
      <ToastProvider>
        <CrmDashboard
          accessToken={accessToken}
          currentUser={currentUser}
          onLogout={handleLogout}
          initialSection="Leads"
          initialLeadId={leadId}
        />
      </ToastProvider>

      <div className="fixed bottom-4 right-4 z-50">
        <BackendStatus />
      </div>
    </>
  );
}

export default function LeadWorkspacePage() {
  return (
    <Suspense fallback={null}>
      <LeadWorkspaceContent />
    </Suspense>
  );
}

