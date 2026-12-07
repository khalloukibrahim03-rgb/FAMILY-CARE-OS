export const MAX_MEMORY_PHOTO_BYTES = 10 * 1024 * 1024;

const supportedTypes: Record<string, string> = {
  "image/jpeg": "image/jpeg",
  "image/png": "image/png",
  "image/webp": "image/webp",
  "image/heic": "image/heic",
};

const extensionTypes: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
};

export function resolveMemoryPhotoMimeType(
  mimeType: string | null | undefined,
  fileName: string | null | undefined,
): string | null {
  const supplied = mimeType?.trim().toLowerCase();
  if (supplied && supportedTypes[supplied]) return supportedTypes[supplied];

  const extension = fileName?.split(".").pop()?.toLowerCase();
  return extension ? extensionTypes[extension] ?? null : null;
}
