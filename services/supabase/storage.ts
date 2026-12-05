// Chunked SecureStore adapter for Supabase sessions.
// expo-secure-store limits values to 2048 bytes; Supabase session JSON can
// exceed that, so values are transparently split across keys.
import * as SecureStore from "expo-secure-store";

const CHUNK_SIZE = 2000;
const MARKER = "__FCOS_CHUNKS__:";

async function getChunks(key: string): Promise<string | null> {
  const head = await SecureStore.getItemAsync(key);
  if (head == null) return null;
  if (!head.startsWith(MARKER)) return head;
  const count = parseInt(head.slice(MARKER.length), 10);
  if (!Number.isFinite(count) || count < 1) return null;
  const parts: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const part = await SecureStore.getItemAsync(`${key}.${i}`);
    if (part == null) return null; // corrupted store — treat as missing
    parts.push(part);
  }
  return parts.join("");
}

async function setChunks(key: string, value: string): Promise<void> {
  if (value.length <= CHUNK_SIZE) {
    await SecureStore.setItemAsync(key, value);
    return;
  }
  const chunks: string[] = [];
  for (let i = 0; i < value.length; i += CHUNK_SIZE) {
    chunks.push(value.slice(i, i + CHUNK_SIZE));
  }
  await SecureStore.setItemAsync(key, `${MARKER}${chunks.length}`);
  await Promise.all(
    chunks.map((chunk, i) => SecureStore.setItemAsync(`${key}.${i}`, chunk)),
  );
}

async function removeChunks(key: string): Promise<void> {
  const head = await SecureStore.getItemAsync(key);
  if (head?.startsWith(MARKER)) {
    const count = parseInt(head.slice(MARKER.length), 10);
    if (Number.isFinite(count)) {
      await Promise.all(
        Array.from({ length: count }, (_, i) =>
          SecureStore.deleteItemAsync(`${key}.${i}`),
        ),
      );
    }
  }
  await SecureStore.deleteItemAsync(key);
}

// Shape expected by supabase-js v2 auth storage.
export class LargeSecureStore {
  async getItem(key: string): Promise<string | null> {
    return getChunks(key);
  }

  async setItem(key: string, value: string): Promise<void> {
    await setChunks(key, value);
  }

  async removeItem(key: string): Promise<void> {
    await removeChunks(key);
  }
}
