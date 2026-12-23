/**
 * _tag-name.mjs -- internal helpers shared by the DOM-reading conversions.
 */

export const HTML_NAMESPACE = "http://www.w3.org/1999/xhtml";

/** HTML elements that never have content. */
export const VOID_ELEMENTS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input",
  "link", "meta", "param", "source", "track", "wbr",
]);

/** @param {Element} el @returns {string} The name to write in markup: lowercase for HTML, case preserved otherwise (`linearGradient`, `foreignObject`, ...). */
export function tagName(el) {
  return el.namespaceURI === HTML_NAMESPACE ? el.tagName.toLowerCase() : el.tagName;
}

/** @param {Element} el @returns {Node[]} Child nodes, including an HTML `<template>`'s content (which `childNodes` does not list). */
export function childNodesOf(el) {
  return el.localName === "template" && el.content
    ? [...el.content.childNodes, ...el.childNodes]
    : [...el.childNodes];
}
