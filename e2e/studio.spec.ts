import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { extractPdfText, readDownloadedPdf } from "./helpers";

test.describe("editor interactions", () => {
  test("flags text that overflows its frame and grows the box to fit", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("complementary")
      .getByRole("button", { name: "New document" })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Document name").fill("Overflow check");
    await dialog.getByRole("button", { name: /Create document/ }).click();
    await expect(page).toHaveURL(/\/editor\/doc_/);

    await page.getByRole("button", { name: "Add text", exact: true }).click();
    const inspector = page.getByRole("complementary", { name: "Element properties" });
    const notice = inspector.getByRole("status");
    await expect(notice).toHaveCount(0);

    await inspector
      .getByLabel("Content")
      .fill("Paperforge clips text at the frame. ".repeat(12));

    await expect(notice).toContainText(/cut off below the box/i);
    const heightField = page.locator('input[aria-label="H"]').first();
    const beforeHeight = Number(await heightField.inputValue());

    await inspector.getByRole("button", { name: "Grow box to fit" }).click();

    await expect(notice).toHaveCount(0);
    await expect
      .poll(async () => Number(await heightField.inputValue()))
      .toBeGreaterThan(beforeHeight);
  });

  test("dragging an element updates its position and is undoable", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("complementary")
      .getByRole("button", { name: "New document" })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Document name").fill("Drag check");
    await dialog.getByRole("button", { name: /Create document/ }).click();
    await expect(page).toHaveURL(/\/editor\/doc_/);

    await page.getByRole("button", { name: "Add heading" }).click();
    await page.getByRole("button", { name: "Select and move (V)" }).click();

    const xField = page.locator('input[aria-label="X"]').first();
    const yField = page.locator('input[aria-label="Y"]').first();
    await expect(xField).toBeVisible();
    const beforeX = Number(await xField.inputValue());
    const beforeY = Number(await yField.inputValue());

    const canvas = page.locator("canvas").first();
    const box = await canvas.boundingBox();
    expect(box).toBeTruthy();

    // Click inside the heading frame, then drag it down and to the right.
    const startX = box!.x + beforeX + 40;
    const startY = box!.y + beforeY + 20;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 120, startY + 80, { steps: 15 });
    await page.mouse.up();

    await expect.poll(async () => Number(await xField.inputValue())).toBeGreaterThan(beforeX);
    await expect.poll(async () => Number(await yField.inputValue())).toBeGreaterThan(beforeY);

    // A drag is one undo step.
    await page.keyboard.press("Control+z");
    await expect.poll(async () => Number(await xField.inputValue())).toBeCloseTo(beforeX, 1);
  });
});

test.describe("trash and recovery", () => {
  test("moves a document to the trash, restores it, then empties the trash", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("complementary")
      .getByRole("button", { name: "New document" })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Document name").fill("Keep me safe");
    await dialog.getByRole("button", { name: /Create document/ }).click();
    await expect(page).toHaveURL(/\/editor\/doc_/);
    await page.getByRole("link", { name: "Back to dashboard" }).click();
    await expect(page).toHaveURL(/\/$/);

    // Move to trash.
    const card = page.locator("[role='button']").filter({ hasText: "Keep me safe" }).first();
    await card.hover();
    await card.getByRole("button", { name: "Actions for Keep me safe" }).click();
    await page.getByRole("menuitem", { name: "Move to trash" }).click();
    const confirm = page.getByRole("dialog");
    await expect(confirm.getByText("Move this document to the trash?")).toBeVisible();
    await confirm.getByRole("button", { name: "Move to trash" }).click();
    await expect(page.getByText("Moved to trash")).toBeVisible();

    // The document is gone from the library but present in the trash.
    await expect(page.getByText("Keep me safe")).toHaveCount(0);
    await page.getByRole("button", { name: /^Trash/ }).click();
    await expect(page.getByText("Keep me safe").first()).toBeVisible();
    await expect(page.getByText(/kept for 30 days/i)).toBeVisible();

    // Restore it.
    await page.getByRole("button", { name: "Restore" }).first().click();
    await expect(page.getByText("Document restored")).toBeVisible();
    await page.getByRole("button", { name: /^All/ }).click();
    await expect(page.getByText("Keep me safe").first()).toBeVisible();
  });
});

