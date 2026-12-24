import { CopyButton } from "@/components/ui/copy-button";
import { getT } from "@/lib/i18n/server";

/** The company bank account customers pay into. One place, so every screen shows the same details. */
export const BANK = {
  bank: "CIMB Bank",
  accountName: "OBTAPAY MALAYSIA INTEGRATED",
  accountNumber: "8605323337",
} as const;

export async function BankDetails({
  reference,
  amount,
}: {
  reference: string;
  amount?: string;
}) {
  const { t } = await getT();
  const [before = "", after = ""] = t("Pay by bank transfer and use {ref} as the reference. We will mark the invoice paid once we see the money.", { ref: "\u0000" }).split("\u0000");
  return (
    <>
      <p className="mt-1">
        {before}<b>{reference}</b>{after}
      </p>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {amount ? (
          <>
            <dt className="text-muted-foreground">{t("Amount")}</dt>
            <dd className="font-semibold">
              {amount}
              <CopyButton value={amount.replace(/[^0-9.]/g, "")} />
            </dd>
          </>
        ) : null}
        <dt className="text-muted-foreground">{t("Bank")}</dt>
        <dd className="font-semibold">{BANK.bank}</dd>
        <dt className="text-muted-foreground">{t("Account name")}</dt>
        <dd className="font-semibold">{BANK.accountName}</dd>
        <dt className="text-muted-foreground">{t("Account number")}</dt>
        <dd className="text-lg font-bold tracking-wide">
          {BANK.accountNumber}
          <CopyButton value={BANK.accountNumber} label={t("Copy number")} />
        </dd>
        <dt className="text-muted-foreground">{t("Reference")}</dt>
        <dd className="font-semibold">
          {reference}
          <CopyButton value={reference} />
        </dd>
      </dl>
    </>
  );
}
