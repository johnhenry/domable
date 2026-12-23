/**
 * react-to-text.mjs -- a React-element-shaped object straight to an HTML
 * string. New in this package, the other missing corner of the
 * Text/DOM/React triangle -- a thin composition of `react-to-dom.mjs` +
 * `dom-to-text.mjs`, not a reimplementation.
 */

import reactToDom from "./react-to-dom.mjs";
import domToText from "./dom-to-text.mjs";

/**
 * Builds in a detached, inert document, so nothing in the input loads or runs
 * while being converted. Not a sanitizer: the returned markup keeps every
 * attribute of the input. Custom elements are not upgraded there.
 *
 * @param {{$$typeof?: symbol, type?: *, props?: object}|string|number|bigint|Array} reactElement
 * @returns {string}
 */
export default function reactToText(reactElement) {
  const inert = globalThis.document.implementation?.createHTMLDocument?.("");
  return domToText(reactToDom(reactElement, null, inert));
}
