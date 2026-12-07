import { MAX_MEMORY_PHOTO_BYTES, resolveMemoryPhotoMimeType } from "./media";

describe("memory photo validation helpers", () => {
  it("accepts the supported image MIME types case-insensitively", () => {
    expect(resolveMemoryPhotoMimeType("IMAGE/JPEG", "photo.bin")).toBe("image/jpeg");
    expect(resolveMemoryPhotoMimeType("image/png", "photo.bin")).toBe("image/png");
    expect(resolveMemoryPhotoMimeType("image/webp", "photo.bin")).toBe("image/webp");
    expect(resolveMemoryPhotoMimeType("image/heic", "photo.bin")).toBe("image/heic");
  });

  it("infers a supported MIME type from the file extension when needed", () => {
    expect(resolveMemoryPhotoMimeType(null, "family.JPG")).toBe("image/jpeg");
    expect(resolveMemoryPhotoMimeType(undefined, "family.heic")).toBe("image/heic");
  });

  it("rejects unsupported formats and unknown files", () => {
    expect(resolveMemoryPhotoMimeType("image/gif", "family.gif")).toBe(null);
    expect(resolveMemoryPhotoMimeType("image/gif", "family.jpg")).toBe(null);
    expect(resolveMemoryPhotoMimeType(null, "family.pdf")).toBe(null);
    expect(resolveMemoryPhotoMimeType(null, null)).toBe(null);
  });

  it("caps memory photos at 10 MiB", () => {
    expect(MAX_MEMORY_PHOTO_BYTES).toBe(10 * 1024 * 1024);
  });
});
