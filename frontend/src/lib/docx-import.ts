// .docx → HTML parser (Studio+ tier feature).
//
// A .docx file is a zip archive containing `word/document.xml`. We load the
// archive with jszip, grab the document XML, then walk `<w:p>`, `<w:r>` and
// `<w:tbl>` nodes to rebuild the writer's content as clean HTML.
//
// Scope intentionally covers the 95% case: paragraphs, headings, runs with
// bold / italic / underline / strikethrough, bullet & numbered lists, line
// breaks and basic tables. Fancy stuff (footnotes, comments, images, styles
// referenced only by ID) degrades gracefully to plain paragraphs so the
// writer never loses text — worst case they get un-styled content they can
// re-format inside MEE.

import JSZip from "jszip";
import * as FileSystem from "expo-file-system/legacy";
import { Platform } from "react-native";

// ---------- Public API ----------

export interface DocxParseResult {
  html: string;
  text: string;
  paragraphCount: number;
}

// Load a .docx from an app-local file URI (as returned by
// `expo-document-picker` on native) or an object URL / blob URL (web).
export async function parseDocxFromUri(uri: string): Promise<DocxParseResult> {
  const zip = await loadZip(uri);
  return parseZip(zip);
}

// Parse a .docx already in memory. Handy for tests + future paste-import.
export async function parseDocxFromArrayBuffer(
  buf: ArrayBuffer,
): Promise<DocxParseResult> {
  const zip = await JSZip.loadAsync(buf);
  return parseZip(zip);
}

// ---------- Loaders ----------

async function loadZip(uri: string): Promise<JSZip> {
  if (Platform.OS === "web") {
    const res = await fetch(uri);
    const buf = await res.arrayBuffer();
    return JSZip.loadAsync(buf);
  }
  // Native: read as base64 then let jszip decode.
  const base64 = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return JSZip.loadAsync(base64, { base64: true });
}

async function parseZip(zip: JSZip): Promise<DocxParseResult> {
  const docFile = zip.file("word/document.xml");
  if (!docFile) {
    throw new Error("not-a-docx");
  }
  const xml = await docFile.async("string");
  const { html, text, paragraphCount } = xmlToHtml(xml);
  return { html, text, paragraphCount };
}

// ---------- XML → HTML ----------

// Decode XML entities used inside w:t nodes.
function decodeXmlEntities(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

// HTML-escape user content going *out* to the editor.
function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Extract inner content of the first matching tag. Returns "" when
// not found. Uses a greedy match anchored to the outer tag name.
function innerOfFirst(xml: string, tagLocal: string): string {
  const re = new RegExp(
    `<w:${tagLocal}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/w:${tagLocal}>`,
    "i",
  );
  const m = xml.match(re);
  return m ? m[1] : "";
}

// Split a chunk of XML into an ordered list of `<w:p>` and `<w:tbl>`
// blocks. We only match at the top level of the given chunk so nested
// tables (inside a cell) are handled by recursion in the caller.
function splitTopLevelBlocks(xml: string): { kind: "p" | "tbl"; raw: string }[] {
  const out: { kind: "p" | "tbl"; raw: string }[] = [];
  const re = /<w:(p|tbl)(?:\s[^>]*)?>([\s\S]*?)<\/w:\1>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    out.push({ kind: m[1] as "p" | "tbl", raw: m[0] });
  }
  return out;
}

// Parse a single <w:r> node into HTML.
function runToHtml(runXml: string): { html: string; text: string } {
  const rPr = innerOfFirst(runXml, "rPr");
  const bold = /<w:b(\s|\/|>)/.test(rPr) && !/<w:b\s+w:val="(0|false)"/.test(rPr);
  const italic =
    /<w:i(\s|\/|>)/.test(rPr) && !/<w:i\s+w:val="(0|false)"/.test(rPr);
  const under = /<w:u\s/.test(rPr) && !/<w:u\s+w:val="none"/.test(rPr);
  const strike =
    /<w:strike(\s|\/|>)/.test(rPr) &&
    !/<w:strike\s+w:val="(0|false)"/.test(rPr);

  // Concatenate every <w:t> + <w:tab/> + <w:br/> inside the run.
  let text = "";
  const partRe =
    /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\s*\/>|<w:br(?:\s[^>]*)?\s*\/>/g;
  let m: RegExpExecArray | null;
  while ((m = partRe.exec(runXml)) !== null) {
    if (m[0].startsWith("<w:tab")) {
      text += "\t";
    } else if (m[0].startsWith("<w:br")) {
      text += "\n<br/>\n";
    } else {
      text += decodeXmlEntities(m[1]);
    }
  }
  if (!text) return { html: "", text: "" };

  // Escape everything but the <br/> placeholders we inserted above.
  let safe = text
    .split("\n<br/>\n")
    .map((chunk) => esc(chunk).replace(/\t/g, "&emsp;"))
    .join("<br/>");

  if (bold) safe = `<strong>${safe}</strong>`;
  if (italic) safe = `<em>${safe}</em>`;
  if (under) safe = `<u>${safe}</u>`;
  if (strike) safe = `<s>${safe}</s>`;

  return { html: safe, text: text.replace(/<br\/>/g, "\n") };
}

