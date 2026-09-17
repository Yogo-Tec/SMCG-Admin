/**
 * Sri Mahavishnu Colour Graphicz - Admin Authentication Module
 * Supabase-Powered Cloud Access Control with Real Backend & Email Verification
 * 
 * Credentials and authentication are strictly executed via Supabase Auth.
 * Zero plaintext or client-side stored passwords.
 */

import { supabase } from "./supabase-client.js";

// Local session key for storing the authenticated token state
const LOCAL_SESSION_KEY = "smcg_admin_session";

/**
 * Super Admin Identity Constants
 */
export const SUPER_ADMIN_CONFIG = {
  username: "Colour Graphicz",
  email: "colourgraphiczdesigner@gmail.com",
  role: "Super Admin",
  authorizedEmails: [
    "colourgraphiczdesigner@gmail.com",
    "srimahavishnutraders56@gmail.com"
  ]
};

/**
 * Admin Auth Controller Class
 */
export class AdminAuth {
  constructor() {
    this.currentUser = null;
    this.session = null;
    this.isLiveSupabase = Boolean(supabase && typeof supabase.auth !== "undefined");
  }

  /**
   * Check if user is an authorized Super Admin
   */
  isSuperAdmin(user) {
    if (!user || !user.email) return false;
    const cleanEmail = user.email.trim().toLowerCase();
    return SUPER_ADMIN_CONFIG.authorizedEmails.includes(cleanEmail);
  }

  /**
   * Clear all session data from client storage
   */
  clearSession() {
    localStorage.removeItem(LOCAL_SESSION_KEY);
    sessionStorage.removeItem(LOCAL_SESSION_KEY);
    localStorage.removeItem("sm_admin_user");
    sessionStorage.removeItem("sm_admin_user");
    localStorage.removeItem("smcg_admin_token");
    sessionStorage.removeItem("smcg_admin_token");
    this.currentUser = null;
    this.session = null;
  }

