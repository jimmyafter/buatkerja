import type { SupabaseClient } from "@supabase/supabase-js";
import {
  mapDbError,
  type AppError,
  type DbErrorLike,
  type Result,
} from "@buatkerja/data";

export type DbClient = SupabaseClient;
export type GetClient = () => Promise<DbClient> | DbClient;

export function fail<T = never>(error: DbErrorLike | AppError): Result<T> {
  if ("kind" in error) return { ok: false, error };
  return { ok: false, error: mapDbError(error) };
}

export function ok<T>(data: T): Result<T> {
  return { ok: true, data };
}

/** The signed-in person's customer account id, or null if they have not set one up yet. */
export async function myAccountId(db: DbClient): Promise<string | null> {
  const { data } = await db.from("customer_accounts").select("id").limit(1);
  const row = (data as { id: string }[] | null)?.[0];
  return row?.id ?? null;
}

export const NO_ACCOUNT: AppError = {
  kind: "rule",
  message: "Please set up your account first.",
};
