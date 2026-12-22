import { type FieldEvidence } from "@buatkerja/data";
import { JobPhotos } from "./job-photos";
import { Card } from "@/components/ui/card";

/** Read-only evidence (photos, materials) for supervisors and staff. Quantities only, never costs. */
export function EvidenceView({ e }: { e: FieldEvidence }) {
  return (
    <>
      <Card className="mt-4">
        <h2 className="font-semibold">Photos</h2>
        {e.photos.length ? (
          <JobPhotos photos={e.photos} />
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
