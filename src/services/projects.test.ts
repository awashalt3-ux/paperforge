import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  clearAllData,
  db,
  getPdfAsset,
  listPdfAssets,
  putCollection,
  putDocument,
  putPdfAsset,
} from "@/db/database";
import type { DocumentCollection, PaperDocument, StoredPdfAsset } from "@/types/document";
import { createBlankDocument } from "@/utils/documentFactory";
import {
  buildLibraryFile,
  importLibraryFile,
  importProjectFile,
  ProjectFileError,
} from "@/services/projects";

function pdfBytes(size = 24): ArrayBuffer {
  const bytes = new Uint8Array(size);
  bytes.set([0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
  return bytes.buffer;
}

function jsonFile(value: unknown, name = "backup.json"): File {
  return new File([JSON.stringify(value)], name, { type: "application/json" });
}

async function seedImportedDocument(options: { title: string; collectionId?: string | null }) {
  const document: PaperDocument = createBlankDocument({ title: options.title });
  document.collectionId = options.collectionId ?? null;
  const assetId = `asset_${options.title}`;
  document.pages[0].source = { assetId, pageIndex: 0, originalName: `${options.title}.pdf` };
  const asset: StoredPdfAsset = {
    id: assetId,
    documentId: document.id,
    name: `${options.title}.pdf`,
    mimeType: "application/pdf",
    bytes: pdfBytes(),
    pageCount: 1,
    createdAt: Date.now(),
  };
  await putDocument(document);
  await putPdfAsset(asset);
  return { document, asset };
}

function collection(name: string): DocumentCollection {
  const now = Date.now();
  return { id: `collection_${name}`, name, color: "#0d9488", createdAt: now, updatedAt: now };
}

beforeEach(async () => {
  await clearAllData();
});

describe("library backup", () => {
  it("collects active documents, their assets, and collections", async () => {
    await putCollection(collection("Clients"));
    const { document } = await seedImportedDocument({
      title: "Invoice",
      collectionId: "collection_Clients",
    });
    const trashed = await seedImportedDocument({ title: "Old draft" });
    await db.documents.update(trashed.document.id, { deletedAt: Date.now() });

    const library = await buildLibraryFile();

    expect(library.format).toBe("paperforge-library");
    expect(library.documents.map((entry) => entry.document.id)).toEqual([document.id]);
    expect(library.documents[0].assets[0].data.length).toBeGreaterThan(0);
    expect(library.collections.map((item) => item.name)).toEqual(["Clients"]);
  });

  it("restores documents, assets, and collections under fresh ids", async () => {
    await putCollection(collection("Clients"));
    const { document } = await seedImportedDocument({
      title: "Invoice",
      collectionId: "collection_Clients",
    });
    const library = await buildLibraryFile();
    await clearAllData();

    const result = await importLibraryFile(jsonFile(library));

    expect(result).toEqual({ documents: 1, collections: 1 });
    const restored = await db.documents.toArray();
    expect(restored).toHaveLength(1);
    expect(restored[0].id).not.toBe(document.id);
    expect(restored[0].title).toBe("Invoice");

    const restoredCollection = (await db.collections.toArray())[0];
    expect(restored[0].collectionId).toBe(restoredCollection.id);

    const source = restored[0].pages[0].source;
    const asset = source ? await getPdfAsset(source.assetId) : undefined;
    expect(asset?.documentId).toBe(restored[0].id);
    expect(new Uint8Array(asset!.bytes)[0]).toBe(0x25);
  });

  it("adds a copy instead of overwriting when restored twice", async () => {
    await seedImportedDocument({ title: "Contract" });
    const backup = await buildLibraryFile();
    await clearAllData();

    const first = await importLibraryFile(jsonFile(backup));
    const second = await importLibraryFile(jsonFile(backup));

    expect(first.documents).toBe(1);
    expect(second.documents).toBe(1);
    const stored = await db.documents.toArray();
    expect(stored.map((item) => item.title).sort()).toEqual(["Contract", "Contract (2)"]);
    expect(new Set(stored.map((item) => item.id)).size).toBe(2);
    expect(await listPdfAssets(stored[0].id)).toHaveLength(1);
    expect(await listPdfAssets(stored[1].id)).toHaveLength(1);
  });

  it("rejects a file that is not a library backup", async () => {
    await expect(
      importLibraryFile(jsonFile({ format: "paperforge-project", version: 1 })),
    ).rejects.toBeInstanceOf(ProjectFileError);
  });
});

describe("project import", () => {
  it("imports the same project twice as independent documents", async () => {
    await seedImportedDocument({ title: "Invoice" });
    const library = await buildLibraryFile();
    const project = {
      format: "paperforge-project" as const,
      version: 1 as const,
      exportedAt: Date.now(),
      document: library.documents[0].document,
      assets: library.documents[0].assets,
    };
    await clearAllData();

    const first = await importProjectFile(jsonFile(project, "invoice.json"));
    const second = await importProjectFile(jsonFile(project, "invoice.json"));

    expect(first.id).not.toBe(second.id);
    expect(first.title).toBe("Invoice");
    expect(second.title).toBe("Invoice (2)");
  });
});
