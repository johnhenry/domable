/**
 * react-to-dom.d.mts -- type declarations for react-to-dom.mjs.
 */
import type { ReactElementLike } from "./dom-to-react.mjs";

/**
 * Convert a React-element-shaped plain object into a real DOM node.
 * `<svg>`/`<math>` elements (and their descendants) are built in the
 * correct SVG/MathML namespace, not the default HTML namespace.
 * @param reactElement
 * @param namespace The namespace URI new elements are built under (`null`
 *   for the default HTML namespace). Callers never need to pass this; it's
 *   threaded through the function's own recursion once a `svg`/`math`
 *   element switches it.
 * @param targetDocument The document to create nodes in (default
 *   `globalThis.document`). Pass an inert one for input you do not trust;
 *   this function is not a sanitizer.
 * @returns An `Element` for a typed element, a `Text` for a string or number,
 *   or a `DocumentFragment` for a Fragment or list (including the default when
 *   `reactElement` is `null`/`undefined`).
 */
declare function reactToDom(
  reactElement?: ReactElementLike | string | number | bigint | readonly unknown[] | null,
  namespace?: string | null,
  targetDocument?: Document,
): Node;

export default reactToDom;
