"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { fetchProfile, login, logout, restoreSession } from "@/lib/api/auth";
import { onSessionExpired } from "@/lib/api/session-events";
import type { AuthProfile } from "@/lib/api/types";

export type SessionState =
  | { status: "loading" }
  | { status: "authenticated"; user: AuthProfile }
  | {
      status: "unauthenticated";
      reason: "none" | "expired" | "signed-out" | "signout-incomplete";
    }
  | { status: "error"; error: unknown };

interface SessionContextValue {
  state: SessionState;
  signIn: (email: string, password: string) => Promise<AuthProfile>;
  signOut: () => Promise<{ revoked: boolean }>;
  retry: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Restores the session from the HttpOnly refresh cookie. Concurrent calls
  // (React StrictMode runs effects twice in development) share one refresh
  // request inside the API client, so the rotating token is used only once.
  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });

    restoreSession()
      .then((user) => {
        if (cancelled) return;
        setState(
          user
            ? { status: "authenticated", user }
            : { status: "unauthenticated", reason: "none" },
        );
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ status: "error", error });
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  useEffect(
    () =>
      onSessionExpired(() => {
        if (mounted.current) {
          setState({ status: "unauthenticated", reason: "expired" });
        }
      }),
    [],
  );

  const signIn = useCallback(async (email: string, password: string) => {
    await login(email, password);

    try {
      const user = await fetchProfile();
      setState({ status: "authenticated", user });
      return user;
    } catch (error) {
      // A session whose profile cannot be trusted (for example an unknown
      // role) is closed on the server as well as locally.
      await logout();
      throw error;
    }
  }, []);

  const signOut = useCallback(async () => {
    const result = await logout();
    setState({
      status: "unauthenticated",
      reason: result.revoked ? "signed-out" : "signout-incomplete",
    });
    return result;
  }, []);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  const value = useMemo(
    () => ({ state, signIn, signOut, retry }),
    [state, signIn, signOut, retry],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession must be used inside SessionProvider.");
  return context;
}
