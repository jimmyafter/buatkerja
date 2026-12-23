/** The company bank account customers pay into. One place, so every screen shows the same details. */
export const BANK = {
  bank: "CIMB Bank",
  accountName: "OBTAPAY MALAYSIA INTEGRATED",
  accountNumber: "8605323337",
} as const;

export function BankDetails({
  reference,
  amount,
}: {
  reference: string;
  amount?: string;
}) {
  return (
    <>
      <p className="mt-1">
        Pay by bank transfer and use <b>{reference}</b> as the reference. We
        will mark the invoice paid once we see the money.
      </p>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {amount ? (
          <>
            <dt className="text-muted-foreground">Amount</dt>
            <dd className="font-semibold">{amount}</dd>
          </>
        ) : null}
        <dt className="text-muted-foreground">Bank</dt>
        <dd className="font-semibold">{BANK.bank}</dd>
        <dt className="text-muted-foreground">Account name</dt>
        <dd className="font-semibold">{BANK.accountName}</dd>
        <dt className="text-muted-foreground">Account number</dt>
        <dd className="font-semibold">{BANK.accountNumber}</dd>
        <dt className="text-muted-foreground">Reference</dt>
        <dd className="font-semibold">{reference}</dd>
      </dl>
    </>
  );
}
