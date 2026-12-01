/**
 * Client Supabase mobile.
 * Session stockée dans le trousseau sécurisé (Keychain iOS / Keystore
 * Android) via expo-secure-store, découpée en morceaux (limite ~2 Ko par
 * entrée). Seule la clé PUBLIQUE est embarquée.
 */
import "react-native-url-polyfill/auto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppState } from "react-native";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isConfigured } from "./env";
import { secureChunkedStorage } from "./secureSession";

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!isConfigured) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { storage: secureChunkedStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      realtime: { params: { eventsPerSecond: 20 } },
    });
    // Rafraîchissement du jeton seulement au premier plan (recommandation Supabase pour React Native).
    AppState.addEventListener("change", (state) => {
      if (state === "active") client?.auth.startAutoRefresh();
      else client?.auth.stopAutoRefresh();
    });
  }
  return client;
}
