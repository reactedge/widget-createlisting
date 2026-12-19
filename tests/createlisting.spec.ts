import {expect, test, type Locator, type Page, type Route} from "@playwright/test";

const sellerId = "seller-123";
const gallery = {id: "11111111-1111-4111-8111-111111111111", name: "Gallery", status: "active", sellerId};
const empty = {id: "22222222-2222-4222-8222-222222222222", name: "Prints", status: "disable", sellerId};
const statuses = {disable: "Disabled", inreview: "In review", active: "Active"};
const contract = {data: {title: "Manage your collections"}, settings: {colour: "#285078"}};
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");

function image(index: number) {
    return {url: "https://images.example.test/" + index + ".png", publicId: "art/" + index};
}

const product = {
    id: "33333333-3333-4333-8333-333333333333", listingId: gallery.id, sku: "ART-01",
    title: "Blue study", description: "Oil on canvas", price: 450, status: "active", images: [image(1), image(2)],
};
const details = {sku: "ART-02", title: "Sunrise", description: "Watercolour on paper", price: 75.25};

class ListingService {
    writes: {method: string; path: string; body: unknown}[] = [];
    failNext = false;
    uploads = 0;
    authenticated = true;

    async records(route: Route) {
        const request = route.request();
        const path = new URL(request.url()).pathname.split("/listingrecord/")[1]!;
        const method = request.method();
        if (method === "GET") {
            return route.fulfill({json: path === "listings" ? [gallery, empty] : [product]});
        }
        const body = request.postDataJSON();
        this.writes.push({method, path, body});
        if (this.failNext) {
            this.failNext = false;
            return route.fulfill({status: 503, json: {error: "Offline"}});
        }
        if (method === "DELETE") return route.fulfill({status: 204});
        const id = path.split("/")[1] ?? "44444444-4444-4444-8444-444444444444";
        await route.fulfill({json: {...body, id}});
    }

    async install(page: Page) {
        await page.route("**/default.json", route => route.fulfill({json: contract}));
        await page.route("**/reactedge-runtime.json", route => route.fulfill({
            json: {integrations: {}, context: this.authenticated ? {sellerId} : {}},
        }));
        await page.route("**/listingrecord/**", route => this.records(route));
        await page.route("**/listingrecord/product-images/signature", route => route.fulfill({
            json: {cloudName: "demo", apiKey: "test", timestamp: 1700000000, folder: "art", signature: "test"},
        }));
        await page.route("https://api.cloudinary.com/**", route => {
            const file = image(2 + ++this.uploads);
            return route.fulfill({json: {secure_url: file.url, public_id: file.publicId}});
        });
        await page.route("https://images.example.test/**", route => route.fulfill({contentType: "image/png", body: png}));
    }
}

let service: ListingService;
let widget: Locator;
let rows: Locator;
let feedback: Locator;

function button(name: string) {
    return widget.getByRole("button", {name, exact: true});
}

function field(name: string) {
    return widget.getByLabel(name, {exact: true});
}

function row(name: string) {
    return rows.filter({hasText: name});
}

test.beforeEach(async ({page}) => {
    service = new ListingService();
    await service.install(page);
    await page.goto("/?reactedge_debug=eager");
    widget = page.locator("createlisting-widget");
    rows = widget.getByRole("region", {name: "Saved listings"}).getByRole("listitem");
    feedback = widget.getByRole("status");
    await expect(widget).toBeVisible();
    await expect(button("Add product")).toBeEnabled();
});

async function selectListing(action: "Edit" | "Delete", id = gallery.id) {
    await button(action + " listing").click();
    await field("Select listing to " + action.toLowerCase()).selectOption(id);
}

async function selectProduct(action: "Add" | "Edit" | "Delete") {
    await button(action + " product").click();
    await field("Listing").selectOption(gallery.id);
    if (action !== "Add") await field("Product").selectOption(product.id);
}

async function fillProduct() {
    await field("SKU").fill(details.sku);
    await field("Title").fill(details.title);
    await field("Description").fill(details.description);
    await field("Price").fill(String(details.price));
}

async function upload(count: number) {
    await field("Images").setInputFiles(Array.from({length: count}, (_, i) => ({
        name: "photo-" + i + ".png", mimeType: "image/png", buffer: png,
    })));
}

async function createListing() {
    await button("Create listing").click();
    await expect(field("Status")).toHaveValue("active");
    await field("Listing name").fill("Sculptures");
    await field("Status").selectOption("inreview");
    await button("Save listing").click();
}

