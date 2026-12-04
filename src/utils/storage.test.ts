import { afterEach, describe, expect, it, vi } from "vitest";
import { assertStorageHeadroom, estimateHeadroom, STORAGE_RESERVE_BYTES } from "@/utils/storage";

const MB = 1024 * 1024;

function stubStorage(usage: number, quota: number) {
  Object.defineProperty(navigator, "storage", {
    configurable: true,
    value: { estimate: vi.fn(async () => ({ usage, quota })) },
  });
}

afterEach(() => {
  Object.defineProperty(navigator, "storage", { configurable: true, value: undefined });
});

describe("storage headroom", () => {
  it("reports the free space the browser exposes", async () => {
    stubStorage(40 * MB, 100 * MB);
    expect(await estimateHeadroom()).toEqual({ usage: 40 * MB, quota: 100 * MB, available: 60 * MB });
  });

  it("allows a write that fits with room to spare", async () => {
    stubStorage(10 * MB, 100 * MB);
    await expect(assertStorageHeadroom(20 * MB, "PDF")).resolves.toBeUndefined();
  });

  it("refuses a write that would fill the remaining space", async () => {
    const quota = 100 * MB;
    stubStorage(quota - STORAGE_RESERVE_BYTES - MB, quota);
    await expect(assertStorageHeadroom(10 * MB, "PDF")).rejects.toThrow(/not enough browser storage/i);
  });

  it("stays out of the way when storage cannot be measured", async () => {
    Object.defineProperty(navigator, "storage", { configurable: true, value: undefined });
    await expect(assertStorageHeadroom(500 * MB, "PDF")).resolves.toBeUndefined();
  });
});