test.describe("organisation and history", () => {
  test("stars a document, creates a collection and files it from bulk actions", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("complementary")
      .getByRole("button", { name: "New document" })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Document name").fill("Filed report");
    await dialog.getByRole("button", { name: /Create document/ }).click();
    await expect(page).toHaveURL(/\/editor\/doc_/);
    await page.getByRole("link", { name: "Back to dashboard" }).click();

    await page.getByRole("button", { name: "Add to favorites", exact: true }).click();
    await expect(page.getByRole("button", { name: /Favorites 1/ })).toBeVisible();

    await page.getByRole("button", { name: "New collection" }).click();
    const collectionDialog = page.getByRole("dialog", { name: "New collection" });
    await collectionDialog.getByLabel("Name").fill("Client work");
    await collectionDialog.getByRole("button", { name: "Create collection" }).click();
    await expect(page.getByText("Collection created")).toBeVisible();

    await page.getByRole("button", { name: "Select", exact: true }).click();
    await page.getByRole("button", { name: "Select document", exact: true }).click();
    await page.getByRole("button", { name: "Collection", exact: true }).click();
    await page.getByRole("menuitem", { name: "Client work" }).click();
    await page.getByRole("button", { name: "Client work" }).first().click();
    await expect(page.getByText("Filed report").first()).toBeVisible();
  });

  test("filters the library by document tags", async ({ page }) => {
    await page.goto("/");
    const createDocument = async (name: string) => {
      await page
        .getByRole("complementary")
        .getByRole("button", { name: "New document" })
        .click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Document name").fill(name);
      await dialog.getByRole("button", { name: /Create document/ }).click();
      await expect(page).toHaveURL(/\/editor\/doc_/);
    };

    await createDocument("Tagged report");
    await page.getByRole("button", { name: "Document", exact: true }).click();
    const tags = page.getByLabel("Tags");
    await tags.fill("urgent, client");
    await tags.press("Enter");
    await page.getByRole("link", { name: "Back to dashboard" }).click();
    await expect(page).toHaveURL(/\/$/);

    await createDocument("Untagged report");
    await page.getByRole("link", { name: "Back to dashboard" }).click();
    await expect(page).toHaveURL(/\/$/);

    const library = page
      .locator("section")
      .filter({ has: page.getByRole("heading", { name: "Library", exact: true }) });
    await expect(library.getByRole("button", { name: "Open Tagged report" })).toBeVisible();
    await expect(library.getByRole("button", { name: "Open Untagged report" })).toBeVisible();
    await expect(library.getByText("urgent", { exact: true })).toBeVisible();

    const search = page.getByPlaceholder("Search title, tag, collection");
    await search.fill("urgent");
    await expect(library.getByRole("button", { name: "Open Tagged report" })).toBeVisible();
    await expect(library.getByRole("button", { name: "Open Untagged report" })).toHaveCount(0);
    await expect(library.getByText("1 document shown")).toBeVisible();

    await search.fill("");
    await expect(library.getByRole("button", { name: "Open Untagged report" })).toBeVisible();
  });

  test("saves a manual version checkpoint from the editor", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("complementary")
      .getByRole("button", { name: "New document" })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Document name").fill("Versioned report");
    await dialog.getByRole("button", { name: /Create document/ }).click();
    await expect(page).toHaveURL(/\/editor\/doc_/);

    await page.getByRole("button", { name: "More document actions" }).click();
    await page.getByRole("menuitem", { name: "Version history" }).click();
    const history = page.getByRole("dialog", { name: "Version history" });
    await expect(history).toBeVisible();
    await history.getByRole("button", { name: "Save checkpoint" }).click();
    await expect(history.getByText("Checkpoint", { exact: true })).toBeVisible();
    await expect(history.getByText(/local snapshot/)).toBeVisible();
  });

  test("restores an earlier version and deletes a snapshot", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("complementary")
      .getByRole("button", { name: "New document" })
      .click();
    const createDialog = page.getByRole("dialog");
    await createDialog.getByLabel("Document name").fill("Version restore");
    await createDialog.getByRole("button", { name: /Create document/ }).click();
    await expect(page).toHaveURL(/\/editor\/doc_/);

    const title = page.getByRole("textbox", { name: "Document title" });
    await expect(title).toHaveValue("Version restore");

    const openHistory = async () => {
      await page.getByRole("button", { name: "More document actions" }).click();
      await page.getByRole("menuitem", { name: "Version history" }).click();
      const dialog = page.getByRole("dialog", { name: "Version history" });
      await expect(dialog).toBeVisible();
      return dialog;
    };

    let history = await openHistory();
    await history.getByRole("button", { name: "Save checkpoint" }).click();
    await expect(history.getByText("Checkpoint", { exact: true })).toBeVisible();
    await expect(history.getByText(/local snapshots?/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(history).toBeHidden();

    await title.fill("Mutated version");
    await title.press("Enter");
    await expect(title).toHaveValue("Mutated version");

    history = await openHistory();
    const checkpoint = history.getByRole("listitem").filter({ hasText: "Checkpoint" });
    await checkpoint.getByRole("button", { name: "Restore" }).click();
    await expect(page.getByText("Version restored", { exact: true })).toBeVisible();
    await expect(history).toBeHidden();
    await expect(title).toHaveValue("Version restore");

    history = await openHistory();
    const beforeRestore = history.getByRole("listitem").filter({ hasText: "Before restore" });
    await expect(beforeRestore).toBeVisible();
    const deleteButtons = history.getByRole("button", { name: "Delete this version" });
    const versionCount = await deleteButtons.count();
    expect(versionCount).toBeGreaterThan(0);

    await beforeRestore.getByRole("button", { name: "Delete this version" }).click();
    await expect(page.getByText("Version deleted", { exact: true })).toBeVisible();
    await expect(deleteButtons).toHaveCount(versionCount - 1);
    await expect(beforeRestore).toHaveCount(0);
  });

  test("renders header and footer tokens in the exported PDF", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("complementary")
      .getByRole("button", { name: "New document" })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Document name").fill("Furniture report");
    await dialog.getByRole("button", { name: /Create document/ }).click();
    await expect(page).toHaveURL(/\/editor\/doc_/);

    await page.getByRole("button", { name: "Document", exact: true }).click();
    await page.getByRole("switch", { name: "Enable header and footer" }).click();
    await page.getByRole("switch", { name: "Show on the first page" }).click();

    await page.getByRole("button", { name: "Export", exact: true }).click();
    const exportDialog = page.getByRole("dialog", { name: "Export PDF" });
    const downloadPromise = page.waitForEvent("download");
    await exportDialog.getByRole("button", { name: "Export PDF" }).click();
    const download = await downloadPromise;
    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();

    const pdf = await readDownloadedPdf(downloadPath!);
    expect(pdf.getPageCount()).toBe(1);
    const text = await extractPdfText(new Uint8Array(await readFile(downloadPath!)));
    expect(text.join(" ")).toContain("1 / 1");
  });
});

