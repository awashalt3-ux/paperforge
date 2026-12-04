import type { DocumentVersion, PaperDocument, VersionReason } from "@/types/document";
import {
  deleteVersionRecord,
  db,
  getVersion,
  listVersions,
  putDocument,
  putVersion,
} from "@/db/database";
import { createId } from "@/utils/id";
import { base64ToUint8Array, uint8ArrayToBase64 } from "@/utils/files";

export const VERSION_LIMIT = 25;
export const AUTO_VERSION_INTERVAL_MS = 3 * 60 * 1000;

const lastAutoVersionAt = new Map<string, number>();

type SnapshotFields = Pick<DocumentVersion, "snapshot" | "payload" | "sizeBytes">;

async function pipeThrough(
  bytes: Uint8Array,
  transform: TransformStream<Uint8Array, Uint8Array>,
): Promise<Uint8Array> {
  const source = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
  const reader = source.pipeThrough(transform).getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.byteLength;
    }
  }
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

async function gzip(bytes: Uint8Array): Promise<Uint8Array> {
  return pipeThrough(bytes, new CompressionStream("gzip"));
}

async function gunzip(bytes: Uint8Array): Promise<Uint8Array> {
  return pipeThrough(bytes, new DecompressionStream("gzip"));
}

/**
 * Serialise a snapshot for storage. Snapshots carry inline image data URLs, so a
 * document saved 25 times would otherwise store 25 copies of every image at
 * full size; gzip cuts that down a lot. Environments without CompressionStream
 * fall back to the uncompressed document so history never silently stops
 * working.
 */
export async function encodeVersionSnapshot(document: PaperDocument): Promise<SnapshotFields> {
  const json = JSON.stringify(document);
  if (typeof CompressionStream === "undefined") {
    return { snapshot: document, sizeBytes: json.length };
  }
  const packed = await gzip(new TextEncoder().encode(json));
  return { payload: uint8ArrayToBase64(packed), sizeBytes: packed.byteLength };
}

/** Read a snapshot regardless of how it was stored. */
export async function decodeVersionSnapshot(version: DocumentVersion): Promise<PaperDocument> {
  if (version.payload) {
    const raw = await gunzip(base64ToUint8Array(version.payload));
    return JSON.parse(new TextDecoder().decode(raw)) as PaperDocument;
  }
  if (version.snapshot) return structuredClone(version.snapshot);
  throw new Error("This version has no snapshot data.");
}

export async function recordVersion(
  document: PaperDocument,
  reason: VersionReason,
  label?: string,
): Promise<DocumentVersion> {
  const version: DocumentVersion = {
    id: createId("version"),
    documentId: document.id,
    createdAt: Date.now(),
    reason,
    label,
    pageCount: document.pages.length,
    ...(await encodeVersionSnapshot(structuredClone(document))),
  };
  await putVersion(version);
  await pruneVersions(document.id);
  return version;
}

/** One automatic snapshot every few minutes of active editing. */
export async function maybeAutoVersion(
  document: PaperDocument,
  now = Date.now(),
): Promise<DocumentVersion | null> {
  const last = lastAutoVersionAt.get(document.id) ?? 0;
  if (now - last < AUTO_VERSION_INTERVAL_MS) return null;
  lastAutoVersionAt.set(document.id, now);
  return recordVersion(document, "autosave");
}

export async function pruneVersions(documentId: string): Promise<number> {
  const versions = await listVersions(documentId);
  const stale = versions.slice(VERSION_LIMIT);
  for (const version of stale) {
    await deleteVersionRecord(version.id);
  }
  return stale.length;
}

export async function listDocumentVersions(documentId: string): Promise<DocumentVersion[]> {
  return listVersions(documentId);
}

export async function removeVersion(id: string): Promise<void> {
  await deleteVersionRecord(id);
}

/**
 * Restore a snapshot. The current state is first saved as a version so the
 * restore itself can be undone from the timeline.
 */
export async function restoreDocumentVersion(versionId: string): Promise<PaperDocument | null> {
  const version = await getVersion(versionId);
  if (!version) return null;
  const current = await db.documents.get(version.documentId);
  if (current) {
    await recordVersion(current, "restore", "Before restore");
  }
  const restored = await decodeVersionSnapshot(version);
  restored.id = version.documentId;
  restored.updatedAt = Date.now();
  restored.revision = createId("rev");
  await putDocument(restored);
  return restored;
}