// Parse a single <w:p> into either a paragraph or list-item, returning
// the intended tag + style metadata + inner HTML.
function paragraphToHtml(pXml: string): {
  tag: "p" | "h1" | "h2" | "h3" | "h4" | "li";
  listType?: "ul" | "ol";
  align?: "left" | "center" | "right" | "justify";
  html: string;
  text: string;
} {
  const pPr = innerOfFirst(pXml, "pPr");

  // Alignment.
  let align: "left" | "center" | "right" | "justify" | undefined;
  const alignM = pPr.match(/<w:jc\s+w:val="([^"]+)"/i);
  if (alignM) {
    const v = alignM[1].toLowerCase();
    if (v === "center" || v === "right" || v === "justify" || v === "both") {
      align = v === "both" ? "justify" : (v as any);
    }
  }

  // Heading detection via pStyle referencing Heading1..Heading4. Word
  // sometimes uses "heading 1" or "Titre1" (localized) — we detect the
  // trailing digit regardless of prefix.
  const styleM = pPr.match(/<w:pStyle\s+w:val="([^"]+)"/i);
  let tag: "p" | "h1" | "h2" | "h3" | "h4" | "li" = "p";
  if (styleM) {
    const style = styleM[1].toLowerCase();
    if (/(heading|titre|título|заголовок)\s*1|title/.test(style)) tag = "h1";
    else if (/(heading|titre|título|заголовок)\s*2/.test(style)) tag = "h2";
    else if (/(heading|titre|título|заголовок)\s*3/.test(style)) tag = "h3";
    else if (/(heading|titre|título|заголовок)\s*[4-9]/.test(style)) tag = "h4";
  }

  // List detection via numPr. numId 0 in Word convention = bullet list,
  // any other numId we call ordered (numbered). We don't resolve the
  // actual numbering.xml — sufficient for a lossless-enough round trip.
  let listType: "ul" | "ol" | undefined;
  const numM = pPr.match(/<w:numId\s+w:val="([^"]+)"/i);
  if (numM) {
    // Heuristic: default numbering typically uses bullet symbols for
    // numId that references "bullet" pStyle. Without the numbering.xml
    // context we bias toward bullet list (safer visually).
    listType = "ul";
    // Ordered list clue: numbered pStyle name in some locales.
    if (styleM && /list\s?number|numbered|orderedlist/.test(styleM[1].toLowerCase())) {
      listType = "ol";
    }
    tag = "li";
  }

  // Concatenate every run + hyperlink into html.
  let innerHtml = "";
  let plain = "";
  const runRe =
    /<w:r(?:\s[^>]*)?>([\s\S]*?)<\/w:r>|<w:hyperlink(?:\s[^>]*)?>([\s\S]*?)<\/w:hyperlink>/g;
  let m: RegExpExecArray | null;
  while ((m = runRe.exec(pXml)) !== null) {
    if (m[0].startsWith("<w:hyperlink")) {
      // Preserve runs inside the hyperlink but drop the target — Word
      // stores it in rels, which we don't chase in this MVP. We wrap
      // the concatenated inner text in a styled span so the writer still
      // sees a clickable-looking blue underline.
      const innerRuns = m[2];
      let linkHtml = "";
      let linkText = "";
      const innerRunRe =
        /<w:r(?:\s[^>]*)?>([\s\S]*?)<\/w:r>/g;
      let rm: RegExpExecArray | null;
      while ((rm = innerRunRe.exec(innerRuns)) !== null) {
        const { html: h, text: t } = runToHtml(rm[0]);
        linkHtml += h;
        linkText += t;
      }
      if (linkHtml) {
        innerHtml += `<a href="#">${linkHtml}</a>`;
        plain += linkText;
      }
    } else {
      const { html: h, text: t } = runToHtml(m[0]);
      innerHtml += h;
      plain += t;
    }
  }

  return {
    tag,
    listType,
    align,
    html: innerHtml,
    text: plain,
  };
}

