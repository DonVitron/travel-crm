"use client";

import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "./components/ToastProvider";

export type AuthUser = {
  id: string;
  email: string;
  fullName: string;
  role: "admin" | "agent";
  department: string | null;
  isManager: boolean;
};

type AuthContextType = {
  accessToken: string | null;
  currentUser: AuthUser | null;
  login: (accessToken: string, user: AuthUser) => void;
  logout: () => void;
  fetchWithAuth: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  isLoading: boolean;
};

const AuthContext = createContext<AuthContextType | null>(null);

const API_URL = "http://localhost:3001";

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Initialize from sessionStorage on mount
  useEffect(() => {
    const storedToken = sessionStorage.getItem("accessToken");
    const storedUser = sessionStorage.getItem("currentUser");

    setAccessToken(storedToken);

    if (storedUser) {
      try {
        const parsed = JSON.parse(storedUser) as AuthUser;
        if (
          typeof parsed.id === "string" &&
          (parsed.role === "admin" || parsed.role === "agent")
        ) {
          setCurrentUser(parsed);
        }
      } catch {
        sessionStorage.removeItem("currentUser");
      }
    }

    setIsLoading(false);
  }, []);

  const login = useCallback((token: string, user: AuthUser) => {
    sessionStorage.setItem("accessToken", token);
    sessionStorage.setItem("currentUser", JSON.stringify(user));
    setAccessToken(token);
    setCurrentUser(user);
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem("accessToken");
    sessionStorage.removeItem("currentUser");
    setAccessToken(null);
    setCurrentUser(null);
  }, []);

  const fetchWithAuth = useCallback(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      if (!accessToken) {
        // No token - redirect to login
        logout();
        router.push("/");
        showToast({ message: "Session expired, please log in again", type: "error", duration: 5000 });
        throw new Error("Not authenticated");
      }

      const headers = new Headers(init?.headers);
      headers.set("Authorization", `Bearer ${accessToken}`);

      const response = await fetch(input, {
        ...init,
        headers,
        cache: "no-store",
      });

      if (response.status === 401) {
        // Token expired or invalid - clear session and redirect
        logout();
        router.push("/");
        showToast({ message: "Session expired, please log in again", type: "error", duration: 5000 });
        throw new Error("Unauthorized");
      }

      return response;
    },
    [accessToken, logout, router, showToast]
  );

  return (
    <AuthContext.Provider value={{ accessToken, currentUser, login, logout, fetchWithAuth, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}