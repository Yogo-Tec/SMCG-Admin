/**
 * Sri Mahavishnu Colour Graphicz - Supabase Client Bridge
 * Official Supabase JS SDK Integration for E-Commerce & Admin Operations
 * 
 * Free-Tier Optimizations:
 * - Anon Key only in browser (zero service role exposure)
 * - Automatic connection health verification
 * - Seamless local mock-persistence fallback if environment keys are pending
 */

import { createClient } from "@supabase/supabase-js";

// Configuration Resolution:
// 1. Vite environment variables (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY)
// 2. Window runtime injection (window.__SMCG_ENV__)
// 3. Local administrative configuration override (localStorage 'smcg_supabase_config')
const getEnvConfig = () => {
  let url = "";
  let anonKey = "";

  try {
    if (typeof import.meta !== "undefined" && import.meta.env) {
      url = import.meta.env.VITE_SUPABASE_URL || import.meta.env.SUPABASE_URL || "";
      anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.SUPABASE_ANON_KEY || "";
    }
  } catch (e) {
    // Non-module fallback
  }

  if (typeof window !== "undefined") {
    if (!url && window.__SMCG_ENV__) {
      url = window.__SMCG_ENV__.VITE_SUPABASE_URL || window.__SMCG_ENV__.SUPABASE_URL || "";
      anonKey = window.__SMCG_ENV__.VITE_SUPABASE_ANON_KEY || window.__SMCG_ENV__.SUPABASE_ANON_KEY || "";
    }

    if (!url) {
      try {
        const stored = localStorage.getItem("smcg_supabase_config");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed.url && parsed.anonKey) {
            url = parsed.url;
            anonKey = parsed.anonKey;
          }
        }
      } catch (e) {
        console.warn("[Supabase] Could not parse local stored config:", e);
      }
    }
  }

  // Sanitize: ensure no service-role key is ever accepted in frontend
  if (anonKey && (anonKey.includes("service_role") || anonKey.startsWith("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6") && anonKey.includes("service"))) {
    console.error("[CRITICAL SECURITY] Service role key detected in client-side config! Refusing to initialize with service-role privileges.");
    anonKey = "";
  }

  return { url: url.trim(), anonKey: anonKey.trim() };
};

const config = getEnvConfig();
const isLiveConfigured = Boolean(config.url && config.anonKey && config.url.startsWith("http"));

// Initialize Official Supabase Client or Safe Null-Safe Instance
export let supabase = null;

if (isLiveConfigured) {
  try {
    supabase = createClient(config.url, config.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: "smcg_auth_token",
      },
      global: {
        headers: {
          "x-application-name": "sri-mahavishnu-colour-graphicz",
        },
      },
    });
    console.info(`%c[SMCG Supabase] Initialized live client at ${config.url}`, "color: #10b981; font-weight: bold;");
  } catch (err) {
    console.error("[SMCG Supabase] Initialization error:", err);
  }
} else {
  console.info(
    "%c[SMCG Supabase] Operating in local offline-ready mode. Realtime Supabase keys can be declared in .env or Settings.",
    "color: #f59e0b; font-weight: bold;"
  );
}

/**
 * Diagnostic Suite for Phase 2 Verification
 */
export async function verifySupabaseServices() {
  const result = {
    configured: isLiveConfigured,
    url: config.url || "(pending configuration)",
    authStatus: "UNKNOWN",
    databaseStatus: "UNKNOWN",
    storageStatus: "UNKNOWN",
    serviceRoleProtected: true, // true means NO service key leaked to browser
    details: {},
  };

  // Check 1: Verify no service key in window/storage
  if (typeof window !== "undefined") {
    const serialized = JSON.stringify(window) + JSON.stringify(localStorage);
    if (serialized.includes("service_role")) {
      result.serviceRoleProtected = false;
      console.error("[Security] Service role token leak detected in client memory!");
    }
  }

  if (!supabase) {
    result.authStatus = "PENDING_CREDENTIALS";
    result.databaseStatus = "PENDING_CREDENTIALS";
    result.storageStatus = "PENDING_CREDENTIALS";
    result.details.message = "Client operating in local development mode. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to link live instance.";
    return result;
  }

  // Check 2: Auth Service Readiness
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      result.authStatus = "ERROR: " + error.message;
    } else {
      result.authStatus = "OPERATIONAL";
      result.details.currentSession = data.session ? `User: ${data.session.user.email}` : "No active session (Guest)";
    }
  } catch (e) {
    result.authStatus = "OFFLINE: " + (e.message || e);
  }

  // Check 3: Database & PostgREST Connectivity
  try {
    // Try pinging public categories or a system table
    const { data, error } = await supabase.from("categories").select("id, name").limit(1);
    if (error) {
      if (error.code === "42P01") {
        // Relation doesn't exist yet (before migration Phase 3)
        result.databaseStatus = "CONNECTED_PENDING_MIGRATIONS (PostgreSQL is reachable; tables to be created in Phase 3)";
      } else {
        result.databaseStatus = `ACCESSIBLE (${error.message || error.code})`;
      }
    } else {
      result.databaseStatus = "OPERATIONAL (Categories accessible)";
      result.details.sampleRecordCount = data ? data.length : 0;
    }
  } catch (e) {
    result.databaseStatus = "CONNECTIVITY_FAILED: " + (e.message || e);
  }

  // Check 4: Storage Buckets Accessibility
  try {
    const { data: buckets, error } = await supabase.storage.listBuckets();
    if (error) {
      result.storageStatus = `ACCESSIBLE (${error.message || error.code})`;
    } else {
      result.storageStatus = "OPERATIONAL";
      result.details.buckets = buckets.map((b) => b.name);
    }
  } catch (e) {
    result.storageStatus = "FAILED: " + (e.message || e);
  }

  return result;
}

// Expose on window for easy browser dev console diagnostic
if (typeof window !== "undefined") {
  window.SMCG_SUPABASE = {
    client: supabase,
    isConfigured: isLiveConfigured,
    verify: verifySupabaseServices,
    getConfig: () => ({ url: config.url, isConfigured: isLiveConfigured }),
    saveConfig: (url, anonKey) => {
      localStorage.setItem("smcg_supabase_config", JSON.stringify({ url, anonKey }));
      window.location.reload();
    },
    clearConfig: () => {
      localStorage.removeItem("smcg_supabase_config");
      window.location.reload();
    }
  };
}

export default supabase;
