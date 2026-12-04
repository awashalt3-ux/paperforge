import { expect, test } from "@playwright/test";

test.describe("multi-tab editing", () => {
  test("warns when another tab saved a newer revision and can reload it", async ({ context }) => {
    const first = await context.newPage();
    await first.goto("/");
    await first
      .getByRole("complementary")
      .getByRole("button", { name: "New document" })
      .click();
    const dialog = first.getByRole("dialog");
    await dialog.getByLabel("Document name").fill("Shared draft");
    await dialog.getByRole("button", { name: /Create document/ }).click();
    await expect(first).toHaveURL(/\/editor\/doc_/);

    await first.getByRole("button", { name: "Add heading" }).click();
    // Let the first tab's autosave land before the second tab opens the document.
    await first.waitForTimeout(1000);

    const second = await context.newPage();
    await second.goto(first.url());
    await expect(second.getByRole("button", { name: "Add text", exact: true })).toBeVisible();
    await second.getByRole("button", { name: "Add text", exact: true }).click();
    await second.waitForTimeout(1000);

    await first.getByRole("button", { name: "Add rectangle" }).click();
    await first.keyboard.press("Control+s");

    await expect(first.getByText(/Another tab saved a newer version/)).toBeVisible();
    await first.getByRole("button", { name: "Reload saved version" }).click();
    await expect(first.getByText(/Another tab saved a newer version/)).toHaveCount(0);
    await expect(first.getByText("Saved", { exact: true })).toBeVisible();
  });
});
