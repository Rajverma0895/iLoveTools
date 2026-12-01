const SAFE_HTML_TAGS = [
  "p",
  "br",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "del",
  "blockquote",
  "pre",
  "code",
  "ul",
  "ol",
  "li",
  "a",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "hr",
  "span",
  "div",
];

const SAFE_HTML_ATTRS = ["href", "title", "class", "rel", "target"];

export async function sanitizeHtmlToString(rawHtml: string): Promise<string> {
  const DOMPurify = (await import("dompurify")).default;
  return DOMPurify.sanitize(rawHtml, {
    ALLOWED_TAGS: SAFE_HTML_TAGS,
    ALLOWED_ATTR: SAFE_HTML_ATTRS,
    ALLOW_ARIA_ATTR: false,
    ALLOW_DATA_ATTR: false,
    KEEP_CONTENT: false,
    ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|#)/i,
  });
}

export async function sanitizeSvgToString(rawSvg: string): Promise<string> {
  const DOMPurify = (await import("dompurify")).default;
  return DOMPurify.sanitize(rawSvg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ["script", "foreignObject", "iframe", "object", "embed"],
    FORBID_ATTR: [
      "onload",
      "onerror",
      "onclick",
      "onmouseover",
      "onfocus",
      "onblur",
      "href",
      "xlink:href",
    ],
  });
}

export async function safelyInjectHtml(container: HTMLElement, rawHtml: string): Promise<void> {
  const clean = await sanitizeHtmlToString(rawHtml);
  const elWithSetHtml = container as HTMLElement & {
    setHTML?: (input: string, opts?: { sanitizer?: { elements?: string[]; attributes?: string[] } }) => void;
  };
  if (typeof elWithSetHtml.setHTML === "function") {
    elWithSetHtml.setHTML(clean, {
      sanitizer: { elements: SAFE_HTML_TAGS, attributes: SAFE_HTML_ATTRS },
    });
    return;
  }
  container.innerHTML = clean;
}
