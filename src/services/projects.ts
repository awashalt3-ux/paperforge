import {
  db,
  getDocument,
  listCollections,
  listPdfAssets,
} from "@/db/database";
import type {
  LibraryDocumentEntry,
  LibraryFile,
  PaperDocument,
  ProjectAsset,
  ProjectFile,
  StoredPdfAsset,
} from "@/types/document";
import { arrayBufferToBase64, base64ToArrayBuffer } from "@/utils/files";
import { downloadBlob, safeFileName } from "@/lib/utils";
import { assertStorageHeadroom } from "@/utils/storage";
import {
  libraryFileSchema,
  projectFileSchema,
  formatValidationError,
} from "@/utils/validation";
import { createAssetId, createDocumentId, createId } from "@/utils/id";

export const PROJECT_MIME = "application/x-paperforge-project";

/** Portable project files carry base64 assets, so they are larger than the PDFs. */
const MAX_PROJECT_FILE_BYTES = 300 * 1024 * 1024;
const MAX_LIBRARY_FILE_BYTES = 250 * 1024 * 1024;

export class ProjectFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProjectFileError";
  }
}

export async function buildProjectFile(documentId: string): Promise<ProjectFile> {
  const document = await getDocument(documentId);
  if (!document) throw new ProjectFileError("This document no longer exists.");
  const assets = await listPdfAssets(documentId);
  return {
    format: "paperforge-project",
    version: 1,
    exportedAt: Date.now(),
    document,
    assets: serializeAssets(assets),
  };
}

function serializeAssets(assets: StoredPdfAsset[]): ProjectAsset[] {
  return assets.map((asset) => ({
    id: asset.id,
    name: asset.name,
    mimeType: asset.mimeType,
    pageCount: asset.pageCount,
    data: arrayBufferToBase64(asset.bytes),
  }));
}

export async function exportProjectFile(documentId: string, title: string): Promise<void> {
  const project = await buildProjectFile(documentId);
  const blob = new Blob([JSON.stringify(project)], { type: "application/json" });
  downloadBlob(blob, safeFileName(title, "paperforge.json"));
}

function remapDocument(
  document: PaperDocument,
  documentId: string,
  assetMap: Map<string, string>,
): PaperDocument {
  const now = Date.now();
  return {
    ...structuredClone(document),
    id: documentId,
    createdAt: now,
    updatedAt: now,
    pages: document.pages.map((page) =>
      page.source
        ? {
            ...page,
            source: {
              ...page.source,
              assetId: assetMap.get(page.source.assetId) ?? page.source.assetId,
            },
          }
        : page,
    ),
  };
}

/**
 * Copies a document and its assets under fresh IDs, so importing the same file
 * twice produces two independent documents and never overwrites work.
 * Pure: the caller decides when and in which transaction to write the result.
 */
function prepareDocumentImport(
  document: PaperDocument,
  assets: ProjectAsset[],
  collectionId: string | null = null,
): { document: PaperDocument; assets: StoredPdfAsset[] } {
  const documentId = createDocumentId();
  const assetMap = new Map<string, string>();
  const storedAssets: StoredPdfAsset[] = assets.map((asset) => {
    const id = createAssetId();
    assetMap.set(asset.id, id);
    return {
      id,
      documentId,
      name: asset.name,
      mimeType: asset.mimeType || "application/pdf",
      pageCount: asset.pageCount,
      bytes: base64ToArrayBuffer(asset.data),
      createdAt: Date.now(),
    };
  });
  const copy = remapDocument(document, documentId, assetMap);
  copy.collectionId = collectionId;
  return { document: copy, assets: storedAssets };
}

/**
 * Imported titles never collide with titles already in the workspace: the
 * second "Invoice" becomes "Invoice (2)".
 */
function uniqueName(taken: Set<string>, name: string, fallback: string): string {
  const base = name.trim() || fallback;
  let candidate = base;
  let counter = 2;
  while (taken.has(candidate.toLowerCase())) {
    candidate = `${base} (${counter})`;
    counter += 1;
  }
  taken.add(candidate.toLowerCase());
  return candidate;
}

async function existingTitles(): Promise<Set<string>> {
  const documents = await db.documents.toArray();
  return new Set(documents.map((document) => document.title.toLowerCase()));
}