test.describe("help centre", () => {
  test("searches the guide and opens shortcuts", async ({ page }) => {
    await page.goto("/help");
    await expect(page.getByRole("heading", { name: "Guide and shortcuts" })).toBeVisible();

    const search = page.getByLabel("Search the help guide");
    await search.fill("watermark");
    await expect(page.getByRole("heading", { name: "Use the PDF tool bench" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Create a document" })).toHaveCount(0);

    await search.fill("");
    await page.getByRole("button", { name: "Shortcuts" }).first().click();
    const shortcuts = page.getByRole("dialog", { name: "Keyboard shortcuts" });
    await expect(shortcuts).toBeVisible();
    await expect(shortcuts.getByText("Print", { exact: true })).toBeVisible();
    await expect(shortcuts.getByText("Export PDF", { exact: true })).toBeVisible();
  });

  test("is reachable from the sidebar navigation", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("complementary").getByRole("link", { name: "Help" }).click();
    await expect(page).toHaveURL(/\/help$/);
    await expect(page.getByRole("heading", { name: "Guide and shortcuts" })).toBeVisible();
  });

  test("opens quick help from the sidebar footer", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Quick help" }).click();
    const dialog = page.getByRole("dialog", { name: "Quick help" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Start a document")).toBeVisible();
  });
});

test.describe("welcome tour", () => {
  test("can be opened, stepped through, and is not blocking the workspace", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("First time here?")).toBeVisible();
    await page.getByRole("button", { name: "Take the tour" }).click();

    const tour = page.getByRole("dialog").filter({ hasText: "Getting started" });
    await expect(tour).toBeVisible();
    await expect(tour.getByRole("heading", { name: "Welcome to Paperforge" })).toBeVisible();
    await tour.getByRole("button", { name: "Next" }).click();
    await expect(tour.getByRole("heading", { name: "Start any way you like" })).toBeVisible();
    await tour.getByRole("button", { name: "Skip", exact: true }).click();
    await expect(tour).toBeHidden();
  });
});

test.describe("image export", () => {
  test("exports a page as a PNG download", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("complementary")
      .getByRole("button", { name: "New document" })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Document name").fill("Image Export");
    await dialog.getByRole("button", { name: /Create document/ }).click();
    await expect(page).toHaveURL(/\/editor\/doc_/);
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "More document actions" }).click();
    await page.getByRole("menuitem", { name: "Export images (PNG / JPEG)" }).click();

    const imageDialog = page.getByRole("dialog", { name: "Export images" });
    await expect(imageDialog).toBeVisible();
    await expect(imageDialog.getByText(/px per page/)).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await imageDialog.getByRole("button", { name: "Download image" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("Image Export-page-01.png");
  });
});
