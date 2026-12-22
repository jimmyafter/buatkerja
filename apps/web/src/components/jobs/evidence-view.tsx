import {
  formatMyDateTime,
  PHOTO_KIND_LABEL,
  type FieldEvidence,
} from "@buatkerja/data";
import { Card } from "@/components/ui/card";

/** Read-only evidence (photos, materials) for supervisors and staff. Quantities only, never costs. */
export function EvidenceView({ e }: { e: FieldEvidence }) {
  return (
    <>
      <Card className="mt-4">
        <h2 className="font-semibold">Photos</h2>
        {e.photos.length ? (
          <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {e.photos.map((p) => (
              <li key={p.id}>
                {p.url ? (
                  <a href={p.url} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.url}
                      alt={PHOTO_KIND_LABEL[p.kind]}
                      className="aspect-square w-full rounded-lg object-cover"
                    />
                  </a>
                ) : null}
                <span className="font-medium">{PHOTO_KIND_LABEL[p.kind]}</span>
                {p.caption ? ` · ${p.caption}` : ""}
                <br />
                <span className="text-sm text-muted-foreground">
                  {formatMyDateTime(p.takenAt)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-muted-foreground">No photos yet.</p>
        )}
      </Card>
      <Card className="mt-4">
        <h2 className="font-semibold">Materials used</h2>
        {e.materials.length ? (
          <ul className="mt-2 list-disc pl-5">
            {e.materials.map((m) => (
              <li key={m.id}>
                {m.description}: {m.quantity} {m.unit}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-muted-foreground">None recorded.</p>
        )}
      </Card>
    </>
  );
}
