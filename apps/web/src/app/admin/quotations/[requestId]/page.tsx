import Link from "next/link";
import { PageHeader } from "@/components/shell/app-shell";
import { QuotationBuilder } from "@/components/quotations/builder";
import { SendToCustomer } from "@/components/quotations/send-to-customer";
import { StaffPanel } from "@/components/quotations/staff-panel";
import { VersionView } from "@/components/quotations/version-view";
import { Unavailable } from "@/components/requests/request-list";
import { ContactButtons } from "@/components/ui/contact-buttons";
import { Card } from "@/components/ui/card";
import {
  getQuotationsRepository,
  getRequestsRepository,
} from "@/lib/repositories-server";
import { createServerSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
}: {
  params: Promise<{ requestId: string }>;
}) {
  const { requestId } = await params;
  const [res, reqRes] = await Promise.all([
    getQuotationsRepository().getForRequest(requestId),
    getRequestsRepository().getRequest(requestId),
  ]);
  const req = reqRes.ok ? reqRes.data : null;
  const promoRow = await (await createServerSupabase())
    .from("service_requests")
    .select("promo_code")
    .eq("id", requestId)
    .maybeSingle();
  const promoCode = (promoRow.data as { promo_code: string | null } | null)?.promo_code ?? null;
  if (!res.ok)
    return (
      <>
        <PageHeader title="Quotation" />
        <Unavailable message={res.error.message} />
      </>
    );
  const detail = res.data;
  const versions = detail ? [...detail.versions].reverse() : [];
  const draft = versions.find((v) => v.status === "draft");
  return (
    <>
      <PageHeader
        title={detail ? `Quotation ${detail.quoteNo}` : "New quotation"}
        subtitle="Each version is frozen once it is sent."
      />
      <p className="mb-2">
        <Link className="underline" href={`/admin/requests/${requestId}`}>
          Back to the request
        </Link>
      </p>
      {req ? (
        <Card className="mb-4">
          <p className="text-sm text-muted-foreground">
            Customer · {req.requestNo} · {req.categoryName}
          </p>
          <p className="text-lg font-bold">{req.customerName}</p>
          <p className="mt-1">{req.address}</p>
          {req.customerPhone ? (
            <ContactButtons phone={req.customerPhone} className="mt-2" />
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              No phone number on file.
            </p>
          )}
        </Card>
      ) : null}
      {req && !req.hasAccount && versions.some((v) => v.status !== "draft") ? (
        <SendToCustomer
          requestId={requestId}
          name={req.customerName}
          phone={req.customerPhone ?? req.contactPhone}
          total={versions.find((v) => v.status !== "draft")?.total ?? null}
        />
      ) : null}
      {draft ? <QuotationBuilder draft={draft} promoCode={promoCode} /> : null}
      <StaffPanel requestId={requestId} detail={detail} />
      {versions
        .filter((v) => v.status !== "draft")
        .map((v) => (
          <VersionView key={v.id} v={v} />
        ))}
    </>
  );
}
