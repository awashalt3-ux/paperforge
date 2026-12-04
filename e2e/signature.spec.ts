import { expect, test } from "@playwright/test";

test.describe("signatures", () => {
  test("draws a signature, inserts it, and offers it again from the saved list", async ({
    page,
  }) => {
    await page.goto("/");
    await page
      .getByRole("complementary")
      .getByRole("button", { name: "New document" })
      .click();
    const createDialog = page.getByRole("dialog");
    await createDialog.getByLabel("Document name").fill("Signature check");
    await createDialog.getByRole("button", { name: /Create document/ }).click();
    await expect(page).toHaveURL(/\/editor\/doc_/);

    await page.getByRole("button", { name: "Draw a signature" }).click();
    const dialog = page.getByRole("dialog", { name: "Draw a signature" });
    await expect(dialog).toBeVisible();

    const canvas = dialog.getByLabel("Signature drawing area");
    const box = await canvas.boundingBox();
    expect(box).toBeTruthy();
    await page.mouse.move(box!.x + 60, box!.y + box!.height / 2);
    await page.mouse.down();
    for (let step = 1; step <= 8; step += 1) {
      await page.mouse.move(
        box!.x + 60 + step * 14,
        box!.y + box!.height / 2 + (step % 2 === 0 ? -18 : 18),
        { steps: 3 },
      );
    }
    await page.mouse.up();

    await dialog.getByRole("button", { name: "Insert signature" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("1 selected")).toBeVisible();

    // The drawn signature is kept on the device and offered for reuse.
    await page.getByRole("button", { name: "Draw a signature" }).click();
    const saved = page.getByLabel("Insert saved signature 1");
    await expect(saved).toBeVisible();
    await saved.click();
    await expect(page.getByRole("dialog", { name: "Draw a signature" })).toBeHidden();
  });
});
