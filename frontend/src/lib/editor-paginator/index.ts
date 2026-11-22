// Editor paginator — public exports.
//
// Public surface:
//   * PAGINATOR_CSS           – stylesheet injected at mount time
//   * buildPaginatorScript    – returns injectable JS string
//   * PAGE_HEIGHT_FOR_SIZE    – A4/Letter/Legal/A5 → body height in px
//   * PAGE_WIDTH_FOR_SIZE     – A4/Letter/Legal/A5 → body width in px

export { PAGINATOR_CSS } from "./styles";
export { buildPaginatorScript, type PaginatorOptions } from "./script";
export {
  TAP_BRIDGE_SCRIPT,
  buildReplacePillScript,
  extractEditRequest,
  extractFootnotePreview,
  findActiveHeader,
  stripEditRequest,
  type EditRequest,
  type FootnotePreview,
} from "./tap-bridge";

export const PAGE_HEIGHT_FOR_SIZE: Record<string, number> = {
  Letter: 1056 - 144, // 11in * 96 − 1.5in margins
  Legal: 1344 - 144,
  A4: 1123 - 144,
  A5: 794 - 96,
};

export const PAGE_WIDTH_FOR_SIZE: Record<string, number> = {
  Letter: 816, // 8.5in * 96
  Legal: 816,
  A4: 794, // 8.267in * 96
  A5: 559, // 5.827in * 96
};
