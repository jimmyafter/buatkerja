import { ContactButtons } from "@/components/ui/contact-buttons";
import { formatDateMY, formatDateTimeMY } from "@/lib/utils";
import { ownWords, type RequestDetail } from "@buatkerja/data";
import { AttachmentGallery } from "./attachment-gallery";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { PageHeader } from "@/components/shell/app-shell";
import { getT } from "@/lib/i18n/server";
import { REQUEST_STATUS } from "@/lib/request-status";

/** "Status: Under review. note" is written in English by the data layer; translate the status part. */
function timelineText(text: string, t: (en: string, v?: Record<string, string | number>) => string): string {
  const m = /^Status: ([^.]*)(?:\. (.*))?$/s.exec(text);
  if (!m) return text;
  return `${t("Status")}: ${t(m[1] ?? "")}${m[2] ? `. ${m[2]}` : ""}`;
}

export async function RequestDetailView({
  r,
  showCustomer,
}: {
  r: RequestDetail;
  showCustomer?: boolean;
}) {
  const { t } = await getT();
  const dl: [string, string | null][] = [
    [t("Service"), t(r.categoryName)],
    [t("Property"), `${r.propertyLabel} · ${r.address}`],
    [t("Urgency"), r.urgency === "urgent" ? t("Urgent") : t("Normal")],
    [
      t("Preferred date"),
      r.preferredFrom
        ? r.preferredTo && r.preferredTo !== r.preferredFrom
          ? t("{from} to {to}", { from: formatDateMY(r.preferredFrom), to: formatDateMY(r.preferredTo) })
          : formatDateMY(r.preferredFrom)
        : null,
    ],
    [
      t("Contact"),
      [r.contactName, r.contactPhone].filter(Boolean).join(" · ") || null,
    ],
    ...(showCustomer
      ? ([[t("Customer"), r.customerName]] as [string, string][])
      : []),
  ];
  return (
    <>
      <PageHeader title={r.title} subtitle={r.requestNo} />
      <div className="mb-4">
        <StatusBadge tone={REQUEST_STATUS[r.status].tone}>
          {REQUEST_STATUS[r.status].label}
        </StatusBadge>
      </div>
      <Card>
        {r.answers.length ? (
          <div className="mb-4 rounded-xl bg-accent/40 p-4">
            <p className="mb-2 font-bold">
              {showCustomer ? t("What the customer told us") : t("What you told us")}
            </p>
            <dl className="space-y-1 text-sm">
              {r.answers.map((a) => (
                <div key={a.key} className="flex flex-col sm:flex-row sm:justify-between sm:gap-4">
                  <dt className="text-muted-foreground">{t(a.label)}</dt>
                  <dd className="font-semibold sm:text-right">{t(a.value)}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}
        <p className="whitespace-pre-wrap">
          {ownWords(r.description, r.answers) ||
            (r.answers.length ? "" : t("No description."))}
        </p>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          {dl
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k}>
                <dt className="text-sm text-muted-foreground">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
        </dl>
        {showCustomer && r.customerPhone ? (
          <div className="mt-4 border-t pt-3">
            <p className="text-sm text-muted-foreground">
              {t("Call or message {name}", { name: r.customerName })}
            </p>
            <ContactButtons phone={r.customerPhone} className="mt-1" />
          </div>
        ) : null}
      </Card>
      <Card className="mt-4">
        <h2 className="font-semibold">{t("Photos and files")}</h2>
        <AttachmentGallery items={r.attachments} />
      </Card>
      <Card className="mt-4">
        <h2 className="font-semibold">{t("Timeline")}</h2>
        {r.timeline.length ? (
          <ol className="mt-3 space-y-4">
            {r.timeline.map((ev, i) => (
              <li key={i} className="flex gap-3">
                <span
                  aria-hidden
                  className={`mt-1.5 size-3.5 shrink-0 rounded-full border-2 border-primary ${i === 0 ? "bg-accent" : "bg-primary"}`}
                />
                <span>
                  <span className="block text-sm text-muted-foreground">
                    {formatDateTimeMY(ev.at)}
                    {ev.byCompany ? ` · ${t("Company")}` : ""}
                  </span>
                  {timelineText(ev.text, t)}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-1 text-muted-foreground">{t("No updates yet.")}</p>
        )}
      </Card>
    </>
  );
}