test("Display the listing management title using the title and colour defined in the contract.", async () => {
    const title = widget.getByRole("heading", {name: contract.data.title});
    await expect(title).toBeVisible();
    await expect(title).toHaveCSS("color", "rgb(40, 80, 120)");
});

test("Display existing listings returned by the listing service.", async () => {
    await expect(rows).toHaveCount(2);
    for (const listing of [gallery, empty]) {
        await expect(rows.getByText(listing.name, {exact: true})).toBeVisible();
    }
});

test("Display each listing's name, status and number of associated products.", async () => {
    await expect(row(gallery.name)).toContainText("Active");
    await expect(row(gallery.name)).toContainText("1 product");
    await expect(row(empty.name)).toContainText("Disabled");
    await expect(row(empty.name)).toContainText("0 products");
});

test("Allow authenticated sellers to create a listing by providing a name and selecting a status.", async ({page}) => {
    await createListing();
    await expect(row("Sculptures")).toContainText("In review");
    expect(service.writes).toEqual([{method: "POST", path: "listings", body: {name: "Sculptures", status: "inreview", sellerId}}]);

    service.authenticated = false;
    await page.reload();
    await createListing();
    await expect(widget.getByRole("alert")).toContainText("No authenticated seller");
    expect(service.writes).toHaveLength(1);
});

test("Allow sellers to edit the name and status of an existing listing.", async () => {
    await selectListing("Edit");
    await expect(field("Listing name")).toHaveValue(gallery.name);
    await field("Listing name").fill("Winter show");
    await field("Status").selectOption("disable");
    await button("Save listing").click();
    await expect(row("Winter show")).toContainText("Disabled");
    await expect(row(gallery.name)).toHaveCount(0);
    expect(service.writes).toEqual([{method: "PUT", path: "listings/" + gallery.id,
        body: {name: "Winter show", status: "disable", sellerId}}]);
});

test("Allow sellers to set a listing as active, disabled or in review.", async () => {
    for (const [status, label] of Object.entries(statuses)) {
        await selectListing("Edit");
        await field("Status").selectOption(status);
        await button("Save listing").click();
        await expect(row(gallery.name)).toContainText(label);
        expect(service.writes.at(-1)?.body).toMatchObject({status});
    }
});

test("Allow sellers to request deletion of an empty listing after confirmation.", async () => {
    await selectListing("Delete", empty.id);
    await expect(widget.getByRole("region", {name: "Confirm deletion"})).toContainText(empty.name);
    expect(service.writes).toHaveLength(0);
    await button("Confirm delete").click();
    await expect(row(empty.name)).toHaveCount(0);
    await expect(row(gallery.name)).toBeVisible();
    expect(service.writes).toMatchObject([{method: "DELETE", path: "listings/" + empty.id}]);
});

test("Prevent sellers from requesting deletion of a listing that contains products.", async () => {
    await selectListing("Delete");
    await expect(widget.getByText(/contains 1 product/)).toBeVisible();
    await expect(button("Confirm delete")).toBeDisabled();
    expect(service.writes).toHaveLength(0);
});

test("Allow sellers to select an existing listing to manage its products.", async () => {
    await button("Edit product").click();
    await field("Listing").selectOption(empty.id);
    await expect(field("Product")).toBeDisabled();
    await expect(field("Product").locator("option")).toHaveCount(1);
    await field("Listing").selectOption(gallery.id);
    await expect(field("Product")).toContainText("Blue study (ART-01)");
    await field("Product").selectOption(product.id);
    await expect(field("Title")).toHaveValue(product.title);
});

test("Allow sellers to add a product to a listing by providing its SKU, title, description, price, status and images.", async () => {
    await selectProduct("Add");
    await fillProduct();
    await expect(field("Status")).toHaveValue("active");
    await field("Status").selectOption("inreview");
    await upload(2);
    await expect(widget.getByRole("img", {name: /Product preview/})).toHaveCount(2);
    await button("Save product").click();
    await expect(row(gallery.name)).toContainText("2 products");
    expect(service.writes).toEqual([{method: "POST", path: "products", body: {
        ...details, listingId: gallery.id, status: "inreview", images: expect.arrayContaining([image(3), image(4)]),
    }}]);
});

