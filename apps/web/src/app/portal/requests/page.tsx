import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/shell/app-shell";
import { RequestList, Unavailable } from "@/components/requests/request-list";
import { getRequestsRepository } from "@/lib/repositories-server";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function MyRequests() {
  const res = await getRequestsRepository().listMyRequests();
  return (
    <>
      <PageHeader title="Requests" subtitle="Your service requests and where they stand." />
      <div className="mb-4">
        <Link href="/portal/requests/new" className={cn(buttonVariants({ variant: "accent" }))}>New request</Link>
      </div>
      {res.ok ? <RequestList rows={res.data} hrefBase="/portal/requests" /> : <Unavailable message={res.error.message} />}
    </>
  );
}
