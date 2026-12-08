export type MemoryMediaType = "photo" | "video" | "audio";

export const MAX_MEMORY_PHOTO_BYTES = 10 * 1024 * 1024;
export const MAX_MEMORY_VIDEO_BYTES = 50 * 1024 * 1024;
export const MAX_MEMORY_AUDIO_BYTES = 15 * 1024 * 1024;
export const MAX_MEMORY_AUDIO_DURATION_SECONDS = 120;
export const MAX_MEMORY_VIDEO_DURATION_SECONDS = 120;

const supportedMedia: Record<MemoryMediaType, Record<string, string>> = {
  photo: {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/heic": "heic",
  },
  video: {
    "video/mp4": "mp4",
    "video/quicktime": "mov",
  },
  audio: {
    "audio/m4a": "m4a",
    "audio/webm": "webm",
    "audio/mpeg": "mp3",
    "audio/wav": "wav",
  },
};

export function resolveMemoryMediaMimeType(
  mediaType: MemoryMediaType,
  mimeType: string | null | undefined,
  fileName: string | null | undefined,
): string | null {
  const supported = supportedMedia[mediaType];
  const supplied = mimeType?.trim().toLowerCase();
  if (supplied) {
    return Object.entries(supported).some(([mime]) => mime === supplied) ? supplied : null;
  }

  const extension = fileName?.split(".").pop()?.toLowerCase();
  if (!extension) return null;
  return Object.entries(supported).find(([, ext]) => ext === extension)?.[0] ?? null;
}

export function resolveMemoryMediaExtension(
  mediaType: MemoryMediaType,
  mimeType: string,
): string | null {
  return supportedMedia[mediaType][mimeType.trim().toLowerCase()] ?? null;
}

export function getMaxMemoryMediaBytes(mediaType: MemoryMediaType): number {
  if (mediaType === "photo") return MAX_MEMORY_PHOTO_BYTES;
  if (mediaType === "video") return MAX_MEMORY_VIDEO_BYTES;
  return MAX_MEMORY_AUDIO_BYTES;
}

export function resolveMemoryPhotoMimeType(
  mimeType: string | null | undefined,
  fileName: string | null | undefined,
): string | null {
  return resolveMemoryMediaMimeType("photo", mimeType, fileName);
}

export const MEMORY_SIGNED_URL_TTL_SECONDS = 15 * 60;
export const MEMORY_SIGNED_URL_REFRESH_INTERVAL_MS = 10 * 60 * 1000;