async function parseJsonFile(file: File, limit: number, label: string): Promise<unknown> {
  if (file.size > limit) {
    throw new ProjectFileError(
      `This ${label} is larger than the ${Math.round(limit / (1024 * 1024))} MB import limit.`,
    );
  }
  try {
    await assertStorageHeadroom(file.size, label);
  } catch (error) {
    throw new ProjectFileError(error instanceof Error ? error.message : "Storage is full.");
  }
  try {
    return JSON.parse(await file.text());
  } catch {
    throw new ProjectFileError(`This is not a readable Paperforge ${label}.`);
  }
}

/**
 * Validate and import a Paperforge project. IDs are regenerated so importing a
 * project twice creates two independent documents and never overwrites work.
 */
export async function importProjectFile(file: File): Promise<PaperDocument> {
  const parsedJson = await parseJsonFile(file, MAX_PROJECT_FILE_BYTES, "project file");
  const result = projectFileSchema.safeParse(parsedJson);
  if (!result.success) {
    throw new ProjectFileError(
      `This project file is not valid. ${formatValidationError(result.error)}`,
    );
  }
  const project = result.data;
  const { document, assets } = prepareDocumentImport(project.document, project.assets);
  const title = uniqueName(await existingTitles(), project.document.title, "Untitled document");
  document.title = title;
  document.metadata = { ...document.metadata, title };

  await db.transaction("rw", db.documents, db.pdfAssets, async () => {
    await db.documents.put(document);
    for (const asset of assets) await db.pdfAssets.put(asset);
  });
  return document;
}

/* -------------------------------------------------------------------------- */
/* Library backup and restore                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Collect every active document, its PDF assets, and the workspace collections.
 * Trashed documents are excluded: the trash is a staging area, not a backup.
 */
export async function buildLibraryFile(): Promise<LibraryFile> {
  const all = await db.documents.toArray();
  const active = all.filter((document) => !document.deletedAt);
  if (active.length === 0) {
    throw new ProjectFileError("There are no documents to back up.");
  }
  const entries: LibraryDocumentEntry[] = [];
  for (const document of active) {
    entries.push({
      document,
      assets: serializeAssets(await listPdfAssets(document.id)),
    });
  }
  return {
    format: "paperforge-library",
    version: 1,
    exportedAt: Date.now(),
    collections: await listCollections(),
    documents: entries,
  };
}

function libraryFileName(): string {
  const stamp = new Date().toISOString().slice(0, 10);
  return safeFileName(`Paperforge library ${stamp}`, "paperforge-library.json");
}

export async function exportLibraryFile(): Promise<number> {
  const library = await buildLibraryFile();
  const blob = new Blob([JSON.stringify(library)], { type: "application/json" });
  downloadBlob(blob, libraryFileName());
  return library.documents.length;
}

export interface LibraryImportResult {
  documents: number;
  collections: number;
}

/**
 * Restore a library backup into this browser. Like project imports, every
 * document, asset, and collection is written under a fresh ID, so restoring a
 * backup twice adds copies instead of overwriting anything.
 */
export async function importLibraryFile(file: File): Promise<LibraryImportResult> {
  const parsedJson = await parseJsonFile(file, MAX_LIBRARY_FILE_BYTES, "library backup");
  const result = libraryFileSchema.safeParse(parsedJson);
  if (!result.success) {
    throw new ProjectFileError(
      `This library backup is not valid. ${formatValidationError(result.error)}`,
    );
  }
  const library = result.data;

  const existingCollections = await listCollections();
  const collectionNames = new Set(
    existingCollections.map((collection) => collection.name.toLowerCase()),
  );
  const collectionMap = new Map<string, string>();
  const collections = library.collections.map((collection) => {
    const id = createId("collection");
    collectionMap.set(collection.id, id);
    return {
      ...collection,
      id,
      name: uniqueName(collectionNames, collection.name, "Collection"),
      updatedAt: Date.now(),
    };
  });

  const titles = await existingTitles();
  const prepared = library.documents.map((entry) => {
    const collectionId = entry.document.collectionId
      ? (collectionMap.get(entry.document.collectionId) ?? null)
      : null;
    const { document, assets } = prepareDocumentImport(entry.document, entry.assets, collectionId);
    const title = uniqueName(titles, entry.document.title, "Untitled document");
    document.title = title;
    document.metadata = { ...document.metadata, title };
    return { document, assets };
  });

  await db.transaction(
    "rw",
    db.documents,
    db.pdfAssets,
    db.collections,
    async () => {
      for (const collection of collections) await db.collections.put(collection);
      for (const entry of prepared) {
        await db.documents.put(entry.document);
        for (const asset of entry.assets) await db.pdfAssets.put(asset);
      }
    },
  );

  return { documents: prepared.length, collections: collections.length };
}
