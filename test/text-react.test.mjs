import { describe, it } from "node:test";
import assert from "node:assert/strict";

import textToReact from "../src/text-to-react.mjs";
import reactToText from "../src/react-to-text.mjs";

describe("textToReact / reactToText (the composed corner of the Text/DOM/React triangle)", () => {
  it("textToReact: a single top-level element converts directly, not Fragment-wrapped", () => {
    const react = textToReact("<div>hi</div>");
    assert.equal(react.type, "div");
    assert.deepEqual(react.props.children, ["hi"]);
  });

  it("textToReact: multiple top-level nodes convert to a Fragment element", () => {
    const react = textToReact("<li>one</li><li>two</li>");
    assert.equal(react.type, Symbol.for("react.fragment"));
    assert.equal(react.props.children.length, 2);
  });

  it("reactToText: converts a React-element-shaped object straight to an HTML string", () => {
    const react = { $$typeof: Symbol.for("react.element"), type: "div", props: { className: "card", children: "hi" } };
    assert.equal(reactToText(react), '<div class="card">hi</div>');
  });

  it("round-trips through all three representations: text -> react -> text", () => {
    const original = '<div class="card"><span>hi</span></div>';
    assert.equal(reactToText(textToReact(original)), original);
  });
});

describe("reactToText input handling", () => {
  const el = (type, props) => ({ $$typeof: Symbol.for("react.element"), type, props });

  it("never creates nodes in the live document, so loading/event attributes stay inactive", (t) => {
    const spies = ["createElement", "createElementNS", "createTextNode", "createDocumentFragment"].map((name) =>
      t.mock.method(document, name),
    );
    const input = el(Symbol.for("react.fragment"), {
      children: [el("img", { src: "x", onerror: "void 0" }), el("svg", { children: el("g", {}) }), "t"],
    });
    assert.equal(reactToText(input), '<img src="x" onerror="void 0">\n<svg><g></g></svg>\nt'.replaceAll("\n", ""));
    assert.deepEqual(spies.map((spy) => spy.mock.callCount()), [0, 0, 0, 0]);
  });

  it("plain text survives the React round trip, escaped", () => {
    assert.equal(reactToText(textToReact("hello")), "hello");
    assert.equal(reactToText("a < b"), "a &lt; b");
  });
});
