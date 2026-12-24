/**
 * Shared input validation (web now, Expo app later). These mirror the CHECK constraints in
 * supabase/migrations; the database stays authoritative, this gives users early, friendly errors.
 * No framework or DOM imports allowed here.
 */
import { z } from "zod";

export const MY_STATES = [
  "johor",
  "kedah",
  "kelantan",
  "melaka",
  "negeri_sembilan",
  "pahang",
  "perak",
  "perlis",
  "pulau_pinang",
  "sabah",
  "sarawak",
  "selangor",
  "terengganu",
  "kuala_lumpur",
  "labuan",
  "putrajaya",
] as const;
export const PROPERTY_TYPES = [
  "landed_house",
  "condominium",
  "commercial",
  "industrial",
  "other",
] as const;

const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 -]{8,16}$/, "Enter a valid phone number, e.g. 012-345 6789");
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

export const forgotSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
});

export const registerSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name").max(120),
  phone,
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z
    .string()
    .min(10, "Use at least 10 characters")
    .max(72, "Use at most 72 characters"),
});

export const customerAccountSchema = z
  .object({
    account_type: z.enum(["individual", "business"]),
    display_name: z.string().trim().min(2, "Enter a name").max(120),
    company_name: optionalText(160),
    ssm_registration_no: optionalText(30),
    billing_email: z
      .string()
      .trim()
      .toLowerCase()
      .email()
      .optional()
      .or(z.literal("").transform(() => undefined)),
    billing_address: optionalText(300),
  })
  .superRefine((v, ctx) => {
    if (v.account_type === "business" && !v.company_name) {
      ctx.addIssue({
        code: "custom",
        path: ["company_name"],
        message: "Enter the company name",
      });
    }
  });

export const propertySchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Give this property a name, e.g. Home")
    .max(80),
  property_type: z.enum(PROPERTY_TYPES),
  address_line1: z.string().trim().min(3, "Enter the street address").max(200),
  address_line2: optionalText(200),
  city: z.string().trim().min(2, "Enter the city").max(100),
  state: z.enum(MY_STATES),
  postcode: z
    .string()
    .trim()
    .regex(/^[0-9]{5}$/, "Postcode must be 5 digits"),
  access_notes: optionalText(500),
});

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date");

/** A draft may be saved half-finished; the title is the minimum. */
export const serviceRequestDraftSchema = z
  .object({
    category_id: z.string().uuid("Choose a service"),
    property_id: z.string().uuid("Choose a property"),
    title: z
      .string()
      .trim()
      .min(3, "Give a short title (at least 3 characters)")
      .max(120),
    description: z.string().trim().max(4000).default(""),
    urgency: z.enum(["normal", "urgent"]).default("normal"),
    answers: z
      .array(
        z.object({
          key: z.string().max(40),
          label: z.string().max(200),
          value: z.string().max(500),
        }),
      )
      .max(20)
      .default([]),
    preferred_from: isoDate.optional(),
    preferred_to: isoDate.optional(),
    contact_name: optionalText(120),
    contact_phone: phone
      .optional()
      .or(z.literal("").transform(() => undefined)),
    promo_code: optionalText(24),
  })
  .superRefine((v, ctx) => {
    if (
      v.preferred_from &&
      v.preferred_to &&
      v.preferred_to < v.preferred_from
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["preferred_to"],
        message: "End date must not be before the start date",
      });
    }
  });

/** The description is optional: someone asking for a new service does not always have a "problem" to describe. */
export const serviceRequestSubmitSchema = serviceRequestDraftSchema;

export const cancelReasonSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Tell us why (at least 3 characters)")
    .max(500),
});

export const quotationItemSchema = z.object({
  description: z.string().trim().min(1, "Describe this line").max(300),
  unit: z
    .string()
    .trim()
    .min(1, "Add a unit, e.g. unit or hour")
    .max(20)
    .default("unit"),
  quantity: z
    .number({ message: "Enter a quantity" })
    .positive("Quantity must be more than 0")
    .max(99999999),
  unit_price: z
    .number({ message: "Enter a price" })
    .min(-99999999)
    .max(99999999),
  tax_rate: z
    .number({ message: "Enter a tax rate" })
    .min(0, "Tax is 0 to 100%")
    .max(100, "Tax is 0 to 100%")
    .default(0),
});

export const quotationDraftSchema = z.object({
  valid_until: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid-until date"),
  scope_summary: z
    .string()
    .trim()
    .min(10, "Summarise the work (at least 10 characters)")
    .max(2000),
  terms: z.string().trim().max(4000).default(""),
  deposit_type: z.enum(["none", "percent", "fixed"]).default("none"),
  deposit_value: z
    .number({ message: "Enter the deposit" })
    .min(0)
    .max(99999999)
    .default(0),
  items: z.array(quotationItemSchema).min(1, "Add at least one line").max(60),
  /** Optional discount: a percentage or fixed amount (with a reason), or a coupon code. The database works out the amount. */
  discount: z
    .object({
      kind: z.enum(["percent", "fixed", "coupon"]),
      value: z.number().min(0).max(99999999).optional(),
      code: z.string().trim().max(24).optional(),
      reason: z.string().trim().max(200).optional(),
    })
    .nullish(),
});

