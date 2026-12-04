import { expect, test } from "@playwright/test";

// Service workers are only registered for production builds, so this spec runs
// against `npm run preview` (set E2E_MODE=preview after `npm run build`).
test.skip(process.env.E2E_MODE !== "preview", "requires the production build");

test.describe("offline", () => {
  test("installs the service worker and opens the studio without a connection", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Documents", level: 1 })).toBeVisible();

    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      if (!registration.active) throw new Error("service worker is not active");
    });
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

    await context.setOffline(true);
    await page.reload();

    await expect(page.getByRole("heading", { name: "Documents", level: 1 })).toBeVisible();
    await page
      .getByRole("complementary")
      .getByRole("button", { name: "New document" })
      .click();
    await expect(page.getByRole("dialog", { name: "Create a blank PDF" })).toBeVisible();

    await context.setOffline(false);
  });
});
