import assert from "node:assert/strict";
import test from "node:test";
import { readPreviewConfig, readWidgetConfig } from "../src/bootstrap/config/Config.ts";
import { renderHtml } from "../src/bootstrap/ssr/render.tsx";

const contract = {
    data: { title: "Tools & <Supplies>" },
    settings: { colour: "#347a92" },
};

test("preview validates and freezes only the public contract", () => {
    const preview = readPreviewConfig(contract);
    assert.ok(Object.isFrozen(preview));
    assert.deepEqual(preview, contract);
});

test("browser config trims the optional seller ID and ignores unrelated host values", () => {
    const browser = readWidgetConfig(contract, {
        context: { sellerId: "  seller-42  ", storeCode: "sample" },
        integrations: { unrelated: { api: "https://example.test" } },
    });
    assert.ok(Object.isFrozen(browser));
    assert.deepEqual(browser, { ...contract, runtime: { sellerId: "seller-42" }, integrations: {} });
    assert.deepEqual(readWidgetConfig(contract, {}), { ...contract, runtime: {}, integrations: {} });
});

test("both config readers reject malformed contracts", () => {
    for (const input of [
        { ...contract, data: {} },
        { ...contract, settings: { colour: 123 } },
        { ...contract, integration: { requires: [false] } },
        { ...contract, runtime: { sellerId: "unexpected" } },
    ]) {
        assert.throws(() => readPreviewConfig(input));
        assert.throws(() => readWidgetConfig(input, {}));
    }
});

test("browser config rejects invalid seller IDs", () => {
    for (const sellerId of ["  ", "x".repeat(129), 42]) {
        assert.throws(() => readWidgetConfig(contract, { context: { sellerId } }));
    }
});

test("SSR renders a static listing workspace from the contract alone", () => {
    const html = renderHtml(contract);
    assert.match(html, /Tools &amp; &lt;Supplies&gt;/);
    assert.match(html, /color:#347a92/);
    const buttons = html.matchAll(/<button[^>]* disabled[^>]*>([^<]+)<\/button>/g);
    assert.deepEqual(new Set(Array.from(buttons, match => match[1])), new Set([
        "Create listing", "Edit listing", "Delete listing",
        "Add product", "Edit product", "Delete product",
    ]));
    assert.doesNotMatch(html, /loading/i);
});
