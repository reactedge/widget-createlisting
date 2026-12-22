import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { checkNpmPackage } from "../../../packages/widget-build/shared-resources/widget-preset/testNpmPackage.mjs";
import { WidgetComponent } from "../dist/npm/ssr.js";

const id = checkNpmPackage({ css: false });
const contract = JSON.parse(readFileSync("public/default.json", "utf8"));
const html = renderToStaticMarkup(createElement(WidgetComponent, { contract }));
assert.ok(html.includes(`reactedge-${id}`));
assert.ok(html.includes("Listings"));

const preview = renderToStaticMarkup(createElement(WidgetComponent, {
    contract: { data: { title: "Tools & <Supplies>" }, settings: { colour: "#347a92" } },
}));
assert.match(preview, /Tools &amp; &lt;Supplies&gt;/);
assert.match(preview, /color:#347a92/);
assert.match(preview, /<button[^>]* disabled[^>]*>Create listing<\/button>/);
assert.match(preview, /<button[^>]* disabled[^>]*>Add product<\/button>/);
assert.doesNotMatch(preview, /loading/i);
