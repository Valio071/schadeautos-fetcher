// Parser copied from the schadeautos-monitor Worker so both read pages the same way.
var MAX_CARD_LENGTH = 4e3;
function absoluteUrl(baseUrl, value) {
  if (!value) return "";
  try {
    return new URL(value, baseUrl).toString();
  } catch {
    return value;
  }
}
function cleanId(link) {
  try {
    const pathname = new URL(link).pathname.replace(/\/+$/, "");
    return pathname.split("/").pop() || "";
  } catch {
    return link.split("/").filter(Boolean).pop() || "";
  }
}
var NAMED_ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  euro: "\u20AC"
};
function decodeEntities(value) {
  return value.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (match, entity) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    if (entity.startsWith("#")) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}
function clean(value) {
  return decodeEntities(value.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}
var CARD_RE = /<div\s+data-href="([^"]*)"[^>]*class="[^"]*\bcar\b[^"]*\bpointer\b[^"]*"/g;
var H2_RE = /<h2\b[^>]*>([\s\S]*?)<\/h2>/;
var SUBTITLE_RE = /<p\s+class="model-type"[^>]*>([\s\S]*?)<\/p>/;
var PRICE_RE = /<div\s+class="price"[^>]*>([\s\S]*?)<\/div>/;
var ERD_RE = /<div\s+title="ERD"[^>]*>([\s\S]*?)<\/div>/i;
var MILEAGE_RE = /<div\s+title="mileage"[^>]*>([\s\S]*?)<\/div>/i;
var NOT_FOUND_RE = /class="[^"]*search-not-found/;
var MAX_CARD_LENGTH = 4e3;
function parseCars(html, baseUrl) {
  if (NOT_FOUND_RE.test(html)) return null;
  const starts = [];
  CARD_RE.lastIndex = 0;
  let match;
  while ((match = CARD_RE.exec(html)) !== null) {
    starts.push({ index: match.index, href: match[1] });
  }
  const unique = /* @__PURE__ */ new Map();
  for (let i = 0; i < starts.length; i++) {
    const from = starts[i].index;
    const to = i + 1 < starts.length ? starts[i + 1].index : Math.min(html.length, from + MAX_CARD_LENGTH);
    const block = html.slice(from, to);
    const link = absoluteUrl(baseUrl, starts[i].href);
    const id = cleanId(link);
    if (!id || !link) continue;
    const field = ((re) => {
      const m = block.match(re);
      return m ? clean(m[1]) : "";
    });
    unique.set(id, {
      id,
      title: field(H2_RE) || "Unknown",
      subtitle: field(SUBTITLE_RE),
      price: field(PRICE_RE) || "Price not listed",
      year: field(ERD_RE) || "Unknown",
      mileage: field(MILEAGE_RE) || "Unknown",
      link
    });
  }
  return [...unique.values()];
}
export { parseCars };
