"use client";
import { PHOTO_KIND_LABEL, type JobPhoto } from "@buatkerja/data";
import { AttachmentGallery } from "@/components/requests/attachment-gallery";

/** Job photos as thumbnails; tapping one opens the same full-screen viewer as request photos. */
export function JobPhotos({ photos }: { photos: JobPhoto[] }) {
  return (
    <AttachmentGallery
      items={photos.map((p) => ({
        id: p.id,
        fileName: `${PHOTO_KIND_LABEL[p.kind]}${p.caption ? ` · ${p.caption}` : ""}`,
        mimeType: "image/jpeg",
        url: p.url,
      }))}
    />
  );
}
