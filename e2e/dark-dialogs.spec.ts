import { expect, test, type Locator, type Page } from "@playwright/test";

function channelSum(color: string) {
  return (color.match(/\d+/g) ?? [])
    .slice(0, 3)
    .reduce((total, channel) => total + Number(channel), 0);
}

async function expectDarkDialog(dialog: Locator) {
  await expect(dialog).toBeVisible();
  const colors = await dialog.evaluate((element) => {
    const style = getComputedStyle(element);
    return { background: style.backgroundColor, foreground: style.color };
  });

  expect(colors.background).toMatch(/^rgb/);
  expect(colors.foreground).toMatch(/^rgb/);
  expect(channelSum(colors.background)).toBeLessThan(180);
  expect(channelSum(colors.foreground)).toBeGreaterThan(500);
}

async function closeDialog(page: Page, dialog: Locator) {
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
}

test.describe("dark mode dialogs", () => {
  test("renders the main dialogs with dark surfaces", async ({ page }) => {
    await page.goto("/settings");
    await page.getByRole("button", { name: /Dark.*Neutral graphite/ }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);

    await page.goto("/");
    await expect(page.locator("html")).toHaveClass(/dark/);

    const sidebar = page.getByRole("complementary");
    const newDocument = sidebar.getByRole("button", { name: "New document" });

    await newDocument.click();
    let dialog = page.getByRole("dialog", { name: "Create a blank PDF" });
    await expectDarkDialog(dialog);
    await closeDialog(page, dialog);

    await sidebar.getByRole("button", { name: "Import PDF" }).click();
    dialog = page.getByRole("dialog", { name: "Import an existing PDF" });
    await expectDarkDialog(dialog);
    await closeDialog(page, dialog);

    await page.getByRole("button", { name: "Quick help" }).click();
    dialog = page.getByRole("dialog", { name: "Quick help" });
    await expectDarkDialog(dialog);
    await closeDialog(page, dialog);

    await page.getByRole("button", { name: "Keyboard shortcuts" }).click();
    dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
    await expectDarkDialog(dialog);
    await closeDialog(page, dialog);

    await page.keyboard.press("Control+k");
    dialog = page.getByRole("dialog", { name: "Search Paperforge" });
    await expectDarkDialog(dialog);
    await closeDialog(page, dialog);

    await newDocument.click();
    dialog = page.getByRole("dialog", { name: "Create a blank PDF" });
    await dialog.getByLabel("Document name").fill("Dark dialog report");
    await dialog.getByRole("button", { name: /Create document/ }).click();
    await expect(page).toHaveURL(/\/editor\/doc_/);

    await page.getByRole("button", { name: "More document actions" }).click();
    await page.getByRole("menuitem", { name: "Version history" }).click();
    dialog = page.getByRole("dialog", { name: "Version history" });
    await expectDarkDialog(dialog);
    await closeDialog(page, dialog);

    await page.getByRole("button", { name: "Export", exact: true }).click();
    dialog = page.getByRole("dialog", { name: "Export PDF" });
    await expectDarkDialog(dialog);
  });
});
