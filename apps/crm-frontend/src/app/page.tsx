"use client";

import { AuthProvider, useAuth } from "./AuthProvider";
import CrmDashboard from "./CrmDashboard";
import BackendStatus from "./BackendStatus";
import LoginForm from "./LoginForm";
import { ToastProvider } from "./components/ToastProvider";

function DashboardContent() {
  const { currentUser, logout, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  if (!currentUser) {
    return <LoginForm />;
  }

  return (
    <CrmDashboard
      currentUser={currentUser}
      onLogout={logout}
    />
  );
}

export default function Home() {
  return (
    <>
      <ToastProvider>
        <AuthProvider>
          <DashboardContent />
        </AuthProvider>
      </ToastProvider>

      <div className="fixed bottom-4 right-4 z-50">
        <BackendStatus />
      </div>
    </>
  );
}