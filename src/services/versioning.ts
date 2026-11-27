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

export const VERSION_LIMIT = 25;
export const AUTO_VERSION_INTERVAL_MS = 3 * 60 * 1000;

const lastAutoVersionAt = new Map<string, number>();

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
    snapshot: structuredClone(document),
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
  const restored = structuredClone(version.snapshot);
  restored.id = version.documentId;
  restored.updatedAt = Date.now();
  await putDocument(restored);
  return restored;
}
