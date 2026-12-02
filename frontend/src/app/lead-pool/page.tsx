
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import CrmDashboard from "../CrmDashboard";
import BackendStatus from "../BackendStatus";
import type { AuthUser } from "../LoginForm";
import { ToastProvider } from "../components/ToastProvider";

export default function LeadPoolPage() {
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
      const isAdminOrManager = user.role === "admin" || user.isManager === true;

      if (
        typeof user.id !== "string" ||
        !isAdminOrManager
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
      <ToastProvider>
        <CrmDashboard
          accessToken={accessToken}
          currentUser={currentUser}
          onLogout={handleLogout}
          initialSection="Lead Pool"
        />
      </ToastProvider>

      <div className="fixed bottom-4 right-4 z-50">
        <BackendStatus />
      </div>
    </>
  );
}
