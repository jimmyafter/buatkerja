import { supabaseAuthClient } from "./supabase-auth-client";

/**
 * Auth boundary. The forms depend only on this interface; `supabaseAuthClient` is the real implementation.
 * `unconnectedAuthClient` is kept for tests. Roles never come from the client (see docs/03).
 */
export type AuthResult =
  | { ok: true; message?: string }
  | {
      ok: false;
      code: "not_configured" | "invalid_credentials" | "email_taken" | "failed";
      message: string;
    };

export interface AuthClient {
  signIn(input: { email: string; password: string }): Promise<AuthResult>;
  signUp(input: {
    full_name: string;
    phone: string;
    email: string;
    password: string;
    invite_token?: string;
    customer_invite_token?: string;
    /** Where the confirm-email link should land after confirming. */
    next?: string;
  }): Promise<AuthResult>;
  requestPasswordReset(input: { email: string }): Promise<AuthResult>;
}

const notConfigured: AuthResult = {
  ok: false,
  code: "not_configured",
  message:
    "Sign-in is not available yet because the service is still being set up.",
};

export const unconnectedAuthClient: AuthClient = {
  signIn: async () => notConfigured,
  signUp: async () => notConfigured,
  requestPasswordReset: async () => notConfigured,
};

export function getAuthClient(): AuthClient {
  return supabaseAuthClient;
}
