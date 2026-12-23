import Link from "next/link";
import { PageHeader } from "@/components/shell/app-shell";
import { createServerSupabase } from "@/lib/supabase/server";

const LABEL: Record<string, string> = {
  pending: "Waiting",
  sent: "Emailed",
  skipped: "Not emailed",
  failed: "Failed",
};

export default async function Page() {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("admin_messages_sent", {
    p_limit: 100,
  });
  const rows = data ?? [];
  const fmt = new Intl.DateTimeFormat("en-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  return (
    <div className="space-y-5">
      <PageHeader
        title="Messages sent"
        subtitle="The last 100 notifications and whether the email went out."
      />
      <Link href="/admin/notifications" className="text-sm font-semibold underline">
        Back to notifications
      </Link>
      {error ? (
        <p className="text-destructive">You do not have access to this list.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-muted-foreground">
              <tr>
                <th className="p-3">When</th>
                <th className="p-3">To</th>
                <th className="p-3">Message</th>
                <th className="p-3">Email</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r: (typeof rows)[number]) => (
                <tr key={r.id} className="border-b last:border-0 align-top">
                  <td className="whitespace-nowrap p-3">{fmt.format(new Date(r.created_at))}</td>
                  <td className="p-3">
                    <p className="font-semibold">{r.recipient_name || r.recipient_email}</p>
                    <p className="text-xs text-muted-foreground">{r.recipient_role === "worker" ? "pro" : r.recipient_role}</p>
                  </td>
                  <td className="p-3">{r.title}</td>
                  <td className="p-3">
                    <span className={r.email_status === "failed" ? "font-semibold text-destructive" : ""}>
                      {LABEL[r.email_status] ?? r.email_status}
                    </span>
                    {r.email_error ? (
                      <p className="max-w-56 truncate text-xs text-muted-foreground" title={r.email_error}>
                        {r.email_error}
                      </p>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
