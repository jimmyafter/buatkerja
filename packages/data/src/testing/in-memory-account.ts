/** TEST-ONLY FAKE. Not used by any production screen. */
import type { AccountRepository, MyAccount, MyProperty } from "../account";

export function createFakeAccountRepository(): AccountRepository {
  let account: MyAccount | null = null;
  const props = new Map<string, MyProperty>();
  let n = 0;
  const ok = <T>(data: T) => ({ ok: true as const, data });
  const err = (message: string, kind: "rule" | "not_found" = "rule") => ({
    ok: false as const,
    error: { kind, message },
  });
  return {
    getMyAccount: async () => ok(account),
    createAccount: async (i) => {
      if (account) return err("you already have an account");
      account = {
        id: "acc-1",
        accountType: i.account_type,
        displayName: i.display_name,
        companyName: i.company_name ?? null,
      };
      return ok({ id: "acc-1" });
    },
    listProperties: async () =>
      ok([...props.values()].filter((p) => !p.archived)),
    saveProperty: async (input, id) => {
      if (!account) return err("set up your account first");
      const pid = id ?? `prop-${++n}`;
      if (id && !props.has(id)) return err("property not found", "not_found");
      props.set(pid, { ...input, id: pid, archived: false });
      return ok({ id: pid });
    },
    archiveProperty: async (id) => {
      const p = props.get(id);
      if (!p) return err("property not found", "not_found");
      p.archived = true;
      return ok(null);
    },
  };
}
