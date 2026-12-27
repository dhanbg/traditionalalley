"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { AppSession } from "@/auth";
import { neonAuthClient } from "./client";

type SessionContextValue = {
  data: AppSession | null;
  status: "loading" | "authenticated" | "unauthenticated";
  update: () => Promise<AppSession | null>;
};

const SessionContext = createContext<SessionContextValue>({
  data: null,
  status: "loading",
  update: async () => null,
});

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppSession | null>(null);
  const [status, setStatus] = useState<"loading" | "authenticated" | "unauthenticated">("loading");

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      if (!res.ok) {
        setData(null);
        setStatus("unauthenticated");
        return null;
      }
      const json = await res.json().catch(() => null);
      if (json?.user?.email) {
        setData(json);
        setStatus("authenticated");
        return json;
      }
      setData(null);
      setStatus("unauthenticated");
      return null;
    } catch {
      setData(null);
      setStatus("unauthenticated");
      return null;
    }
  }, []);

  useEffect(() => {
    refresh();
    const onFocus = () => refresh();
    const onAuthEvent = () => refresh();
    window.addEventListener("focus", onFocus);
    window.addEventListener("ta-auth-change", onAuthEvent);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("ta-auth-change", onAuthEvent);
    };
  }, [refresh]);

  const value = useMemo(
    () => ({ data, status, update: refresh }),
    [data, status, refresh]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  return useContext(SessionContext);
}

export type SignInOptions = {
  callbackUrl?: string;
  email?: string;
  password?: string;
  redirect?: boolean;
};

export async function signIn(provider?: string, options: SignInOptions = {}) {
  if (!provider) {
    if (typeof window !== "undefined") {
      const target = options?.callbackUrl
        ? `/login?callbackUrl=${encodeURIComponent(options.callbackUrl)}`
        : "/login";
      window.location.href = target;
    }
    return undefined;
  }

  if (provider === "credentials") {
    const res = await fetch("/api/auth/legacy-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: options?.email || "",
        password: options?.password || "",
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.ok) {
      return { error: json?.error || "Invalid credentials", ok: false, status: res.status };
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("ta-auth-change"));
      if (options?.redirect !== false) {
        window.location.href = options?.callbackUrl || "/";
      }
    }
    return { error: null, ok: true, status: 200, migrated: Boolean(json?.migrated) };
  }

  const rawCb = options?.callbackUrl || "/";
  const callbackURL =
    typeof window !== "undefined" && rawCb.startsWith("/")
      ? `${window.location.origin}${rawCb}`
      : rawCb;
  const result = await neonAuthClient.signIn.social({
    provider,
    callbackURL,
  });
  return result;
}

export type SignOutOptions = {
  callbackUrl?: string;
  redirect?: boolean;
};

export async function signOut(options: SignOutOptions = {}) {
  try {
    await neonAuthClient.signOut();
  } catch (err) {
    console.warn("signOut warning:", err);
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("ta-auth-change"));
    if (options?.redirect !== false) {
      window.location.href = options?.callbackUrl || "/";
    }
  }
}

export async function getProviders() {
  return {
    google: { id: "google", name: "Google", type: "oauth" },
    credentials: { id: "credentials", name: "Email", type: "credentials" },
  };
}
