import type {
  CustomerAccountInput,
  PropertyInput,
} from "@buatkerja/validation";
import type { Result } from "./rpc";

export interface MyAccount {
  id: string;
  accountType: "individual" | "business";
  displayName: string;
  companyName: string | null;
}
export interface MyProperty extends PropertyInput {
  id: string;
  archived: boolean;
}

/** Customer account + property management. Supabase implementation arrives at setup step 1b. */
export interface AccountRepository {
  /** `null` data means the signed-in user has not set up an account yet. */
  getMyAccount(): Promise<Result<MyAccount | null>>;
  createAccount(input: CustomerAccountInput): Promise<Result<{ id: string }>>;
  listProperties(): Promise<Result<MyProperty[]>>;
  saveProperty(
    input: PropertyInput,
    id?: string,
  ): Promise<Result<{ id: string }>>;
  /** Properties are archived, never deleted, so history stays intact. */
  archiveProperty(id: string): Promise<Result<null>>;
}

export function formatAddress(
  p: Pick<
    PropertyInput,
    "address_line1" | "address_line2" | "city" | "state" | "postcode"
  >,
): string {
  const state = p.state
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return [p.address_line1, p.address_line2, `${p.postcode} ${p.city}`, state]
    .filter(Boolean)
    .join(", ");
}
