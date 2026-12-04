import { expect, test } from "@playwright/test";

test.describe("library backup", () => {
  test("exports the whole library and restores it after the workspace is cleared", async ({
    page,
  }) => {
    await page.goto("/");
    await page
      .getByRole("complementary")
      .getByRole("button", { name: "New document" })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Document name").fill("Client retainer");
    await dialog.getByRole("button", { name: /Create document/ }).click();
    await expect(page).toHaveURL(/\/editor\/doc_/);

    await page.goto("/settings");
    const backup = page.locator("#backup");
    await expect(backup.getByRole("heading", { name: "Backup & restore" })).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await backup.getByRole("button", { name: "Export library" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/paperforge-library\.json$/);
    const backupPath = await download.path();
    expect(backupPath).toBeTruthy();
    await expect(page.getByText("Library backup saved")).toBeVisible();

    // Clear the workspace, then restore the backup file.
    await page.getByRole("button", { name: "Clear library" }).click();
    const confirm = page.getByRole("dialog");
    await confirm.getByRole("button", { name: "Delete everything" }).click();
    await expect(page.getByText("All local documents were removed")).toBeVisible();

    await page.locator("#backup input[type=file]").setInputFiles(backupPath!);
    await expect(page.getByText(/1 document restored/)).toBeVisible();

    await page.goto("/");
    await expect(page.getByText("Client retainer").first()).toBeVisible();
  });
});
