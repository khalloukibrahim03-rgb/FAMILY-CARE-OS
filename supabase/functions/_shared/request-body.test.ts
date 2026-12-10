import { assertEquals } from "jsr:@std/assert@1";
import { MAX_REQUEST_BODY_BYTES, readJsonBody } from "./request-body.ts";

Deno.test("parses a valid bounded JSON body", async () => {
  const request = new Request("https://example.invalid", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ kind: "general", message: "A useful feedback message." }),
  });
  const result = await readJsonBody(request);
  assertEquals(result.ok, true);
  if (result.ok) {
    assertEquals((result.value as { kind: string }).kind, "general");
  }
});

Deno.test("rejects a declared body larger than the limit before reading", async () => {
  const request = new Request("https://example.invalid", {
    method: "POST",
    headers: { "content-length": String(MAX_REQUEST_BODY_BYTES + 1) },
    body: "{}",
  });
  assertEquals(await readJsonBody(request), {
    ok: false,
    status: 413,
    error: "payload_too_large",
  });
});

Deno.test("enforces the limit while streaming when Content-Length is absent", async () => {
  const oversized = "x".repeat(MAX_REQUEST_BODY_BYTES + 1);
  const request = new Request("https://example.invalid", {
    method: "POST",
    body: oversized,
  });
  assertEquals(await readJsonBody(request), {
    ok: false,
    status: 413,
    error: "payload_too_large",
  });
});

Deno.test("rejects malformed JSON", async () => {
  const request = new Request("https://example.invalid", {
    method: "POST",
    body: "{",
  });
  assertEquals(await readJsonBody(request), {
    ok: false,
    status: 400,
    error: "invalid_json",
  });
});