test("Allow sellers to upload and preview up to ten images per product.", async () => {
    await selectProduct("Add");
    await upload(11);
    await expect(widget.getByRole("alert")).toContainText("no more than 10");
    expect(service.uploads).toBe(0);
    await upload(10);
    const previews = widget.getByRole("img", {name: /Product preview/});
    await expect(previews).toHaveCount(10);
    await expect.poll(() => previews.evaluateAll(images =>
        images.filter(img => (img as HTMLImageElement).naturalWidth > 0).length)).toBe(10);
    const urls = await previews.evaluateAll(images => images.map(img => img.getAttribute("src")));
    expect(new Set(urls).size).toBe(10);
    expect(service.uploads).toBe(10);
    await expect(field("Images")).toBeDisabled();
});

test("Require at least one product image before allowing a product to be saved.", async () => {
    await selectProduct("Add");
    await fillProduct();
    await expect(button("Save product")).toBeDisabled();
    expect(service.writes).toHaveLength(0);
    await upload(1);
    await expect(button("Save product")).toBeEnabled();
});

test("Allow sellers to edit the details of an existing product.", async () => {
    await selectProduct("Edit");
    await expect(field("SKU")).toHaveValue(product.sku);
    await fillProduct();
    await upload(1);
    await expect(widget.getByRole("img", {name: /Product preview/})).toHaveCount(3);
    await button("Save product").click();
    await expect(field("Product")).toContainText("Sunrise (ART-02)");
    expect(service.writes).toEqual([{method: "PUT", path: "products/" + product.id, body: {
        ...details, listingId: gallery.id, status: "active", images: [...product.images, image(3)],
    }}]);
});

test("Allow sellers to set a product as active, disabled or in review.", async () => {
    await selectProduct("Edit");
    for (const [status, label] of Object.entries(statuses)) {
        await field("Status").selectOption(status);
        await button("Save product").click();
        await expect(widget.getByRole("region", {name: "Product management"}).locator("span").filter({hasText: label})).toBeVisible();
        expect(service.writes.at(-1)?.body).toMatchObject({status});
    }
});

test("Allow sellers to request deletion of a product after confirmation.", async () => {
    await selectProduct("Delete");
    const prompt = widget.getByRole("region", {name: "Confirm product deletion"});
    await expect(prompt).toContainText(product.title);
    await expect(prompt).toContainText("2 uploaded images");
    expect(service.writes).toHaveLength(0);
    await button("Confirm delete").click();
    await expect(row(gallery.name)).toContainText("0 products");
    await expect(field("Product")).toBeDisabled();
    expect(service.writes).toMatchObject([{method: "DELETE", path: "products/" + product.id}]);
});

test("Allow sellers to cancel listing and product changes before saving.", async () => {
    await selectListing("Edit");
    await field("Listing name").fill("Unsaved");
    await button("Cancel").click();
    await expect(field("Listing name")).toBeHidden();
    await selectListing("Edit");
    await expect(field("Listing name")).toHaveValue(gallery.name);
    await selectProduct("Edit");
    await fillProduct();
    await button("Cancel").click();
    await expect(field("Title")).toBeHidden();
    await selectProduct("Edit");
    await expect(field("Title")).toHaveValue(product.title);
    expect(service.writes).toHaveLength(0);
});

test("Display confirmation when a listing or product is successfully saved or deleted.", async () => {
    await createListing();
    await expect(feedback).toHaveText("Listing “Sculptures” saved.");
    await selectListing("Delete", empty.id);
    await button("Confirm delete").click();
    await expect(feedback).toHaveText("Listing “Prints” deleted.");
    await selectProduct("Edit");
    await field("Title").fill(details.title);
    await button("Save product").click();
    await expect(feedback).toHaveText("Product “Sunrise” saved.");
    await selectProduct("Delete");
    await button("Confirm delete").click();
    await expect(feedback).toHaveText("Product “Sunrise” deleted.");
});

test("Inform sellers when an operation fails and allow them to retry.", async () => {
    const alert = widget.getByRole("alert");
    await selectListing("Edit", empty.id);
    await field("Listing name").fill("Sketches");
    service.failNext = true;
    await button("Save listing").click();
    await expect(alert).toContainText("unavailable");
    await expect(field("Listing name")).toHaveValue("Sketches");
    await button("Save listing").click();
    await expect(row("Sketches")).toBeVisible();
    await expect(alert).toBeHidden();

    await selectListing("Delete", empty.id);
    service.failNext = true;
    await button("Confirm delete").click();
    await expect(alert).toContainText("unavailable");
    await expect(field("Select listing to delete")).toHaveValue(empty.id);
    await expect(row("Sketches")).toBeVisible();
    await button("Confirm delete").click();
    await expect(row("Sketches")).toHaveCount(0);
    await expect(alert).toBeHidden();
});
