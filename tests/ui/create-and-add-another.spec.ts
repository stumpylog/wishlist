import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { ListsPage } from "../pageObjects/lists.page";
import { randomString } from "../util";

// 1x1 transparent GIF
const image = {
    name: "first-item.gif",
    mimeType: "image/gif",
    buffer: Buffer.from("R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==", "base64")
};

const openCreateItem = async (page: Page) => {
    const listsPage = new ListsPage(page);
    await listsPage.goto();
    const list = await listsPage.getListAt(0);
    const listPage = await list.click();
    const createItemPage = await listPage.createItem();
    await createItemPage.at();
    return createItemPage;
};

test("nothing from the previous item is left in the form", async ({ page }) => {
    const createItemPage = await openCreateItem(page);
    const form = await createItemPage.getForm();
    await form.fillName(randomString());
    await form.fillPrice(12.5);
    await form.checkNoLimit();
    await form.checkMostWanted();
    await form.fillNote("A note");
    await page.locator('input[type="file"]').setInputFiles(image);
    await expect(page.getByText(image.name)).toBeVisible();

    await createItemPage.createAndStay();
    await expect(page.getByText("Item created")).toBeVisible();

    await expect(page.getByLabel("Item Name")).toHaveValue("");
    await expect(page.locator("#formatted-price")).toHaveValue("");
    await expect(page.locator('input[name="price"]')).toHaveValue("");
    await expect(page.getByLabel("No limit")).not.toBeChecked();
    await expect(page.getByLabel("Quantity")).toBeEnabled();
    await expect(page.getByLabel("Quantity")).toHaveValue("1");
    await expect(page.getByLabel("Most wanted")).not.toBeChecked();
    await expect(page.getByLabel("Notes")).toHaveValue("");
    await expect(page.getByText("No file selected")).toBeVisible();
});

test("the next item's URL is fetched", async ({ page }) => {
    const createItemPage = await openCreateItem(page);
    const form = await createItemPage.getForm();
    await form.fillViaUrl("https://example.com/first");
    await createItemPage.createAndStay();
    await expect(page.getByText("Item created")).toBeVisible();

    await expect(page.getByLabel("Item URL")).toHaveValue("");
    // fillViaUrl waits for the "gathering product data" overlay
    await form.fillViaUrl("https://example.com/second");
});

test("the chosen currency is kept for the next item", async ({ page }) => {
    const createItemPage = await openCreateItem(page);
    const form = await createItemPage.getForm();
    await form.fillName(randomString());
    await page.getByTestId("currency-input").fill("EUR");
    await page.getByRole("option", { name: "EUR" }).click();
    await form.fillPrice(5);

    await createItemPage.createAndStay();
    await expect(page.getByText("Item created")).toBeVisible();

    await expect(page.getByLabel("Item Name")).toHaveValue("");
    await form.assertCurrency("EUR");
});

test("a shared link is not filled in again for the next item", async ({ page }) => {
    await openCreateItem(page);
    await page.goto(`${new URL(page.url()).pathname}?productUrl=${encodeURIComponent("https://example.com/shared")}`);
    await expect(page.getByLabel("Item URL")).toHaveValue("https://example.com/shared");
    await expect(page.getByText("Hang tight, gathering product data")).not.toBeVisible({ timeout: 10000 });
    await page.getByLabel("Item Name").fill(randomString());

    await page.getByRole("button", { name: "Create and add another" }).click();
    await expect(page.getByText("Item created")).toBeVisible();

    await expect(page.getByLabel("Item URL")).toHaveValue("");
});
