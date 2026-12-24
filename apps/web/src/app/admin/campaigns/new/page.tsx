import Link from "next/link";
import { PageHeader } from "@/components/shell/app-shell";
import { CampaignForm } from "@/components/campaigns/campaign-form";

export default function Page() {
  return (
    <>
      <PageHeader title="New campaign" subtitle="Set the discount and its limits. You add coupon codes after saving." />
      <p className="mb-4">
        <Link className="font-semibold underline" href="/admin/campaigns">
          Back to campaigns
        </Link>
      </p>
      <CampaignForm />
    </>
  );
}
