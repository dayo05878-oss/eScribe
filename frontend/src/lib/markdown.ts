// Minimal, dependency-free Markdown → HTML converter tailored to what the
// FreeType rich editor understands. Supports:
//   # / ## / ### headings
//   **bold**, *italic*, _italic_, ~~strike~~, `code`
//   > blockquote (one line at a time; consecutive lines merge)
//   - / * unordered lists, 1. ordered lists (single level)
//   Fenced code blocks: ```...```
//   Paragraphs separated by blank lines, forced breaks with "  \n"
//   Links: [text](url)

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function applyInline(raw: string): string {
  let s = escapeHtml(raw);
  // Inline code (do first so we don't touch its contents in the other rules)
  s = s.replace(/`([^`]+)`/g, (_, code) => `<code>${code}</code>`);
  // Links [t](u)
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, u) => `<a href="${u}">${t}</a>`);
  // Bold **x**
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  // Italic *x* or _x_
  s = s.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>");
  s = s.replace(/(^|[^_])_([^_\n]+)_(?!_)/g, "$1<em>$2</em>");
  // Strike ~~x~~
  s = s.replace(/~~([^~]+)~~/g, "<s>$1</s>");
  // Forced line break "  \n"
  s = s.replace(/ {2,}\n/g, "<br />");
  return s;
}

export function markdownToHtml(md: string): string {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];

  let paragraph: string[] = [];
  let listType: "ul" | "ol" | null = null;
  let inCodeBlock = false;
  let codeBuf: string[] = [];
  let inQuote = false;
  let quoteBuf: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      out.push(`<p>${applyInline(paragraph.join(" "))}</p>`);
      paragraph = [];
    }
  };
  const closeList = () => {
    if (listType) {
      out.push(`</${listType}>`);
      listType = null;
    }
  };
  const closeQuote = () => {
    if (inQuote) {
      out.push(`<blockquote>${applyInline(quoteBuf.join(" "))}</blockquote>`);
      inQuote = false;
      quoteBuf = [];
    }
  };

  for (let raw of lines) {
    if (inCodeBlock) {
      if (raw.trim().startsWith("```")) {
        out.push(`<pre><code>${escapeHtml(codeBuf.join("\n"))}</code></pre>`);
        codeBuf = [];
        inCodeBlock = false;
      } else {
        codeBuf.push(raw);
      }
      continue;
    }

    if (raw.trim().startsWith("```")) {
      flushParagraph();
      closeList();
      closeQuote();
      inCodeBlock = true;
      continue;
    }

    const line = raw;

    // Blank line: flush paragraph & lists & quotes
    if (line.trim() === "") {
      flushParagraph();
      closeList();
      closeQuote();
      continue;
    }

    // Headings
    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      flushParagraph();
      closeList();
      closeQuote();
      const level = h[1].length;
      out.push(`<h${level}>${applyInline(h[2])}</h${level}>`);
      continue;
    }

    // Blockquote
    if (line.trimStart().startsWith(">")) {
      flushParagraph();
      closeList();
      inQuote = true;
      quoteBuf.push(line.replace(/^\s*>\s?/, ""));
      continue;
    } else if (inQuote) {
      closeQuote();
    }

    // Unordered list
    const ul = line.match(/^\s*[-*]\s+(.*)$/);
    if (ul) {
      flushParagraph();
      if (listType !== "ul") {
        closeList();
        listType = "ul";
        out.push("<ul>");
      }
      out.push(`<li>${applyInline(ul[1])}</li>`);
      continue;
    }

    // Ordered list
    const ol = line.match(/^\s*\d+\.\s+(.*)$/);
    if (ol) {
      flushParagraph();
      if (listType !== "ol") {
        closeList();
        listType = "ol";
        out.push("<ol>");
      }
      out.push(`<li>${applyInline(ol[1])}</li>`);
      continue;
    }

    // Otherwise it's paragraph content
    if (listType) closeList();
    paragraph.push(line.trim());
  }

  // Final flush
  if (inCodeBlock) {
    out.push(`<pre><code>${escapeHtml(codeBuf.join("\n"))}</code></pre>`);
  }
  flushParagraph();
  closeList();
  closeQuote();

  return out.join("\n");
}

// Detects if a string looks like markdown (has any of the common markers).
export function looksLikeMarkdown(text: string): boolean {
  return /(^#{1,3}\s)|(\*\*[^*]+\*\*)|(^\s*[-*]\s)|(^\s*\d+\.\s)|(^>\s)|(```)|(\[[^\]]+\]\([^)]+\))/m.test(
    text,
  );
}

// Convert plain text (no markdown detected) to a simple HTML representation:
// each blank-line separated block becomes a <p>, line breaks become <br />.
export function plainTextToHtml(text: string): string {
  const blocks = text.replace(/\r\n?/g, "\n").split(/\n{2,}/);
  return blocks
    .map((b) => {
      const escaped = b
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\n/g, "<br />");
      return `<p>${escaped}</p>`;
    })
    .join("\n");
}
