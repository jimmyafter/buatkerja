/**
 * Auth boundary. The forms depend only on this interface; the Supabase implementation replaces
 * `unconnectedAuthClient` at setup step 1b. Roles never come from the client (see docs/03).
 */
export type AuthResult = { ok: true } | { ok: false; code: "not_configured" | "invalid_credentials" | "email_taken" | "failed"; message: string };

export interface AuthClient {
  signIn(input: { email: string; password: string }): Promise<AuthResult>;
  signUp(input: { full_name: string; email: string; password: string }): Promise<AuthResult>;
  requestPasswordReset(input: { email: string }): Promise<AuthResult>;
}

const notConfigured: AuthResult = {
  ok: false,
  code: "not_configured",
  message: "Sign-in is not available yet because the service is still being set up.",
};

export const unconnectedAuthClient: AuthClient = {
  signIn: async () => notConfigured,
  signUp: async () => notConfigured,
  requestPasswordReset: async () => notConfigured,
};

export function getAuthClient(): AuthClient {
  return unconnectedAuthClient;
}
