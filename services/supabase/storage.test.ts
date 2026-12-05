import * as SecureStore from "expo-secure-store";

import { LargeSecureStore } from "./storage";

jest.mock("expo-secure-store", () => {
  const store = new Map<string, string>();
  return {
    __store: store,
    getItemAsync: jest.fn((key: string) =>
      Promise.resolve(store.get(key) ?? null),
    ),
    setItemAsync: jest.fn((key: string, value: string) => {
      store.set(key, value);
      return Promise.resolve();
    }),
    deleteItemAsync: jest.fn((key: string) => {
      store.delete(key);
      return Promise.resolve();
    }),
  };
});

const mocked = SecureStore as unknown as {
  __store: Map<string, string>;
};

describe("LargeSecureStore", () => {
  const store = new LargeSecureStore();

  beforeEach(() => {
    mocked.__store.clear();
  });

  it("stores small values without chunking", async () => {
    await store.setItem("k1", "hello");
    expect(mocked.__store.get("k1")).toBe("hello");
    await expect(store.getItem("k1")).resolves.toBe("hello");
  });

  it("chunks large values transparently", async () => {
    const value = "x".repeat(5000);
    await store.setItem("k2", value);
    // head key holds the chunk marker, data lives in chunk keys
    expect(mocked.__store.get("k2")).toMatch(/^__FCOS_CHUNKS__:/);
    await expect(store.getItem("k2")).resolves.toBe(value);
  });

  it("removes every chunk on removeItem", async () => {
    const value = "y".repeat(5000);
    await store.setItem("k3", value);
    await store.removeItem("k3");
    expect(mocked.__store.has("k3")).toBe(false);
    expect(mocked.__store.has("k3.0")).toBe(false);
    await expect(store.getItem("k3")).resolves.toBeNull();
  });

  it("returns null for missing keys", async () => {
    await expect(store.getItem("missing")).resolves.toBeNull();
  });
});
