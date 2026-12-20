import { describe, expect, it } from "vitest";
import { MAX_PHOTO_BASE64_CHARS, MAX_PHOTO_BYTES, MEDIA_ID_PATTERN, detectPhotoMime, mediaUrl } from "./media";

describe("detectPhotoMime", () => {
  it("recognises jpeg, png and webp by their bytes", () => {
    expect(detectPhotoMime(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0]))).toBe("image/jpeg");
    expect(detectPhotoMime(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe("image/png");
    expect(
      detectPhotoMime(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50])),
    ).toBe("image/webp");
  });

  it("rejects everything else, including scripts and svg", () => {
    expect(detectPhotoMime(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(detectPhotoMime(new TextEncoder().encode("<script>alert(1)</script>"))).toBeNull();
    expect(detectPhotoMime(new Uint8Array())).toBeNull();
    expect(detectPhotoMime(Uint8Array.from([0xff, 0xd8]))).toBeNull();
  });
});

describe("media helpers", () => {
  it("builds a path and only accepts uuid ids", () => {
    const id = "1b208a73-e9f1-4bc4-a57f-7c42fb8efa94";
    expect(mediaUrl(id)).toBe(`/media/${id}`);
    expect(MEDIA_ID_PATTERN.test(id)).toBe(true);
    expect(MEDIA_ID_PATTERN.test("../etc/passwd")).toBe(false);
    expect(MEDIA_ID_PATTERN.test(`${id}x`)).toBe(false);
  });

  it("allows a base64 string slightly longer than the byte limit", () => {
    expect(MAX_PHOTO_BASE64_CHARS).toBeGreaterThan(MAX_PHOTO_BYTES);
  });
});
