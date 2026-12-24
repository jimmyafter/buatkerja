"use client";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { stepIndex } from "./gallery-nav";
import { useT } from "@/lib/i18n/context";

export type GalleryItem = {
  id: string;
  fileName: string;
  mimeType?: string;
  url?: string;
};

/** Thumbnails for a request's photos and files. Photos open in a full-screen viewer on the same page; PDFs open in a new tab. */
export function AttachmentGallery({
  items,
  small = false,
}: {
  items: GalleryItem[];
  /** Tiny thumbnails without file names, for summaries. */
  small?: boolean;
}) {
  const { t } = useT();
  const photos = items.filter((i) => i.url && i.mimeType?.startsWith("image/"));
  const [open, setOpen] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const touchX = useRef<number | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  const close = useCallback(() => {
    setOpen(null);
    opener.current?.focus();
  }, []);
  const go = useCallback(
    (d: 1 | -1) =>
      setOpen((i) => (i === null ? i : stepIndex(i, photos.length, d))),
    [photos.length],
  );

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, close, go]);

  if (!items.length)
    return <p className="mt-1 text-muted-foreground">{t("None attached.")}</p>;

  const current = open === null ? null : photos[open];

  return (
    <>
      <ul className={small ? "mt-2 flex flex-wrap gap-2" : "mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"}>
        {items.map((a) => {
          const photoIndex = photos.findIndex((p) => p.id === a.id);
          return (
            <li
              key={a.id}
              className={small ? "size-16 overflow-hidden rounded-lg border bg-muted" : "overflow-hidden rounded-xl border bg-muted"}
            >
              {photoIndex >= 0 ? (
                <button
                  type="button"
                  className="block w-full text-left"
                  onClick={(e) => {
                    opener.current = e.currentTarget;
                    setOpen(photoIndex);
                  }}
                  aria-label={`${t("View photo")} ${a.fileName}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={a.url}
                    alt={a.fileName}
                    className={small ? "size-16 object-cover" : "aspect-square w-full object-cover"}
                  />
                  {small ? null : (
                    <span className="block truncate px-2 py-1.5 text-xs font-medium">
                      {a.fileName}
                    </span>
                  )}
                </button>
              ) : (
                <a
                  href={a.url}
                  target="_blank"
                  rel="noreferrer"
                  className="block"
                >
                  <span className={small ? "flex size-16 items-center justify-center text-xs font-semibold" : "flex aspect-square items-center justify-center text-sm font-semibold"}>
                    PDF
                  </span>
                  {small ? null : (
                    <span className="block truncate px-2 py-1.5 text-xs font-medium">
                      {a.fileName}
                    </span>
                  )}
                </a>
              )}
            </li>
          );
        })}
      </ul>

      {current ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${t("Photo {n} of {total}", { n: open! + 1, total: photos.length })}: ${current.fileName}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90"
          onClick={close}
          onTouchStart={(e) => {
            touchX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            const start = touchX.current;
            const end = e.changedTouches[0]?.clientX;
            touchX.current = null;
            if (
              start === null ||
              end === undefined ||
              Math.abs(end - start) < 50
            )
              return;
            go(end < start ? 1 : -1);
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={current.url}
            alt={current.fileName}
            className="max-h-[88dvh] max-w-[94vw] rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            ref={closeRef}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              close();
            }}
            aria-label={t("Close")}
            className="absolute top-4 right-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/30"
          >
            <X className="size-6" aria-hidden />
          </button>
          {photos.length > 1 ? (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  go(-1);
                }}
                aria-label={t("Previous photo")}
                className="absolute left-3 rounded-full bg-white/15 p-2 text-white hover:bg-white/30"
              >
                <ChevronLeft className="size-7" aria-hidden />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  go(1);
                }}
                aria-label={t("Next photo")}
                className="absolute right-3 rounded-full bg-white/15 p-2 text-white hover:bg-white/30"
              >
                <ChevronRight className="size-7" aria-hidden />
              </button>
            </>
          ) : null}
          <p className="absolute bottom-4 left-1/2 max-w-[90vw] -translate-x-1/2 truncate rounded-full bg-black/60 px-3 py-1 text-sm text-white">
            {open! + 1} / {photos.length} · {current.fileName}
          </p>
        </div>
      ) : null}
    </>
  );
}
