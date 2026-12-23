import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { ListsPage } from "../pageObjects/lists.page";
import { randomString } from "../util";

test.use({ permissions: ["clipboard-read", "clipboard-write"] });

/**
 * Puts a PNG of random noise on the clipboard, along with the HTML a browser adds for "Copy image".
 * Noise does not compress, so the size in bytes is roughly 4 * side * side.
 */
const copyImage = (page: Page, side: number) =>
    page.evaluate(async (side) => {
        const canvas = new OffscreenCanvas(side, side);
        const context = canvas.getContext("2d")!;
        const pixels = context.createImageData(side, side);
        for (let i = 0; i < pixels.data.length; i += 65536) {
            crypto.getRandomValues(pixels.data.subarray(i, i + 65536));
        }
        context.putImageData(pixels, 0, 0);
        const png = await canvas.convertToBlob({ type: "image/png" });
        const html = new Blob(['<img src="https://example.com/product.png">'], { type: "text/html" });
        await navigator.clipboard.write([new ClipboardItem({ "image/png": png, "text/html": html })]);
    }, side);

const openCreateItem = async (page: Page) => {
    const listsPage = new ListsPage(page);
    await listsPage.goto();
    const list = await listsPage.getListAt(0);
    const listPage = await list.click();
    const createItemPage = await listPage.createItem();
    await createItemPage.at();
    return { listPage, createItemPage };
};

test("a pasted image is saved with the item", async ({ page }) => {
    const { listPage, createItemPage } = await openCreateItem(page);
    const name = randomString();
    await createItemPage.getForm().then((f) => f.fillName(name));

    await copyImage(page, 50);
    await page.keyboard.press("ControlOrMeta+V");

    await expect(page.getByText("image.png")).toBeVisible();
    await createItemPage.create();
    await listPage.at();
    await expect(page.getByRole("img", { name })).toHaveAttribute("src", /\/api\/assets\/.+\.webp$/);
});

test("pasting text into a field still works", async ({ page }) => {
    await openCreateItem(page);

    await page.evaluate(() => navigator.clipboard.writeText("Copied name"));
    await page.getByLabel("Item Name").focus();
    await page.keyboard.press("ControlOrMeta+V");

    await expect(page.getByLabel("Item Name")).toHaveValue("Copied name");
    await expect(page.getByText("No file selected")).toBeVisible();
});

test("a pasted image over the size limit is rejected with a message", async ({ page }) => {
    await openCreateItem(page);

    await copyImage(page, 1500);
    await page.keyboard.press("ControlOrMeta+V");

    await expect(page.getByText("The pasted image is too large. The maximum size is 5 MB.")).toBeVisible();
    await expect(page.getByText("No file selected")).toBeVisible();
});

// The clipboard API can only write PNG, but pasting a copied file delivers its original format
for (const type of ["image/jpeg", "image/webp", "image/gif"]) {
    test(`a pasted ${type} file is saved with the item`, async ({ page }) => {
        const { listPage, createItemPage } = await openCreateItem(page);
        const name = randomString();
        await createItemPage.getForm().then((f) => f.fillName(name));

        await page.evaluate(async (type) => {
            // Chromium cannot encode GIF, so that one is a fixed 1x1 image
            const gif = "data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==";
            const canvas = new OffscreenCanvas(50, 50);
            // A canvas needs a context before it can be encoded
            canvas.getContext("2d")!.fillRect(0, 0, 50, 50);
            const blob = type === "image/gif" ? await (await fetch(gif)).blob() : await canvas.convertToBlob({ type });
            const clipboardData = new DataTransfer();
            clipboardData.items.add(new File([blob], `copied.${type.split("/")[1]}`, { type }));
            window.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
        }, type);

        await expect(page.getByText(`copied.${type.split("/")[1]}`)).toBeVisible();
        await createItemPage.create();
        await listPage.at();
        await expect(page.getByRole("img", { name })).toHaveAttribute("src", /\/api\/assets\/.+\.webp$/);
    });
}
