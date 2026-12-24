import { mapDbError, type AppError, type DbErrorLike } from "./errors";

/** The slice of a Supabase client we need; keeps this package free of framework imports. */
export interface RpcClient {
  rpc(
    name: string,
    args?: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: DbErrorLike | null }>;
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: AppError };

/** Workflow functions used by the customer request flow (more are added per phase). */
export interface RpcSignatures {
  create_customer_account: {
    args: {
      p_account_type: "individual" | "business";
      p_display_name: string;
      p_company_name?: string | null;
      p_ssm?: string | null;
      p_billing_email?: string | null;
      p_billing_address?: string | null;
    };
    returns: string;
  };
  submit_service_request: {
    args: { p_request_id: string; p_note?: string | null };
    returns: null;
  };
  cancel_service_request: {
    args: { p_request_id: string; p_reason: string };
    returns: null;
  };
  review_service_request: {
    args: {
      p_request_id: string;
      p_action: "start_review" | "request_info" | "reject";
      p_note?: string | null;
    };
    returns: null;
  };
  create_quotation: {
    args: {
      p_request_id: string;
      p_valid_until?: string | null;
      p_scope?: string | null;
    };
    returns: string;
  };
  create_quotation_revision: {
    args: { p_quotation_id: string };
    returns: string;
  };
  save_quotation_draft: {
    args: {
      p_version_id: string;
      p_valid_until: string;
      p_scope: string;
      p_terms: string;
      p_items: unknown[];
      p_deposit_type?: string;
      p_deposit_value?: number;
      p_discount?: unknown;
    };
    returns: null;
  };
  send_quotation_version: { args: { p_version_id: string }; returns: null };
  create_worker_invite: {
    args: {
      p_full_name: string;
      p_phone: string | null;
      p_worker_type: string;
      p_partner_id: string | null;
      p_category_ids: string[];
    };
    returns: string;
  };
  revoke_worker_invite: { args: { p_invite_id: string }; returns: null };
  check_worker_invite: {
    args: { p_token: string };
    returns: { full_name: string; phone: string | null; worker_type: string } | null;
  };
  create_assisted_request: {
    args: {
      p_name: string;
      p_phone: string;
      p_category_id: string;
      p_title: string;
      p_description: string;
      p_address1: string;
      p_city: string;
      p_state: string;
      p_postcode: string;
    };
    returns: string;
  };
  create_customer_invite: { args: { p_request_id: string }; returns: string };
  check_customer_invite: {
    args: { p_token: string };
    returns: {
      state: "valid" | "used" | "expired";
      quotation_id: string | null;
      quote_no?: string | null;
      title?: string;
      name?: string | null;
      phone?: string | null;
      total?: number | null;
      items?: {
        description: string;
        unit: string;
        quantity: number;
        unit_price: number;
        line_total: number;
      }[];
    } | null;
  };
  claim_customer_invite: { args: { p_token: string }; returns: string };
  delete_my_account: {
    args: { p_confirm: string };
    returns: { ok: boolean; blockers?: string[] };
  };
  edit_invoice_line: {
    args: {
      p_invoice_id: string;
      p_position: number;
      p_description: string;
      p_quantity: number;
      p_unit_price: number;
      p_tax_rate: number;
      p_reason: string;
    };
    returns: null;
  };
  correct_invoice: { args: { p_invoice_id: string; p_reason: string }; returns: string };
  job_titles: { args: { p_job_ids: string[] }; returns: Record<string, string> };
  job_site_info: {
    args: { p_job_id: string };
    returns: {
      category: string;
      request_title: string;
      description: string;
      customer_name: string;
      customer_phone: string | null;
    } | null;
  };
  create_change_order: {
    args: {
      p_job_id: string;
      p_title: string;
      p_description?: string;
      p_source_request_id?: string | null;
    };
    returns: string;
  };
  send_change_order: { args: { p_co_id: string }; returns: null };
  withdraw_change_order: {
    args: { p_co_id: string; p_reason: string };
    returns: null;
  };
  respond_to_change_order: {
    args: { p_co_id: string; p_decision: string; p_note?: string | null };
    returns: null;
  };
  record_change_order_response: {
    args: { p_co_id: string; p_decision: string; p_note: string };
    returns: null;
  };
  withdraw_quotation_version: {
    args: { p_version_id: string; p_reason: string };
    returns: null;
  };
  record_quotation_response: {
    args: {
      p_version_id: string;
      p_decision: "approve" | "reject";
      p_note: string;
    };
    returns: null;
  };
  confirm_booking: {
    args: {
      p_request_id: string;
      p_start: string;
      p_worker_id: string;
      p_scope_of_work?: string | null;
      p_override_reason?: string | null;
      p_end?: string | null;
    };
    returns: { booking_id: string; job_id: string };
  };
  cancel_booking: {
    args: { p_booking_id: string; p_reason: string };
    returns: null;
  };
  set_job_travel_status: {
    args: {
      p_job_id: string;
      p_status: "en_route" | "arrived";
      p_lat?: number | null;
      p_lng?: number | null;
      p_accuracy?: number | null;
    };
    returns: null;
  };
  submit_job_for_verification: {
    args: { p_job_id: string; p_summary?: string | null };
    returns: null;
  };
  create_invoice_draft: { args: { p_job_id: string }; returns: string };
  issue_invoice: {
    args: { p_invoice_id: string; p_due_date?: string | null };
    returns: string;
  };
  void_invoice: {
    args: { p_invoice_id: string; p_reason: string };
    returns: null;
  };
  void_payment: {
    args: { p_payment_id: string; p_reason: string };
    returns: null;
  };
  start_job: { args: { p_job_id: string }; returns: null };
  verify_job: {
    args: {
      p_job_id: string;
      p_result: "passed" | "failed";
      p_notes?: string | null;
      p_quality_score?: number | null;
    };
    returns: null;
  };
  respond_to_quotation: {
    args: {
      p_version_id: string;
      p_decision: "approve" | "reject";
      p_note?: string | null;
    };
    returns: null;
  };
}

export async function callRpc<N extends keyof RpcSignatures>(
  client: RpcClient,
  name: N,
  args: RpcSignatures[N]["args"],
): Promise<Result<RpcSignatures[N]["returns"]>> {
  const { data, error } = await client.rpc(
    name,
    args as Record<string, unknown>,
  );
  if (error) return { ok: false, error: mapDbError(error) };
  return { ok: true, data: data as RpcSignatures[N]["returns"] };
}
