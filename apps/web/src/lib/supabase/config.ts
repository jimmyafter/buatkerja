/**
 * Project address and PUBLIC (publishable) key. Both are designed to be visible in the browser; what each person may
 * read or change is decided by the database rules, not by hiding this key. Never put a secret / service-role key here.
 * Environment variables override these defaults.
 */
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  "https://kdhohrfcasmkoukijcdf.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  "sb_publishable_rdP3HaF1WyjE1z-ja_Feqw_qwsJt009";