  /**
   * Check if an active session exists (Cryptographically verified by backend)
   */
  async getActiveSession() {
    // 1. Check server-side cryptographic token or Supabase session
    const storedToken = localStorage.getItem("smcg_admin_token") || sessionStorage.getItem("smcg_admin_token");
    if (storedToken) {
      try {
        const res = await fetch("/api/auth/session", {
          headers: { "Authorization": `Bearer ${storedToken}` }
        });
        if (res.ok) {
          const json = await res.json();
          if (json && json.authenticated && json.user && this.isSuperAdmin(json.user)) {
            this.currentUser = json.user;
            this.session = { user: json.user, token: storedToken };
            return {
              user: this.currentUser,
              session: this.session,
              token: storedToken,
              source: json.user.provider || "backend-verified"
            };
          }
        }
      } catch (err) {
        console.warn("[AdminAuth] Backend session verification notice:", err);
      }
      // If token verification fails on backend, purge invalid token
      this.clearSession();
    }

    // 2. Check official Supabase Client Session if configured
    if (this.isLiveSupabase) {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!error && data?.session?.user) {
          const token = data.session.access_token;
          if (token) {
            const res = await fetch("/api/auth/session", {
              headers: { "Authorization": `Bearer ${token}` }
            });
            if (res.ok) {
              const json = await res.json();
              if (json && json.authenticated && json.user && this.isSuperAdmin(json.user)) {
                this.currentUser = json.user;
                this.session = data.session;
                localStorage.setItem("smcg_admin_token", token);
                return {
                  user: this.currentUser,
                  session: this.session,
                  token,
                  source: "supabase"
                };
              }
            }
          }
        }
      } catch (err) {
        console.warn("[AdminAuth] Supabase session check failed:", err);
      }
    }

    // Purge any rogue or unverified local storage
    this.clearSession();
    return null;
  }

  /**
   * Resolve input username/identifier to the designated official email
   */
  resolveEmail(usernameOrEmail) {
    const raw = (usernameOrEmail || "").trim();
    const clean = raw.toLowerCase().replace(/\s+/g, "");

    if (raw.includes("@")) {
      return raw.toLowerCase();
    }

    if (clean === "colourgraphicz" || clean === "srimahavishnu" || clean === "admin") {
      return SUPER_ADMIN_CONFIG.email;
    }

    return raw;
  }

  /**
   * Sign In via Supabase with Login Email Verification
   */
  async signIn(usernameOrEmail, password, remember = true) {
    const rawInput = (usernameOrEmail || "").trim();
    const targetEmail = this.resolveEmail(rawInput);

    if (!targetEmail || !password) {
      return {
        success: false,
        message: "Please enter both your admin username/email and password.",
      };
    }

    if (!this.isLiveSupabase) {
      return {
        success: false,
        message: "Supabase authentication client is not configured. Please check your environment variables.",
      };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: targetEmail,
        password: password,
      });

      if (error) {
        // Intercept email confirmation required
        if (
          error.message.includes("Email not confirmed") ||
          error.message.includes("not confirmed") ||
          error.message.includes("email_not_confirmed")
        ) {
          return {
            success: false,
            requiresEmailActivation: true,
            email: targetEmail,
            message: `Email confirmation required! Supabase requires email verification for ${targetEmail}. Please check your inbox for the activation link or click Resend.`,
          };
        }

        return {
          success: false,
          message: error.message || "Invalid credentials. Please verify your email and password.",
        };
      }

      if (data && data.session && data.session.user) {
        this.session = data.session;
        const meta = data.session.user.user_metadata || {};
        const userObj = {
          id: data.session.user.id,
          email: data.session.user.email,
          username: meta.username || meta.full_name || "Colour Graphicz",
          name: meta.full_name || meta.username || "Colour Graphicz",
          role: meta.role || "Super Admin",
          loginAt: new Date().toISOString(),
        };

        this.currentUser = userObj;

        if (data.session.access_token) {
          localStorage.setItem("smcg_admin_token", data.session.access_token);
          sessionStorage.setItem("smcg_admin_token", data.session.access_token);
        }

        if (remember) {
          localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(userObj));
        } else {
          sessionStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(userObj));
        }

        return {
          success: true,
          user: userObj,
          source: "supabase",
        };
      }

      return {
        success: false,
        message: "Authentication failed. No session returned from Supabase.",
      };
    } catch (err) {
      console.error("[AdminAuth] Supabase sign in error:", err);
      return {
        success: false,
        message: "Sign in error: " + (err.message || err),
      };
    }
  }

  /**
   * Sign Up / Register New Admin in Supabase with Verification Email
   */
  async signUp({ name, email, password, role = "Super Admin" }) {
    const cleanEmail = email.trim().toLowerCase();

    if (!this.isLiveSupabase) {
      return {
        success: false,
        message: "Supabase client is not available for registration.",
      };
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: password,
        options: {
          data: {
            username: name.trim(),
            full_name: name.trim(),
            role: role,
          },
        },
      });

      if (error) {
        return {
          success: false,
          message: error.message,
        };
      }

      if (data.user && !data.session) {
        return {
          success: true,
          requiresEmailActivation: true,
          email: cleanEmail,
          message: `Admin registration submitted! A verification email has been sent to ${cleanEmail}. Please click the confirmation link in your email to activate your account.`,
        };
      }

      if (data.session) {
        this.session = data.session;
        this.currentUser = data.session.user;
        return {
          success: true,
          requiresEmailActivation: false,
          user: data.session.user,
          source: "supabase",
          message: "Admin account registered and authenticated in Supabase!",
        };
      }

      return {
        success: true,
        requiresEmailActivation: true,
        email: cleanEmail,
        message: `Account created in Supabase! Please verify your email at ${cleanEmail}.`,
      };
    } catch (err) {
      console.error("[AdminAuth] Supabase sign up error:", err);
      return {
        success: false,
        message: "Registration error: " + (err.message || err),
      };
    }
  }

  /**
   * Resend Activation / Verification Email via Backend / Supabase
   */
  async resendActivationEmail(email) {
    const cleanEmail = (email || SUPER_ADMIN_CONFIG.email).trim().toLowerCase();

    try {
      // 1. Try Backend API first
      const resp = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail }),
      });

      if (resp.ok) {
        const result = await resp.json();
        return {
          success: true,
          message: result.message || `Verification link sent to ${cleanEmail}. Check your inbox!`,
        };
      }
    } catch (e) {
      // Fallback to client-side resend
    }

    if (this.isLiveSupabase) {
      try {
        const { error } = await supabase.auth.resend({
          type: "signup",
          email: cleanEmail,
        });
        if (error) {
          return { success: false, message: error.message };
        }
        return {
          success: true,
          message: `Activation email re-sent to ${cleanEmail}. Please check your inbox and spam folder.`,
        };
      } catch (err) {
        return {
          success: false,
          message: err.message || "Failed to resend activation email.",
        };
      }
    }

    return {
      success: false,
      message: "Unable to resend verification email. Please check network connection.",
    };
  }

  /**
   * Get Super Admin status from backend
   */
  async getBackendAdminStatus() {
    try {
      const token = localStorage.getItem("smcg_admin_token") || sessionStorage.getItem("smcg_admin_token") || "";
      const headers = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;
      const res = await fetch("/api/auth/admin-status", { headers });
      if (res.ok) {
        return await res.json();
      }
    } catch (e) {
      console.warn("[AdminAuth] Backend status check error:", e);
    }
    return null;
  }

  /**
   * Confirm Super Admin Email via Backend service role
   */
  async confirmSuperAdminEmailNow() {
    try {
      const token = localStorage.getItem("smcg_admin_token") || sessionStorage.getItem("smcg_admin_token") || "";
      const headers = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;
      const res = await fetch("/api/auth/confirm-email-now", {
        method: "POST",
        headers,
      });
      if (res.ok) {
        return await res.json();
      }
      const err = await res.json();
      return { success: false, message: err.error || "Failed to confirm email." };
    } catch (e) {
      return { success: false, message: e.message || "Network error." };
    }
  }

  /**
   * Get Google OAuth Configuration Status & Auth URL
   */
  async getGoogleOAuthConfig() {
    try {
      const origin = window.location.origin;
      const res = await fetch(`/api/auth/google/url?origin=${encodeURIComponent(origin)}`);
      const contentType = res.headers.get("content-type") || "";
      if (res.ok && contentType.includes("application/json")) {
        return await res.json();
      }
    } catch (e) {
      console.warn("[AdminAuth] Failed to fetch Google OAuth config:", e);
    }
    return { configured: false };
  }

  /**
   * Sign In With Google Gmail Authentication (OAuth 2.0 Flow)
   * Strictly enforces Super Admin authorization for colourgraphiczdesigner@gmail.com or srimahavishnutraders56@gmail.com
   */
  async signInWithGoogle(remember = true) {
    const config = await this.getGoogleOAuthConfig();

    // If Google OAuth is configured, open official Google OAuth Consent Popup
    if (config.configured && config.url) {
      return new Promise((resolve) => {
        const popupWidth = 540;
        const popupHeight = 680;
        const left = window.screenX + (window.outerWidth - popupWidth) / 2;
        const top = window.screenY + (window.outerHeight - popupHeight) / 2;

        const authWindow = window.open(
          config.url,
          "google_oauth_admin",
          `width=${popupWidth},height=${popupHeight},left=${left},top=${top},status=no,toolbar=no,menubar=no`
        );

        if (!authWindow) {
          // If popup is blocked by browser, redirect current window to Google OAuth
          window.location.href = config.url;
          return;
        }

        let isResolved = false;

        const handleMessage = async (event) => {
          try {
            const origin = event.origin || "";
            if (
              origin !== window.location.origin &&
              !origin.endsWith(".run.app") &&
              !origin.includes("localhost") &&
              !origin.includes("127.0.0.1")
            ) {
              return;
            }

            if (event.data?.type === "OAUTH_AUTH_SUCCESS") {
              window.removeEventListener("message", handleMessage);
              clearInterval(timer);
              isResolved = true;

              const payload = event.data.payload || {};
              const googleUser = payload.user || {};
              const email = (googleUser.email || "").trim().toLowerCase();

              if (!this.isSuperAdmin({ email })) {
                resolve({
                  success: false,
                  unauthorized: true,
                  message: `Access Denied: The Google account "${email}" is not authorized for Super Admin access. Only registered administrators can log in.`,
                });
                return;
              }

              this.currentUser = googleUser;
              this.session = { user: googleUser, expiresAt: Date.now() + 86400000 };

              const token = payload.token || "";
              if (token) {
                localStorage.setItem("smcg_admin_token", token);
                sessionStorage.setItem("smcg_admin_token", token);
              }

              if (remember) {
                localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(googleUser));
                localStorage.setItem("sm_admin_user", JSON.stringify(googleUser));
              } else {
                sessionStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(googleUser));
              }

              resolve({
                success: true,
                user: googleUser,
                message: `Google Authentication verified for ${email}!`,
              });
            } else if (event.data?.type === "OAUTH_AUTH_ERROR") {
              window.removeEventListener("message", handleMessage);
              clearInterval(timer);
              isResolved = true;
              resolve({
                success: false,
                unauthorized: Boolean(event.data?.unauthorized),
                message: event.data?.message || "Google sign-in was cancelled or encountered an error.",
              });
            }
          } catch (msgErr) {
            console.error("[AdminAuth] Message handling exception:", msgErr);
            window.removeEventListener("message", handleMessage);
            clearInterval(timer);
            isResolved = true;
            resolve({
              success: false,
              message: "Google authentication error: " + (msgErr.message || msgErr),
            });
          }
        };

        window.addEventListener("message", handleMessage);

        const timer = setInterval(() => {
          if (authWindow.closed && !isResolved) {
            clearInterval(timer);
            window.removeEventListener("message", handleMessage);
            resolve({
              success: false,
              message: "Google sign-in was closed before completing authentication.",
            });
          }
        }, 1000);
      });
    }

    return {
      success: false,
      message: "Google OAuth is not configured on this server.",
    };
  }

  /**
   * Direct Super Admin Login is disabled for security
   */
  async directSuperAdminGoogleAuth() {
    return {
      success: false,
      message: "Direct authentication without Google login credentials has been permanently disabled for security. Genuine Google authentication is strictly required.",
    };
  }

  /**
   * Verify Google Session with Backend Access Control (ID Token verification)
   */
  async verifyGoogleSession(userInfo, remember = true) {
    if (!userInfo?.idToken) {
      return {
        success: false,
        message: "Google ID Token is required to securely verify authentication.",
      };
    }

    try {
      const res = await fetch("/api/auth/google/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: userInfo.idToken }),
      });

      const data = await res.json();
      if (data && data.success && data.user) {
        if (!this.isSuperAdmin(data.user)) {
          return {
            success: false,
            unauthorized: true,
            message: `Access Denied: The Google account "${data.user.email}" is not authorized for Super Admin access.`,
          };
        }

        this.currentUser = data.user;
        this.session = { user: data.user, expiresAt: Date.now() + 86400000 };

        if (data.token) {
          localStorage.setItem("smcg_admin_token", data.token);
          sessionStorage.setItem("smcg_admin_token", data.token);
        }

        if (remember) {
          localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(data.user));
          localStorage.setItem("sm_admin_user", JSON.stringify(data.user));
        } else {
          sessionStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(data.user));
        }

        return {
          success: true,
          user: data.user,
          message: data.message || `Google Authentication verified for ${data.user.email}!`,
        };
      } else {
        return {
          success: false,
          unauthorized: Boolean(data?.unauthorized),
          message: data?.message || "Google authentication failed.",
        };
      }
    } catch (err) {
      console.warn("[AdminAuth] Verify endpoint exception:", err);
      return {
        success: false,
        message: "Failed to connect to Google verification endpoint: " + (err.message || err),
      };
    }
  }

  /**
   * Sign Out - Revoke session on backend and clear client storage
   */
  async signOut() {
    const token = localStorage.getItem("smcg_admin_token") || sessionStorage.getItem("smcg_admin_token");
    if (token) {
      try {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: { "Authorization": `Bearer ${token}` }
        });
      } catch (e) {
        console.warn("[AdminAuth] Backend logout notice:", e);
      }
    }
    if (this.isLiveSupabase) {
      try {
        await supabase.auth.signOut();
      } catch (e) {
        console.warn("[AdminAuth] Supabase signOut warning:", e);
      }
    }
    this.clearSession();
  }
}

export const adminAuth = new AdminAuth();
