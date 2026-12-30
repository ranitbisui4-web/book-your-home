"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import type { AppRole } from "@/lib/store/types";

export interface SessionUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  language: "en" | "bn";
  course: string;
  semester: number;
  roles: AppRole[];
  emailAlerts: boolean;
  pushAlerts: boolean;
  strikeCount: number;
  blockedUntil: string | null;
  banned: boolean;
}

interface AuthContextValue {
  user: SessionUser | null;
  availableDemoUsers: Array<{
    id: string;
    fullName: string;
    email: string;
    roles: AppRole[];
  }>;
  loading: boolean;
  refresh: () => Promise<void>;
  switchDemoUser: (userId: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  availableDemoUsers: [],
  loading: true,
  refresh: async () => {},
  switchDemoUser: async () => {},
  logout: async () => {}
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [availableDemoUsers, setAvailableDemoUsers] = useState<
    Array<{ id: string; fullName: string; email: string; roles: AppRole[] }>
  >([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          user: SessionUser | null;
          demoUsers: Array<{ id: string; fullName: string; email: string; roles: AppRole[] }>;
        };
        setUser(data.user);
        setAvailableDemoUsers(data.demoUsers);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const switchDemoUser = async (userId: string) => {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId })
    });
    if (res.ok) {
      await refresh();
    }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    await refresh();
  };

  return (
    <AuthContext.Provider value={{ user, availableDemoUsers, loading, refresh, switchDemoUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
