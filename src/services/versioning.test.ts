import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { clearAllData, db, getVersion, putDocument } from "@/db/database";
import {
  decodeVersionSnapshot,
  listDocumentVersions,
  recordVersion,
  restoreDocumentVersion,
  VERSION_LIMIT,
} from "@/services/versioning";
import { createBlankDocument } from "@/utils/documentFactory";
import { defaultText } from "@/utils/elementDefaults";
import type { PaperDocument } from "@/types/document";

function documentWithText(title: string, text: string): PaperDocument {
  const document = createBlankDocument({ title });
  document.pages[0].elements = [
    defaultText({ id: "el_body", x: 40, y: 40, width: 300, text }),
  ];
  return document;
}

beforeEach(async () => {
  await clearAllData();
});

describe("version snapshots", () => {
  it("stores snapshots compressed and restores the full document", async () => {
    const document = documentWithText("Invoice", "Repeated line item. ".repeat(40));
    await putDocument(document);

    const version = await recordVersion(document, "manual", "Checkpoint");
    const stored = await getVersion(version.id);

    expect(stored?.payload).toBeTruthy();
    expect(stored?.snapshot).toBeUndefined();
    const gzipMagic = atob(stored!.payload!).slice(0, 2);
    expect(gzipMagic.charCodeAt(0)).toBe(0x1f);
    expect(gzipMagic.charCodeAt(1)).toBe(0x8b);
    expect(stored?.sizeBytes).toBeLessThan(JSON.stringify(document).length);

    const decoded = await decodeVersionSnapshot(stored!);
    const element = decoded.pages[0].elements[0] as { type?: string; text?: string };
    expect(element.type).toBe("text");
    expect(element.text).toBe("Repeated line item. ".repeat(40));
  });

  it("restores a compressed snapshot into the document table", async () => {
    const document = documentWithText("Contract", "Original body");
    await putDocument(document);
    const version = await recordVersion(document, "manual");

    const edited = documentWithText("Contract", "Edited body");
    edited.id = document.id;
    await putDocument(edited);

    const restored = await restoreDocumentVersion(version.id);
    expect(restored?.id).toBe(document.id);
    const restoredElement = restored?.pages[0].elements[0] as { text?: string };
    expect(restoredElement.text).toBe("Original body");

    const current = await db.documents.get(document.id);
    const currentElement = current?.pages[0].elements[0] as { text?: string };
    expect(currentElement.text).toBe("Original body");
  });

  it("keeps only the newest versions", async () => {
    const document = documentWithText("Long history", "body");
    await putDocument(document);
    for (let index = 0; index < VERSION_LIMIT + 3; index += 1) {
      await recordVersion(document, "autosave");
    }
    expect(await listDocumentVersions(document.id)).toHaveLength(VERSION_LIMIT);
  });

  it("can still read a legacy uncompressed snapshot", async () => {
    const document = documentWithText("Legacy", "old snapshot");
    const legacy = {
      id: "version_legacy",
      documentId: document.id,
      createdAt: Date.now(),
      reason: "manual" as const,
      pageCount: 1,
      snapshot: document,
    };
    await db.documentVersions.put(legacy);
    const decoded = await decodeVersionSnapshot(legacy);
    expect(decoded.title).toBe("Legacy");
  });
});
