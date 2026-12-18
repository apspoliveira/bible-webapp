/** The few tags and attributes commentary text may carry; anything else is removed (text is kept). */
const TAGS = new Set(['A', 'B', 'I', 'EM', 'STRONG', 'SUP', 'SUB', 'BR', 'P', 'SPAN', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'SMALL', 'MARK']);
const ATTRS = new Set(['href', 'class', 'data-ref', 'title']);
const SAFE_HREF = /^(#|\/|https?:\/\/)/i;
const DROP_WITH_CONTENT = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE']);

export function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const walk = (node: Element) => {
    for (const child of [...node.children]) {
      if (DROP_WITH_CONTENT.has(child.tagName)) {
        child.remove();
        continue;
      }
      walk(child);
      if (!TAGS.has(child.tagName)) {
        child.replaceWith(...child.childNodes);
        continue;
      }
      for (const attr of [...child.attributes]) {
        const name = attr.name.toLowerCase();
        if (!ATTRS.has(name) || (name === 'href' && !SAFE_HREF.test(attr.value.trim()))) child.removeAttribute(attr.name);
      }
    }
  };
  walk(doc.body);
  return doc.body.innerHTML;
}
