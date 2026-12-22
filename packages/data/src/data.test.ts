import { describe, expect, it } from "vitest";
import { callRpc, mapDbError, type RpcClient } from "./index";

describe("mapDbError", () => {
  it("maps known SQLSTATEs to friendly messages", () => {
    expect(mapDbError({ code: "42501" }).kind).toBe("forbidden");
    expect(mapDbError({ code: "P0002" }).kind).toBe("not_found");
    expect(mapDbError({ code: "23505" }).kind).toBe("conflict");
    expect(mapDbError({ code: "23001" }).kind).toBe("rule");
  });
  it("passes through our own business-rule messages", () => {
    expect(
      mapDbError({
        code: "P0001",
        message: "please describe the problem (at least 10 characters)",
      }),
    ).toEqual({
      kind: "rule",
      message: "please describe the problem (at least 10 characters)",
    });
  });
  it("never leaks unexpected database details", () => {
    const e = mapDbError({
      code: "XX000",
      message: 'relation "secret_table" does not exist',
    });
    expect(e.kind).toBe("unknown");
    expect(e.message).not.toContain("secret_table");
  });
});

describe("callRpc", () => {
  it("returns data on success and a mapped error on failure", async () => {
    const good: RpcClient = {
      rpc: async () => ({ data: "acc-1", error: null }),
    };
    const bad: RpcClient = {
      rpc: async () => ({
        data: null,
        error: { code: "42501", message: "forbidden" },
      }),
    };
    const args = {
      p_account_type: "individual",
      p_display_name: "Ali",
    } as const;
    expect(await callRpc(good, "create_customer_account", args)).toEqual({
      ok: true,
      data: "acc-1",
    });
    const r = await callRpc(bad, "create_customer_account", args);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.kind).toBe("forbidden");
  });
  it("sends the function name and arguments unchanged", async () => {
    const calls: unknown[] = [];
    const client: RpcClient = {
      rpc: async (n, a) => (calls.push([n, a]), { data: null, error: null }),
    };
    await callRpc(client, "cancel_service_request", {
      p_request_id: "r1",
      p_reason: "No longer needed",
    });
    expect(calls).toEqual([
      [
        "cancel_service_request",
        { p_request_id: "r1", p_reason: "No longer needed" },
      ],
    ]);
  });
});
