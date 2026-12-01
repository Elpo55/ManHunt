/**
 * Session et profil. Invité (connexion anonyme, aucune donnée personnelle)
 * ou e-mail + mot de passe ; un invité peut lier un e-mail pour garder son profil.
 */
import type { Session } from "@supabase/supabase-js";
import { AppError, SAFETY_RULES_VERSION, toAppError } from "@traque/shared";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Profile } from "./api";
import { isConfigured } from "./env";
import { stopTracking } from "./location/tracking";
import { getSupabase } from "./supabase";

interface AuthCtx {
  ready: boolean;
  configured: boolean;
  session: Session | null;
  profile: Profile | null;
  /** Échec du chargement du profil (réseau, serveur) : l'interface propose de réessayer. */
  profileError: AppError | null;
  refreshProfile: () => Promise<void>;
  signInGuest: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (email: string, password: string) => Promise<{ needsConfirmation: boolean }>;
  linkEmail: (email: string, password: string) => Promise<void>;
  /** Code à 6 chiffres reçu par e-mail (création de compte, ajout d'e-mail, mot de passe oublié). */
  verifyEmailCode: (email: string, code: string, type: EmailCodeType) => Promise<void>;
  resendEmailCode: (email: string, type: "signup" | "email_change") => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  setNewPassword: (password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export type EmailCodeType = "signup" | "email_change" | "recovery";

const Ctx = createContext<AuthCtx | null>(null);

function authError(e: { message?: string } | null): AppError {
  const m = e?.message ?? "";
  const map: [RegExp, string][] = [
    [/Anonymous sign-ins are disabled/i, "Le mode invité est désactivé sur le serveur (Supabase > Authentication > Sign In / Providers)."],
    [/Invalid login credentials/i, "E-mail ou mot de passe incorrect."],
    [/Email not confirmed/i, "E_EMAIL_NOT_CONFIRMED"],
    [/Token has expired or is invalid|otp_expired|invalid.*(otp|token)/i, "E_CODE_INVALID"],
    [/For security purposes, you can only request this after/i, "Patientez une minute avant de redemander un code."],
    [/New password should be different/i, "Le nouveau mot de passe doit être différent de l'ancien."],
    [/Unable to validate email address|invalid format/i, "Adresse e-mail invalide."],
    [/already registered/i, "Un compte existe déjà avec cet e-mail."],
    [/rate limit/i, "Trop de tentatives. Réessayez dans quelques minutes."],
    [/Password should be/i, "Mot de passe trop court (8 caractères minimum)."],
  ];
  for (const [re, text] of map) if (re.test(m)) {
    if (/^E_[A-Z_]+$/.test(text)) return new AppError(text);
    const err = new AppError("E_AUTH");
    err.message = text;
    return err;
  }
  const err = toAppError(e);
  if (m && err.code === "E_INTERNAL") err.message = m;
  return err;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!isConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileError, setProfileError] = useState<AppError | null>(null);

  const activeUid = useRef<string | null>(null);
  const requestId = useRef(0);
  const invalidateProfile = useCallback(() => { requestId.current++; }, []);

  const loadProfile = useCallback(async (uid: string | undefined) => {
    const sb = getSupabase();
    if (!sb || !uid || activeUid.current !== uid) return;
    const request = ++requestId.current;
    const current = () => activeUid.current === uid && requestId.current === request;
    // Le profil est créé par un déclencheur à l'inscription : on retente
    // brièvement s'il n'est pas encore visible, puis on signale l'échec
    // au lieu de rester indéfiniment sur « Chargement ».
    for (let attempt = 0; attempt < 3 && current(); attempt++) {
      try {
        const { data, error } = await sb.from("profiles").select("*").eq("id", uid).maybeSingle();
        if (!current()) return;
        if (error) throw error;
        if (data) {
          setProfile(data as Profile);
          setProfileError(null);
          return;
        }
      } catch (e) {
        if (!current()) return;
        if (attempt === 2) {
          setProfile(null);
          setProfileError(toAppError(e));
          return;
        }
      }
      if (attempt < 2) await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
    }
    if (!current()) return;
    setProfile(null);
    setProfileError(new AppError("E_PROFILE_MISSING"));
  }, []);

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    let loadTimer: ReturnType<typeof setTimeout> | undefined;
    const { data: sub } = sb.auth.onAuthStateChange((event, s) => {
      const uid = s?.user.id ?? null;
      const changed = uid !== activeUid.current;
      if (changed) {
        if (activeUid.current) void stopTracking();
        activeUid.current = uid;
        invalidateProfile();
        setProfile(null);
        setProfileError(null);
      }
      setSession(s);
      setReady(true);
      if (uid && (changed || event === "INITIAL_SESSION" || event === "USER_UPDATED")) {
        // Appelle PostgREST après la notification Auth pour libérer le verrou du SDK.
        clearTimeout(loadTimer);
        loadTimer = setTimeout(() => void loadProfile(uid), 0);
      }
    });
    return () => {
      clearTimeout(loadTimer);
      invalidateProfile();
      activeUid.current = null;
      sub.subscription.unsubscribe();
    };
  }, [invalidateProfile, loadProfile]);

  const value = useMemo<AuthCtx>(() => {
    const sb = () => {
      const c = getSupabase();
      if (!c) throw new AppError("E_NOT_CONFIGURED");
      return c;
    };
    return {
      ready,
      configured: isConfigured,
      session,
      profile,
      profileError,
      refreshProfile: () => loadProfile(session?.user.id),
      signInGuest: async () => {
        const { error } = await sb().auth.signInAnonymously();
        if (error) throw authError(error);
      },
      signInEmail: async (email, password) => {
        const { error } = await sb().auth.signInWithPassword({ email, password });
        if (error) throw authError(error);
      },
      signUpEmail: async (email, password) => {
        const { data, error } = await sb().auth.signUp({ email, password });
        if (error) throw authError(error);
        return { needsConfirmation: !data.session };
      },
      linkEmail: async (email, password) => {
        // Mot de passe enregistré tout de suite ; l'e-mail n'est lié qu'après saisie du code reçu.
        const { error } = await sb().auth.updateUser({ email, password });
        if (error) throw authError(error);
      },
      verifyEmailCode: async (email, code, type) => {
        const { data, error } = await sb().auth.verifyOtp({ email, token: code, type });
        if (error) throw authError(error);
        await loadProfile(data.user?.id);
      },
      resendEmailCode: async (email, type) => {
        const { error } = await sb().auth.resend({ email, type });
        if (error) throw authError(error);
      },
      requestPasswordReset: async (email) => {
        const { error } = await sb().auth.resetPasswordForEmail(email);
        if (error) throw authError(error);
      },
      setNewPassword: async (password) => {
        const { error } = await sb().auth.updateUser({ password });
        if (error) throw authError(error);
      },
      signOut: async () => {
        await stopTracking(); // aucun partage ne survit à une déconnexion
        const { error } = await sb().auth.signOut();
        if (error) throw authError(error);
      },
    };
  }, [ready, session, profile, profileError, loadProfile]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Premier lancement à (re)faire : pseudo manquant ou règles de sécurité pas encore acceptées dans leur version actuelle. */
export function needsOnboarding(profile: Profile | null): boolean {
  if (!profile) return false;
  return !profile.username || (profile.safety_version ?? 0) < SAFETY_RULES_VERSION;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth hors AuthProvider");
  return c;
}
