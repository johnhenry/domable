/**
 * react-to-dom.mjs -- convert a React-element-shaped plain object (real
 * React elements, or anything else matching `{$$typeof, type, props}`, e.g.
 * `dom-to-react.mjs`'s own output) into a real DOM node.
 *
 * Ported from the standalone `react-to-dom` module, which had two real bugs
 * fixed here:
 *   1. Its body referenced a bare `react.type`/`react.props`, but the
 *      function's own parameter was destructured directly (`{ $$typeof,
 *      props }`) -- there was never a variable named `react` in scope, so
 *      every non-fragment call threw a `ReferenceError`.
 *   2. `props.children` was assumed to already be an array in the fragment
 *      branch, but not normalized the same way the (working) non-fragment
 *      branch normalized it -- a single-child fragment (`children` not
 *      wrapped in an array, which is exactly how real React represents a
 *      fragment with one child) would crash on `.map()`.
 *
 * A third bug, fixed here: every node was built via `document.createElement`
 * (plain, namespace-less), so `<svg>`/`<math>` and their descendants
 * (`<circle>`, `<path>`, `<mrow>`, ...) ended up in the HTML namespace
 * instead of the SVG/MathML namespace and silently failed to render
 * (`namespaceURI` was `"http://www.w3.org/1999/xhtml"` instead of the SVG/
 * MathML namespace URI). `textToDom()` gets correct namespacing for free
 * from the browser's HTML parser (which switches namespace on `<svg>`/
 * `<math>` itself) -- this only ever affected the `reactToDom` path, which
 * builds elements one at a time with no parser to do that switching for it.
 * Fixed by threading the current namespace through the recursion, using
 * `create-element.mjs`'s own `createElementNS` (the same mechanism
 * `createSVGElement` is built from, not a separate one) and switching it
 * whenever a `svg` or `math` element is encountered -- descendants inherit
 * whichever namespace they were built under, exactly like the HTML parser's
 * own "namespace, once entered, applies to descendants" behavior.
 *
 * `className` -> `class` is the one deliberate naming translation, the
 * inverse of `dom-to-react.mjs`'s own `class` -> `className` -- together
 * the two form a real round-trip: `reactToDom(domToReact(node))` reproduces
 * `node`, and `domToReact(reactToDom(element))` reproduces `element`.
 */

import {
  createElementNS,
  SVG_NAMESPACE,
  MATHML_NAMESPACE,
} from "./create-element.mjs";

const REACT_FRAGMENT_SYMBOL = Symbol.for("react.fragment");

const XLINK_NAMESPACE = "http://www.w3.org/1999/xlink";
const XML_NAMESPACE = "http://www.w3.org/XML/1998/namespace";

/** React's camelCase SVG props whose attribute name is kebab-case. */
const KEBAB_SVG_PROPS = new Set(
  `accentHeight alignmentBaseline arabicForm baselineShift capHeight clipPath clipRule
  colorInterpolation colorInterpolationFilters colorProfile colorRendering dominantBaseline
  enableBackground fillOpacity fillRule floodColor floodOpacity fontFamily fontSize
  fontSizeAdjust fontStretch fontStyle fontVariant fontWeight glyphName
  glyphOrientationHorizontal glyphOrientationVertical horizAdvX horizOriginX imageRendering
  letterSpacing lightingColor markerEnd markerMid markerStart overlinePosition
  overlineThickness paintOrder pointerEvents renderingIntent shapeRendering stopColor
  stopOpacity strikethroughPosition strikethroughThickness strokeDasharray strokeDashoffset
  strokeLinecap strokeLinejoin strokeMiterlimit strokeOpacity strokeWidth textAnchor
  textDecoration textRendering transformOrigin underlinePosition underlineThickness
  unicodeBidi unicodeRange unitsPerEm vAlphabetic vHanging vIdeographic vMathematical
  vectorEffect vertAdvY vertOriginX vertOriginY wordSpacing writingMode xHeight`.split(/\s+/),
);

/** React prop name -> namespaced attribute name, outside the HTML namespace. */
const NAMESPACED_PROPS = {
  xlinkActuate: "xlink:actuate",
  xlinkArcrole: "xlink:arcrole",
  xlinkHref: "xlink:href",
  xlinkRole: "xlink:role",
  xlinkShow: "xlink:show",
  xlinkTitle: "xlink:title",
  xlinkType: "xlink:type",
  xmlBase: "xml:base",
  xmlLang: "xml:lang",
  xmlSpace: "xml:space",
};

