import {
  getMaxMemoryMediaBytes,
  MAX_MEMORY_AUDIO_BYTES,
  MAX_MEMORY_AUDIO_DURATION_SECONDS,
  MAX_MEMORY_PHOTO_BYTES,
  MAX_MEMORY_VIDEO_BYTES,
  MAX_MEMORY_VIDEO_DURATION_SECONDS,
  MEMORY_SIGNED_URL_REFRESH_INTERVAL_MS,
  MEMORY_SIGNED_URL_TTL_SECONDS,
  resolveMemoryMediaExtension,
  resolveMemoryMediaMimeType,
  resolveMemoryPhotoMimeType,
} from "./media";

describe("memory media validation helpers", () => {
  it("accepts supported photo MIME types case-insensitively", () => {
    expect(resolveMemoryPhotoMimeType("IMAGE/JPEG", "photo.bin")).toBe("image/jpeg");
    expect(resolveMemoryPhotoMimeType("image/png", "photo.bin")).toBe("image/png");
    expect(resolveMemoryPhotoMimeType("image/webp", "photo.bin")).toBe("image/webp");
    expect(resolveMemoryPhotoMimeType("image/heic", "photo.bin")).toBe("image/heic");
  });

  it("infers supported photo MIME types from extensions", () => {
    expect(resolveMemoryPhotoMimeType(null, "family.JPG")).toBe("image/jpeg");
    expect(resolveMemoryPhotoMimeType(undefined, "family.heic")).toBe("image/heic");
  });

  it("accepts supported video and voice formats", () => {
    expect(resolveMemoryMediaMimeType("video", "video/mp4", "clip.mp4")).toBe("video/mp4");
    expect(resolveMemoryMediaMimeType("video", "video/quicktime", "clip.mov")).toBe("video/quicktime");
    expect(resolveMemoryMediaMimeType("audio", "audio/m4a", "voice.m4a")).toBe("audio/m4a");
    expect(resolveMemoryMediaMimeType("audio", "audio/webm", "voice.webm")).toBe("audio/webm");
    expect(resolveMemoryMediaMimeType("audio", "audio/mpeg", "voice.mp3")).toBe("audio/mpeg");
    expect(resolveMemoryMediaMimeType("audio", "audio/wav", "voice.wav")).toBe("audio/wav");
  });

  it("infers video and audio formats when the picker omits MIME metadata", () => {
    expect(resolveMemoryMediaMimeType("video", null, "family.MOV")).toBe("video/quicktime");
    expect(resolveMemoryMediaMimeType("audio", undefined, "voice.webm")).toBe("audio/webm");
  });

  it("rejects unsupported formats and media-type mismatches", () => {
    expect(resolveMemoryPhotoMimeType("image/gif", "family.gif")).toBe(null);
    expect(resolveMemoryMediaMimeType("video", "image/jpeg", "photo.jpg")).toBe(null);
    expect(resolveMemoryMediaMimeType("audio", "video/mp4", "clip.mp4")).toBe(null);
    expect(resolveMemoryMediaMimeType("audio", null, "voice.pdf")).toBe(null);
    expect(resolveMemoryMediaMimeType("photo", null, null)).toBe(null);
  });

  it("returns the correct extension and enforces bounded media sizes", () => {
    expect(resolveMemoryMediaExtension("video", "video/quicktime")).toBe("mov");
    expect(resolveMemoryMediaExtension("audio", "audio/webm")).toBe("webm");
    expect(getMaxMemoryMediaBytes("photo")).toBe(10 * 1024 * 1024);
    expect(getMaxMemoryMediaBytes("video")).toBe(50 * 1024 * 1024);
    expect(getMaxMemoryMediaBytes("audio")).toBe(15 * 1024 * 1024);
    expect(MAX_MEMORY_PHOTO_BYTES).toBe(10 * 1024 * 1024);
    expect(MAX_MEMORY_VIDEO_BYTES).toBe(50 * 1024 * 1024);
    expect(MAX_MEMORY_AUDIO_BYTES).toBe(15 * 1024 * 1024);
    expect(MAX_MEMORY_AUDIO_DURATION_SECONDS).toBe(120);
    expect(MAX_MEMORY_VIDEO_DURATION_SECONDS).toBe(120);
    expect(MEMORY_SIGNED_URL_TTL_SECONDS).toBe(900);
    expect(MEMORY_SIGNED_URL_REFRESH_INTERVAL_MS).toBe(600000);
  });
});
