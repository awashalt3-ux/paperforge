import { expect, test } from "@playwright/test";
import { readDownloadedPdf, writePdfFixture } from "./helpers";

test.describe("PDF tools", () => {
  test("merges two PDFs and downloads the combined document", async ({ page }, testInfo) => {
    const first = await writePdfFixture(testInfo.outputPath("merge-a.pdf"), {
      pageCount: 2,
      text: "Merge A",
    });
    const second = await writePdfFixture(testInfo.outputPath("merge-b.pdf"), {
      pageCount: 3,
      text: "Merge B",
    });

    await page.goto("/tools");
    await expect(page.getByRole("heading", { name: "Eleven precise tools." })).toBeVisible();

    await page.locator('input[type="file"]').setInputFiles([first, second]);
    await expect(page.getByText("merge-a.pdf")).toBeVisible();
    await expect(page.getByText("merge-b.pdf")).toBeVisible();
    await expect(page.getByText("2 files ready", { exact: false })).toBeVisible();

    await page.getByRole("button", { name: "Run merge" }).click();
    await expect(page.getByText("Your PDF is ready")).toBeVisible();
    await expect(page.getByText("5 pages in total")).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download", exact: true }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("merged.pdf");
    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();

    const pdf = await readDownloadedPdf(downloadPath!);
    expect(pdf.getPageCount()).toBe(5);
  });

  test("splits a PDF into single pages", async ({ page }, testInfo) => {
    const source = await writePdfFixture(testInfo.outputPath("split-source.pdf"), {
      pageCount: 4,
      text: "Split source",
    });

    await page.goto("/tools");
    await page.locator("main aside").getByRole("button", { name: /^Split/ }).click();
    await expect(page.getByRole("heading", { name: "Split PDF" })).toBeVisible();

    await page.locator('input[type="file"]').setInputFiles(source);
    await expect(page.getByText("split-source.pdf")).toBeVisible();
    await page.getByRole("button", { name: "Run split" }).click();

    await expect(page.getByText("4 PDFs are ready")).toBeVisible();
    await expect(page.getByText("4 pages in total")).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download", exact: true }).first().click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("split-source-page-1.pdf");
    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();

    const pdf = await readDownloadedPdf(downloadPath!);
    expect(pdf.getPageCount()).toBe(1);
  });

  test("writes PDF metadata and downloads the updated file", async ({ page }, testInfo) => {
    const source = await writePdfFixture(testInfo.outputPath("metadata-source.pdf"), {
      pageCount: 1,
      text: "Metadata source",
    });

    await page.goto("/tools?tool=metadata");
    await expect(page.getByRole("heading", { name: "Edit PDF metadata" })).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles(source);
    await page.getByLabel("Title").fill("Quarterly report");
    await page.getByLabel("Author").fill("Studio");
    await page.getByLabel("Subject").fill("Finance");
    await page.getByLabel("Keywords").fill("finance, q2");
    await page.getByRole("button", { name: "Run metadata" }).click();

    await expect(page.getByText("Your PDF is ready")).toBeVisible();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download", exact: true }).click();
    const download = await downloadPromise;
    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();

    const pdf = await readDownloadedPdf(downloadPath!);
    expect(pdf.getTitle()).toBe("Quarterly report");
    expect(pdf.getAuthor()).toBe("Studio");
    expect(pdf.getSubject()).toBe("Finance");
    expect(pdf.getKeywords()).toContain("finance");
  });

  test("imposes four pages per sheet with N-up", async ({ page }, testInfo) => {
    const source = await writePdfFixture(testInfo.outputPath("nup-source.pdf"), {
      pageCount: 5,
      text: "N-up source",
    });

    await page.goto("/tools?tool=nup");
    await expect(page.getByRole("heading", { name: "N-up imposition" })).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles(source);
    await page.getByRole("button", { name: "4-up" }).click();
    await page.getByRole("button", { name: "Run n-up" }).click();

    await expect(page.getByText("Your PDF is ready")).toBeVisible();
    await expect(page.getByText("2 pages in total")).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download", exact: true }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("nup-source-4up.pdf");
    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();

    const pdf = await readDownloadedPdf(downloadPath!);
    expect(pdf.getPageCount()).toBe(2);
  });

  test("rejects an invalid page range without producing a file", async ({ page }, testInfo) => {
    const source = await writePdfFixture(testInfo.outputPath("range-source.pdf"), {
      pageCount: 3,
      text: "Range source",
    });

    await page.goto("/tools");
    await page.locator("main aside").getByRole("button", { name: /^Extract/ }).click();
    await page.locator('input[type="file"]').setInputFiles(source);
    await expect(page.getByText("range-source.pdf")).toBeVisible();

    await page.getByLabel("Pages to keep").fill("9-12");
    await page.getByRole("button", { name: "Run extract" }).click();

    await expect(page.getByText("Page numbers must be between 1 and 3.")).toBeVisible();
    await expect(page.getByText("Your PDF is ready")).toBeHidden();
  });
});