export const quotationDraftRefined = quotationDraftSchema.superRefine(
  (d, ctx) => {
    if (
      d.deposit_type === "percent" &&
      !(d.deposit_value > 0 && d.deposit_value <= 100)
    )
      ctx.addIssue({
        code: "custom",
        path: ["deposit_value"],
        message: "A deposit percentage is 1 to 100",
      });
    if (d.deposit_type === "fixed" && !(d.deposit_value > 0))
      ctx.addIssue({
        code: "custom",
        path: ["deposit_value"],
        message: "Enter the deposit amount",
      });
  },
);

export const quotationResponseSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  note: z.string().trim().max(500).optional(),
});

export type QuotationItemInput = z.infer<typeof quotationItemSchema>;
export type QuotationDraftInput = z.input<typeof quotationDraftSchema>;
const localDateTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Choose a date and time");

export const bookingSchema = z.object({
  start: localDateTime,
  /** Optional. When left out the booking lasts 2 hours. */
  end: localDateTime.optional(),
  worker_id: z.string().uuid("Choose a Pro"),
  override_reason: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v ? v : undefined)),
  scope_of_work: z
    .string()
    .trim()
    .max(4000)
    .optional()
    .transform((v) => (v ? v : undefined)),
});

export const assignmentSchema = z.object({
  worker_id: z.string().uuid("Choose a Pro"),
  role: z.enum(["lead", "crew"]).default("crew"),
  override_reason: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => (v ? v : undefined)),
});

export type BookingInput = z.infer<typeof bookingSchema>;
export type AssignmentInput = z.infer<typeof assignmentSchema>;
export const progressUpdateSchema = z.object({
  note: z.string().trim().min(1, "Write a short update").max(1000),
  progress_pct: z
    .number()
    .int("Use a whole number")
    .min(0, "0 to 100")
    .max(100, "0 to 100")
    .optional(),
});

export const materialSchema = z.object({
  description: z.string().trim().min(1, "Say what was used").max(200),
  quantity: z
    .number({ message: "Enter a quantity" })
    .positive("Quantity must be more than 0")
    .max(99999999),
  unit: z
    .string()
    .trim()
    .min(1, "Add a unit, e.g. pc or m")
    .max(20)
    .default("pc"),
});

export type ProgressUpdateInput = z.infer<typeof progressUpdateSchema>;
export type MaterialInput = z.infer<typeof materialSchema>;
export const PAYMENT_METHODS = [
  "bank_transfer",
  "duitnow_qr",
  "fpx",
  "card",
  "cash",
  "cheque",
] as const;

export const paymentSchema = z.object({
  amount: z
    .number({ message: "Enter the amount received" })
    .positive("The amount must be more than 0")
    .max(99999999),
  method: z.enum(PAYMENT_METHODS, { message: "Choose how it was paid" }),
  reference: optionalText(120),
  paid_on: isoDate,
  notes: optionalText(500),
});

export const reasonSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Give a reason (at least 3 characters)")
    .max(500),
});

export type PaymentInput = z.infer<typeof paymentSchema>;
export const TIME_OFF_KINDS = ["leave", "unavailable", "training"] as const;

export const timeOffSchema = z
  .object({
    kind: z.enum(TIME_OFF_KINDS, { message: "Choose a type" }),
    starts_at: localDateTime,
    ends_at: localDateTime,
    reason: optionalText(300),
  })
  .refine((v) => v.ends_at > v.starts_at, {
    path: ["ends_at"],
    message: "The end must be after the start",
  });

export const changeOrderDraftSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Give the extra work a short title (at least 3 characters)")
    .max(120),
  description: z.string().trim().max(2000).default(""),
  items: z
    .array(quotationItemSchema)
    .min(1, "Add at least one priced line")
    .max(60),
});

export const flagExtraWorkSchema = z.object({
  description: z
    .string()
    .trim()
    .min(5, "Describe the extra work found (at least 5 characters)")
    .max(1000),
});

export type TimeOffInput = z.infer<typeof timeOffSchema>;
export type ChangeOrderDraftInput = z.infer<typeof changeOrderDraftSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type CustomerAccountInput = z.infer<typeof customerAccountSchema>;
export type PropertyInput = z.infer<typeof propertySchema>;
export type ServiceRequestDraftInput = z.infer<
  typeof serviceRequestDraftSchema
>;
