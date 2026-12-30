import { createClient } from "@/lib/supabase/client";

export type MediaBucket = "products" | "categories" | "brands";

/** Réduit la photo dans le navigateur (1600 px, WebP) : envoi rapide et boutique légère. */
async function compress(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("conversion"))), "image/webp", 0.84)
  );
}

/**
 * Envoie une photo ou une vidéo directement au stockage Supabase. Passer par le
 * serveur du site limiterait les fichiers à 1 Mo. Les règles du stockage
 * n'acceptent que les administrateurs.
 */
export async function uploadMedia(bucket: MediaBucket, file: File): Promise<{ url?: string; error?: string }> {
  const isVideo = file.type.startsWith("video/");
  try {
    const body = isVideo ? file : await compress(file);
    // Safari ne sait pas produire du WebP et renvoie du PNG.
    const ext = isVideo ? file.name.split(".").pop() || "mp4" : body.type === "image/webp" ? "webp" : "png";
    const storage = createClient().storage.from(bucket);
    const { data, error } = await storage.upload(`${crypto.randomUUID()}.${ext}`, body, {
      contentType: body.type, cacheControl: "31536000",
    });
    if (error) throw error;
    return { url: storage.getPublicUrl(data.path).data.publicUrl };
  } catch (e) {
    console.error("[Supabase] upload", e);
    return {
      error: isVideo
        ? `« ${file.name} » n'a pas pu être envoyée. Utilisez une vidéo MP4 de moins de 50 Mo.`
        : `« ${file.name} » n'a pas pu être envoyée. Utilisez une photo JPG, PNG ou WebP.`,
    };
  }
}