/** @param {*} child @returns {boolean} An array or other list of children -- not a string, and not a `Node` (a `<select>` is iterable). */
function isList(child) {
  return (
    child !== null &&
    typeof child === "object" &&
    !(child instanceof globalThis.Node) &&
    typeof child[Symbol.iterator] === "function"
  );
}

/** @param {*} children @returns {Array} A flat array, matching real React's flexible `props.children` shape (absent, a single child, or nested lists). `null`/`undefined`/booleans are dropped. */
function normalizeChildren(children, out = []) {
  if (isList(children)) for (const child of children) normalizeChildren(child, out);
  else if (children !== null && children !== undefined && typeof children !== "boolean") out.push(children);
  return out;
}

const isText = (value) => ["string", "number", "bigint"].includes(typeof value);

/**
 * Not a sanitizer: attributes (including string `on*` handlers) and
 * `dangerouslySetInnerHTML` are applied as given, and in a live document the
 * browser acts on them even before the node is inserted. For input you do not
 * trust, pass an inert `targetDocument` (as `reactToText` does) and sanitize
 * before adopting the result.
 *
 * @param {{$$typeof?: symbol, type?: *, props?: object}|string|number|bigint|Array} reactElement
 * @param {string|null} [namespace] The namespace URI new elements are built
 *   under (`null` for the default HTML namespace) -- callers never need to
 *   pass this; it's threaded through the function's own recursion once a
 *   `svg`/`math` element switches it.
 * @param {Document} [targetDocument] The document to create nodes in. Default
 *   `globalThis.document`.
 * @returns {Node}
 */
export default function reactToDom(reactElement, namespace = null, targetDocument) {
  if (isText(reactElement)) {
    return (targetDocument ?? globalThis.document).createTextNode(String(reactElement));
  }
  const list = isList(reactElement);
  const { type = REACT_FRAGMENT_SYMBOL, props: ownProps } = (list ? null : reactElement) || {};
  const props = ownProps ?? (list ? { children: reactElement } : {});

  if (typeof type !== "string" && type !== REACT_FRAGMENT_SYMBOL) {
    throw new TypeError(
      "reactToDom: `type` must be a tag name or Fragment; function, class and other components are not rendered",
    );
  }

  const childNamespace =
    type === "svg" ? SVG_NAMESPACE : type === "math" ? MATHML_NAMESPACE : namespace;

  const children = normalizeChildren(props.children).map((child) =>
    isText(child) ? String(child) : reactToDom(child, childNamespace, targetDocument),
  );

  const create = createElementNS(childNamespace, targetDocument);
  if (type === REACT_FRAGMENT_SYMBOL) return create("", {}, ...children);

  const { className, htmlFor, dangerouslySetInnerHTML, children: _children, ...rest } = props;
  const attrs = {};
  const namespaced = [];
  for (const [name, value] of Object.entries(rest)) {
    if (childNamespace === null) attrs[name] = value;
    else if (/^(xlink|xml):/.test(NAMESPACED_PROPS[name] ?? name)) {
      namespaced.push([NAMESPACED_PROPS[name] ?? name, value]);
    } else if (childNamespace === SVG_NAMESPACE && KEBAB_SVG_PROPS.has(name)) {
      attrs[name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)] = value;
    } else attrs[name] = value;
  }
  if (className !== undefined) attrs.class = className;
  if (htmlFor !== undefined) attrs.for = htmlFor;

  const element = create(type, attrs, ...children);

  for (const [name, value] of namespaced) {
    if (value === null || value === undefined || value === false) continue;
    element.setAttributeNS(name.startsWith("xml:") ? XML_NAMESPACE : XLINK_NAMESPACE, name, value);
  }

  const html = dangerouslySetInnerHTML?.__html;
  if (html !== null && html !== undefined) {
    if (children.length) {
      throw new Error("reactToDom: use either children or dangerouslySetInnerHTML, not both");
    }
    element.innerHTML = html;
  } else if (element.localName === "template" && element.content) {
    element.content.append(...element.childNodes);
  }

  return element;
}
