import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { supabase } from "../services/supabase.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [error, setError] = useState("");
  const generation = useRef(0);

  const loadProfile = useCallback(async (nextSession) => {
    const requestId = ++generation.current;
    if (!nextSession?.user) {
      setSession(null);
      setProfile(null);
      setError("");
      setLoading(false);
      return null;
    }

    setLoading(true);
    setError("");
    setSession(nextSession);
    try {
      const { data: nextProfile, error: profileError } = await supabase
        .from("profiles")
        .select("id,role,business_id,display_name")
        .eq("id", nextSession.user.id)
        .maybeSingle();
      if (profileError) throw new Error("Profil pengguna gagal dimuat.");
      if (!nextProfile) throw new Error("Profil belum disiapkan. Hubungi Super Admin.");

      if (nextProfile.role === "owner" && nextProfile.business_id) {
        const { data: subscription, error: subscriptionError } = await supabase
          .from("subscriptions")
          .select("status")
          .eq("business_id", nextProfile.business_id)
          .maybeSingle();
        if (subscriptionError) throw new Error("Status langganan gagal diperiksa.");
        if (subscription?.status === "pending") {
          const { error: activationError } = await supabase.rpc("start_owner_trial", {
            p_owner_id: nextSession.user.id,
            p_business_id: nextProfile.business_id,
          });
          if (activationError) throw new Error("Aktivasi akun usaha gagal. Hubungi Super Admin.");
        }
      }

      if (generation.current === requestId) setProfile(nextProfile);
      return nextProfile;
    } catch (loadError) {
      if (generation.current === requestId) {
        setProfile(null);
        setError(loadError instanceof Error ? loadError.message : "Sesi pengguna gagal dimuat.");
      }
      return null;
    } finally {
      if (generation.current === requestId) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return undefined;
    }

    let active = true;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) queueMicrotask(() => loadProfile(nextSession));
    });

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) {
        setError("Sesi login tidak dapat diperiksa.");
        setLoading(false);
        return;
      }
      loadProfile(data.session);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
      generation.current += 1;
    };
  }, [loadProfile]);

  const reloadProfile = useCallback((nextSession = session) => loadProfile(nextSession), [loadProfile, session]);

  const value = {
    session,
    user: session?.user ?? null,
    profile,
    loading,
    error,
    configured: Boolean(supabase),
    signIn: (email, password) => supabase.auth.signInWithPassword({ email, password }),
    signOut: () => supabase.auth.signOut(),
    supabase,
    reloadProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth harus digunakan di dalam AuthProvider.");
  return context;
}
