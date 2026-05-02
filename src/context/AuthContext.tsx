/**
 * AuthContext
 *
 * Centralized authentication state for the entire application.
 * Wraps the backend client and exposes the current user session,
 * the matching profile row, and helpers for sign in / sign up / sign out.
 *
 * Important implementation notes:
 *   - We register the auth state listener BEFORE calling getSession() to
 *     avoid race conditions where an event fires before we attach.
 *   - The profile row is fetched lazily from the public.profiles table,
 *     not derived from auth metadata.
 */

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/** Shape of a public.profiles row that we care about on the client. */
export interface Profile {
  id: string;
  username: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (identifier: string, password: string) => Promise<void>;
  signUp: (params: {
    email: string;
    username: string;
    password: string;
    fullName?: string;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  /** Load the profile row that corresponds to the active user. */
  const loadProfile = async (userId: string) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, username, email, full_name, avatar_url")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.error("Failed to load profile", error);
      return;
    }
    setProfile(data ?? null);
  };

  useEffect(() => {
    // Step 1: subscribe to future auth state changes first.
    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession);
        setUser(nextSession?.user ?? null);

        // Defer profile fetch to avoid blocking the auth callback.
        if (nextSession?.user) {
          setTimeout(() => loadProfile(nextSession.user.id), 0);
        } else {
          setProfile(null);
        }
      }
    );

    // Step 2: read the existing session (if any) on mount.
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user) {
        loadProfile(data.session.user.id);
      }
      setLoading(false);
    });

    return () => subscription.subscription.unsubscribe();
  }, []);

  /**
   * Sign in supports either an email address or a username as the identifier.
   * If a username is supplied we resolve it to the matching email first.
   */
  const signIn = async (identifier: string, password: string) => {
    let email = identifier.trim();

    if (!email.includes("@")) {
      const { data, error } = await supabase
        .from("profiles")
        .select("email")
        .eq("username", email)
        .maybeSingle();

      if (error || !data) {
        throw new Error("اسم المستخدم غير موجود");
      }
      email = data.email;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
  };

  /**
   * Sign up validates that the desired username is unique before creating
   * the auth account. The matching profile row is created automatically
   * by a database trigger using the metadata supplied here.
   */
  const signUp = async ({
    email,
    username,
    password,
    fullName,
  }: {
    email: string;
    username: string;
    password: string;
    fullName?: string;
  }) => {
    // Pre-flight uniqueness check for username (email uniqueness is
    // enforced by the auth provider itself).
    const { data: existing } = await supabase
      .from("profiles")
      .select("id")
      .eq("username", username)
      .maybeSingle();

    if (existing) {
      throw new Error("اسم المستخدم محجوز، اختر اسما اخر");
    }

    const redirectUrl = `${window.location.origin}/`;
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          username,
          full_name: fullName ?? null,
        },
      },
    });
    if (error) throw error;
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const refreshProfile = async () => {
    if (user) await loadProfile(user.id);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        signIn,
        signUp,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}