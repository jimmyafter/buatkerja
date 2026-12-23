import { PageHeader } from "@/components/shell/app-shell";
import { PartnerForm } from "@/components/workforce/partner-form";

export default function Page() {
  return (
    <>
      <PageHeader title="Add an outsourcing partner" subtitle="After adding, approve them on the Pros page and set the contract end date. Then you can invite their Pros." />
      <PartnerForm />
    </>
  );
}
