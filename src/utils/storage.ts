import { formatBytes } from "@/lib/utils";

export interface StorageHeadroom {
  usage: number;
  quota: number;
  available: number;
}

/** Free space as reported by the browser, or null when it cannot be measured. */
export async function estimateHeadroom(): Promise<StorageHeadroom | null> {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) return null;
  const estimate = await navigator.storage.estimate();
  const usage = estimate.usage ?? 0;
  const quota = estimate.quota ?? 0;
  return { usage, quota, available: Math.max(0, quota - usage) };
}

/** Headroom kept free for autosave, thumbnails, and version snapshots. */
export const STORAGE_RESERVE_BYTES = 5 * 1024 * 1024;

/**
 * Check that a large write will fit before it starts. IndexedDB aborts a
 * transaction when the origin is full, which loses the import after the user
 * waited for it; refusing early with a clear message is kinder.
 */
export async function assertStorageHeadroom(
  requiredBytes: number,
  label: string,
): Promise<void> {
  const headroom = await estimateHeadroom().catch(() => null);
  if (!headroom || headroom.quota <= 0) return;
  const needed = Math.ceil(requiredBytes * 1.15) + STORAGE_RESERVE_BYTES;
  if (headroom.available < needed) {
    const free = formatBytes(headroom.available);
    throw new Error(
      `There is not enough browser storage for this ${label}: ${free} free, about ${formatBytes(needed)} needed. Export a project file and remove a document or empty the trash in Settings, then try again.`,
    );
  }
}