// Convert a <w:tbl> block into a basic HTML table.
function tableToHtml(tblXml: string): { html: string; text: string } {
  const rows: { html: string; text: string }[] = [];
  const rowRe = /<w:tr(?:\s[^>]*)?>([\s\S]*?)<\/w:tr>/g;
  let rm: RegExpExecArray | null;
  while ((rm = rowRe.exec(tblXml)) !== null) {
    const rowInner = rm[1];
    const cells: string[] = [];
    const cellTexts: string[] = [];
    const cellRe = /<w:tc(?:\s[^>]*)?>([\s\S]*?)<\/w:tc>/g;
    let cm: RegExpExecArray | null;
    while ((cm = cellRe.exec(rowInner)) !== null) {
      const cellBlocks = splitTopLevelBlocks(cm[1]);
      let cellHtml = "";
      let cellText = "";
      for (const b of cellBlocks) {
        if (b.kind === "tbl") {
          const t = tableToHtml(b.raw);
          cellHtml += t.html;
          cellText += t.text + "\n";
        } else {
          const p = paragraphToHtml(b.raw);
          if (p.html) {
            cellHtml += `<p>${p.html}</p>`;
            cellText += p.text + "\n";
          }
        }
      }
      if (!cellHtml) cellHtml = "&nbsp;";
      cells.push(`<td>${cellHtml}</td>`);
      cellTexts.push(cellText.trim());
    }
    rows.push({
      html: `<tr>${cells.join("")}</tr>`,
      text: cellTexts.join(" | "),
    });
  }
  if (rows.length === 0) return { html: "", text: "" };
  return {
    html: `<table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;width:100%;">${rows
      .map((r) => r.html)
      .join("")}</table>`,
    text: rows.map((r) => r.text).join("\n"),
  };
}

// Top-level XML → HTML walker.
function xmlToHtml(xml: string): {
  html: string;
  text: string;
  paragraphCount: number;
} {
  const bodyInner = innerOfFirst(xml, "body") || xml;
  const blocks = splitTopLevelBlocks(bodyInner);

  const htmlOut: string[] = [];
  const textOut: string[] = [];
  let paragraphCount = 0;

  // Group consecutive list-items into a single <ul>/<ol>.
  let listOpen: "ul" | "ol" | null = null;
  const closeList = () => {
    if (listOpen) {
      htmlOut.push(`</${listOpen}>`);
      listOpen = null;
    }
  };

  for (const b of blocks) {
    if (b.kind === "tbl") {
      closeList();
      const t = tableToHtml(b.raw);
      if (t.html) {
        htmlOut.push(t.html);
        textOut.push(t.text);
      }
      continue;
    }
    const p = paragraphToHtml(b.raw);
    if (p.tag === "li") {
      const desired = p.listType ?? "ul";
      if (listOpen && listOpen !== desired) closeList();
      if (!listOpen) {
        listOpen = desired;
        htmlOut.push(`<${desired}>`);
      }
      const inner = p.html || "&nbsp;";
      htmlOut.push(`<li>${inner}</li>`);
      if (p.text) textOut.push("• " + p.text);
      paragraphCount += 1;
      continue;
    }
    closeList();
    if (!p.html) {
      // Blank paragraph — preserve the visual gap.
      htmlOut.push("<p><br/></p>");
      continue;
    }
    const styleAttr = p.align
      ? ` style="text-align:${p.align};"`
      : "";
    htmlOut.push(`<${p.tag}${styleAttr}>${p.html}</${p.tag}>`);
    if (p.text) textOut.push(p.text);
    paragraphCount += 1;
  }
  closeList();

  return {
    html: htmlOut.join("\n"),
    text: textOut.join("\n"),
    paragraphCount,
  };
}
