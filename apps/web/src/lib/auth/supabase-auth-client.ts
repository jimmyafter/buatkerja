import type { AuthClient, AuthResult } from "./auth-client";
import { createBrowserSupabase } from "@/lib/supabase/browser";

function failed(
  message: string,
  code: Extract<AuthResult, { ok: false }>["code"] = "failed",
): AuthResult {
  return { ok: false, code, message };
}

export const supabaseAuthClient: AuthClient = {
  async signIn({ email, password }) {
    const { error } = await createBrowserSupabase().auth.signInWithPassword({
      email,
      password,
    });
    if (!error) return { ok: true };
    if (error.code === "email_not_confirmed")
      return failed(
        "Please confirm your email first. We sent you a link when you registered.",
      );
    if (error.code === "invalid_credentials")
      return failed(
        "That email and password do not match.",
        "invalid_credentials",
      );
    return failed("We could not sign you in. Please try again.");
  },

  async signUp({ full_name, phone, email, password, invite_token, customer_invite_token, next }) {
    const { data, error } = await createBrowserSupabase().auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name,
          phone,
          ...(invite_token ? { invite_token } : {}),
          ...(customer_invite_token ? { customer_invite_token } : {}),
        },
        emailRedirectTo: `${window.location.origin}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ""}`,
      },
    });
    if (error) {
      if (error.code === "user_already_exists" || error.code === "email_exists")
        return failed(
          "An account with this email already exists. Try signing in.",
          "email_taken",
        );
      if (error.code === "weak_password")
        return failed("Please choose a stronger password.");
      return failed("We could not create your account. Please try again.");
    }
    // Supabase hides whether an address is already registered: an empty identity list means it is.
    if (data.user && data.user.identities && data.user.identities.length === 0)
      return failed(
        "An account with this email already exists. Try signing in.",
        "email_taken",
      );
    return data.session
      ? { ok: true }
      : {
          ok: true,
          message:
            "Account created. Check your email and open the link to confirm, then sign in.",
        };
  },

  async requestPasswordReset({ email }) {
    await createBrowserSupabase().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    return { ok: true };
  },
};
