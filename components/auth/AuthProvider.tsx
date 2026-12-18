"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

type AuthContextValue = {
  client: SupabaseClient | null;
  session: Session | null;
  isLoading: boolean;
  configurationError: string;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  url,
  publicKey,
  children,
}: {
  url: string;
  publicKey: string;
  children: ReactNode;
}) {
  const [client, setClient] = useState<SupabaseClient | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(url && publicKey));
  const [sessionError, setSessionError] = useState("");
  const configurationError = !url || !publicKey
    ? "Supabase URL or public key is missing from the server environment."
    : sessionError;

  useEffect(() => {
    const supabase = createBrowserSupabaseClient(url, publicKey);
    if (!supabase) return;

    let active = true;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      setClient(supabase);
      if (error) setSessionError("Could not restore the saved session. Please try again.");
      setSession(data.session);
      setIsLoading(false);
    }).catch(() => {
      if (!active) return;
      setClient(supabase);
      setSessionError("Could not restore the saved session. Please try again.");
      setIsLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setIsLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [url, publicKey]);

  const value = useMemo<AuthContextValue>(() => ({
    client,
    session,
    isLoading,
    configurationError,
    signOut: async () => {
      if (!client) return;
      const { error } = await client.auth.signOut();
      if (error) throw error;
    },
  }), [client, session, isLoading, configurationError]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider.");
  return value;
}
