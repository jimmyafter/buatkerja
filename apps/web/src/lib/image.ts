/** The shape both upload paths use. */
export interface UploadFile {
  name: string;
  type: string;
  size: number;
  data: Blob;
}

const MAX_EDGE = 1600;
const QUALITY = 0.8;
const SKIP_BELOW_BYTES = 300 * 1024;

/**
 * Shrinks a photo in the browser before upload: longest side 1600 px, saved as JPEG at 80% quality.
 * This also drops hidden data such as the GPS position stored in the photo. PDFs, small photos and
 * anything that cannot be processed are uploaded unchanged, and a result that is not smaller is discarded.
 */
export async function compressImage(file: UploadFile): Promise<UploadFile> {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size < SKIP_BELOW_BYTES ||
    typeof createImageBitmap !== "function" ||
    typeof document === "undefined"
  )
    return file;
  try {
    const bitmap = await createImageBitmap(file.data, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#fff"; // transparent PNGs become white instead of black
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", QUALITY));
    if (!blob || blob.size >= file.size) return file;
    return {
      name: file.name.replace(/\.[^.]+$/, "") + ".jpg",
      type: "image/jpeg",
      size: blob.size,
      data: blob,
    };
  } catch {
    return file;
  }
}
