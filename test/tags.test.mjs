import { describe, it } from "node:test";
import assert from "node:assert/strict";

import * as html from "../src/tags/html.mjs";

describe("html tag shorthands", () => {
  it("includes <search>", () => {
    assert.equal(html.search?.({ id: "s" }).outerHTML, '<search id="s"></search>');
  });
});
