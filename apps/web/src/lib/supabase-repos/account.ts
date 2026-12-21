import {
  callRpc,
  formatAddress,
  type AccountRepository,
  type MyAccount,
  type MyProperty,
} from "@buatkerja/data";
import { fail, myAccountId, NO_ACCOUNT, ok, type GetClient } from "./shared";

export interface PropertyRow {
  id: string;
  label: string;
  property_type: MyProperty["property_type"];
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: MyProperty["state"];
  postcode: string;
  access_notes: string | null;
}

export function toMyProperty(r: PropertyRow): MyProperty {
  return {
    id: r.id,
    archived: false,
    label: r.label,
    property_type: r.property_type,
    address_line1: r.address_line1,
    ...(r.address_line2 ? { address_line2: r.address_line2 } : {}),
    city: r.city,
    state: r.state,
    postcode: r.postcode,
    ...(r.access_notes ? { access_notes: r.access_notes } : {}),
  };
}

export const PROPERTY_COLUMNS =
  "id, label, property_type, address_line1, address_line2, city, state, postcode, access_notes";
export { formatAddress };

export function createAccountRepository(
  getClient: GetClient,
): AccountRepository {
  return {
    async getMyAccount() {
      const db = await getClient();
      const { data, error } = await db
        .from("customer_accounts")
        .select("id, account_type, display_name, company_name")
        .limit(1);
      if (error) return fail(error);
      const r = (
        data as {
          id: string;
          account_type: MyAccount["accountType"];
          display_name: string;
          company_name: string | null;
        }[]
      )[0];
      return ok(
        r
          ? {
              id: r.id,
              accountType: r.account_type,
              displayName: r.display_name,
              companyName: r.company_name,
            }
          : null,
      );
    },

    async createAccount(input) {
      const db = await getClient();
      return callRpc(db, "create_customer_account", {
        p_account_type: input.account_type,
        p_display_name: input.display_name,
        p_company_name: input.company_name ?? null,
        p_ssm: input.ssm_registration_no ?? null,
        p_billing_email: input.billing_email ?? null,
        p_billing_address: input.billing_address ?? null,
      }).then((res) => (res.ok ? ok({ id: res.data }) : res));
    },

    async listProperties() {
      const db = await getClient();
      const { data, error } = await db
        .from("properties")
        .select(PROPERTY_COLUMNS)
        .is("archived_at", null)
        .order("created_at");
      if (error) return fail(error);
      return ok((data as PropertyRow[]).map(toMyProperty));
    },

    async saveProperty(input, id) {
      const db = await getClient();
      const fields = {
        label: input.label,
        property_type: input.property_type,
        address_line1: input.address_line1,
        address_line2: input.address_line2 ?? null,
        city: input.city,
        state: input.state,
        postcode: input.postcode,
        access_notes: input.access_notes ?? null,
      };
      if (id) {
        const { error } = await db
          .from("properties")
          .update(fields)
          .eq("id", id);
        return error ? fail(error) : ok({ id });
      }
      const accountId = await myAccountId(db);
      if (!accountId) return fail(NO_ACCOUNT);
      const { data, error } = await db
        .from("properties")
        .insert({ ...fields, account_id: accountId })
        .select("id")
        .single();
      return error ? fail(error) : ok({ id: (data as { id: string }).id });
    },

    async archiveProperty(id) {
      const db = await getClient();
      const { error } = await db
        .from("properties")
        .update({ archived_at: new Date().toISOString() })
        .eq("id", id);
      return error ? fail(error) : ok(null);
    },
  };
}
