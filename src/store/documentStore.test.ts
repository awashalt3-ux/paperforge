import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { clearAllData, getDocument } from "@/db/database";
import { useDocumentStore } from "@/store/documentStore";
import { usePreferencesStore } from "@/store/preferencesStore";
import { defaultText } from "@/utils/elementDefaults";
import type { TextElement } from "@/types/document";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function startDocument(title = "Store test") {
  const document = await useDocumentStore.getState().createDocument({ title });
  const element: TextElement = defaultText({
    id: "el_test",
    x: 40,
    y: 100,
    width: 300,
    text: "Hello",
  });
  useDocumentStore.getState().addElement(document.pages[0].id, element);
  return { documentId: document.id, pageId: document.pages[0].id, element };
}

function elementX(): number | undefined {
  const active = useDocumentStore.getState().activeDocument;
  const element = active?.pages[0].elements.find((item) => item.id === "el_test");
  return element?.x;
}

beforeEach(async () => {
  await clearAllData();
  usePreferencesStore.setState({ autosave: true });
  useDocumentStore.setState({
    activeDocument: null,
    historyPast: [],
    historyFuture: [],
    documents: [],
    trashedDocuments: [],
    collections: [],
    initialized: false,
    saveStatus: "idle",
    lastSavedAt: null,
    error: null,
  });
});

afterEach(() => {
  usePreferencesStore.setState({ autosave: true });
});

describe("undo history", () => {
  it("coalesces repeated edits of one element into a single undo step", async () => {
    await startDocument();
    const store = useDocumentStore.getState();
    const baseline = store.historyPast.length;
    const initial = elementX();

    store.updateElement("el_test", { x: 60 }, { historyKey: "element-el_test" });
    store.updateElement("el_test", { x: 90 }, { historyKey: "element-el_test" });

    expect(useDocumentStore.getState().historyPast).toHaveLength(baseline + 1);
    expect(elementX()).toBe(90);

    useDocumentStore.getState().undo();
    expect(elementX()).toBe(initial);

    useDocumentStore.getState().redo();
    expect(elementX()).toBe(90);
  });

  it("records separate steps for different edits", async () => {
    await startDocument();
    const store = useDocumentStore.getState();
    const baseline = store.historyPast.length;

    store.updateElement("el_test", { x: 60 }, { historyKey: "move-el_test" });
    store.updateElement("el_test", { width: 260 }, { historyKey: "resize-el_test" });

    expect(useDocumentStore.getState().historyPast).toHaveLength(baseline + 2);
    expect(useDocumentStore.getState().historyFuture).toHaveLength(0);
  });
});

describe("autosave", () => {
  it("writes the document to IndexedDB after the debounce", async () => {
    const { documentId } = await startDocument("Autosave on");
    useDocumentStore
      .getState()
      .updateElement("el_test", { x: 123 }, { historyKey: "element-el_test" });

    expect(useDocumentStore.getState().saveStatus).toBe("unsaved");
    await wait(900);

    const stored = await getDocument(documentId);
    const element = stored?.pages[0].elements.find((item) => item.id === "el_test");
    expect(element?.x).toBe(123);
    expect(useDocumentStore.getState().saveStatus).toBe("saved");
  });

  it("keeps edits in memory until saveNow when autosave is off", async () => {
    usePreferencesStore.setState({ autosave: false });
    const { documentId } = await startDocument("Autosave off");
    useDocumentStore
      .getState()
      .updateElement("el_test", { x: 77 }, { historyKey: "element-el_test" });

    await wait(900);
    expect(elementX()).toBe(77);
    expect(useDocumentStore.getState().saveStatus).toBe("unsaved");
    const stored = await getDocument(documentId);
    const element = stored?.pages[0].elements.find((item) => item.id === "el_test");
    expect(element?.x).not.toBe(77);

    await useDocumentStore.getState().saveNow();

    const saved = await getDocument(documentId);
    const savedElement = saved?.pages[0].elements.find((item) => item.id === "el_test");
    expect(savedElement?.x).toBe(77);
    expect(useDocumentStore.getState().saveStatus).toBe("saved");
  });
});
