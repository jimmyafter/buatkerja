import { PageHeader } from "@/components/shell/app-shell";
import { PartnerForm } from "@/components/workforce/partner-form";

export default function Page() {
  return (
    <>
      <PageHeader title="Add an outsourcing partner" subtitle="After adding, approve them on the Workers page and set the contract end date. Then you can invite their workers." />
      <PartnerForm />
    </>
  );
}
