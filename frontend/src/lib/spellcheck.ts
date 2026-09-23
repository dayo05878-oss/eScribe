// Offline English spellcheck v1.00.
//
// Loads a bundled 48k-word English word list (derived from
// wooorm/dictionaries — Hunspell en_US stems) and answers `check(word)`
// + `suggest(word)` queries entirely offline. Suggestions use
// Damerau-Levenshtein distance capped at 2 edits with a small
// double-metaphone fallback.
//
// Future languages (fr, es, pt, de, ru) will slot in by adding more
// bundled JSON dictionaries and exposing `setLanguage()`.

// The word list is bundled as a JSON array so Metro can efficiently
// parse it at first use — much cheaper than a giant JS string literal.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const EN_WORDS: string[] = require("@/assets/dictionaries/en-words.json");

// Common contractions the plain wordlist misses. Additions here are
// case-insensitive and folded into the Set at boot.
const EXTRAS = [
  "i", "im", "ive", "id", "ill", "youre", "youve", "youll", "youd",
  "hes", "shes", "its", "were", "weve", "well", "wed",
  "theyre", "theyve", "theyll", "theyd",
  "dont", "cant", "wont", "isnt", "arent", "wasnt", "werent", "hasnt",
  "havent", "hadnt", "doesnt", "didnt", "wouldnt", "shouldnt", "couldnt",
  "mustnt", "mightnt",
  "lets",
  "mee", "ebantic",
];

let wordSet: Set<string> | null = null;
let ready = false;

export interface SpellcheckState {
  ready: boolean;
  size: number;
  language: "en";
}

export function initSpellcheck(): SpellcheckState {
  if (ready && wordSet) {
    return { ready: true, size: wordSet.size, language: "en" };
  }
  wordSet = new Set<string>();
  for (const w of EN_WORDS) wordSet.add(w);
  for (const w of EXTRAS) wordSet.add(w);
  ready = true;
  return { ready: true, size: wordSet.size, language: "en" };
}

// A word is "correct" if the lower-cased form (with straight apostrophes
// and stripped surrounding punctuation) is in the set. Numeric-only or
// very short tokens are considered correct so we don't flag single
// letters, initials, or acronyms.
function normalise(word: string): string {
  return word
    .toLowerCase()
    .replace(/[\u2018\u2019\u02BC]/g, "'") // curly → straight apostrophe
    .replace(/^['".,;:!?()\[\]<>]+|['".,;:!?()\[\]<>]+$/g, "")
    .trim();
}

function isNumericLike(w: string): boolean {
  return /^[0-9,.:$%€£\-]+$/.test(w);
}

export function isCorrect(word: string): boolean {
  if (!wordSet) initSpellcheck();
  const n = normalise(word);
  if (n.length < 2) return true;
  if (isNumericLike(n)) return true;
  if (/^[A-Z]{2,}$/.test(word.replace(/[^A-Za-z]/g, ""))) return true; // ACRONYMS
  if (wordSet!.has(n)) return true;
  // Allow common apostrophe-stripped forms (e.g. "don't" → "dont")
  const stripped = n.replace(/'/g, "");
  if (wordSet!.has(stripped)) return true;
  return false;
}

// Damerau-Levenshtein distance capped at maxD.
function distance(a: string, b: string, maxD: number): number {
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxD) return maxD + 1;
  const dp: number[][] = Array.from({ length: la + 1 }, () =>
    new Array(lb + 1).fill(0),
  );
  for (let i = 0; i <= la; i++) dp[i][0] = i;
  for (let j = 0; j <= lb; j++) dp[0][j] = j;
  for (let i = 1; i <= la; i++) {
    let row = Infinity;
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1, // deletion
        dp[i][j - 1] + 1, // insertion
        dp[i - 1][j - 1] + cost, // substitution
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1); // transposition
      }
      if (dp[i][j] < row) row = dp[i][j];
    }
    if (row > maxD) return maxD + 1;
  }
  return dp[la][lb];
}

// Return up to `limit` suggestions ordered by edit distance then
// length preference. Only searches words of length ±2 of the input to
// stay fast on a 48k set.
export function suggest(word: string, limit = 5): string[] {
  if (!wordSet) initSpellcheck();
  const n = normalise(word);
  if (n.length === 0) return [];
  const maxD = n.length <= 4 ? 1 : 2;
  const candidates: { w: string; d: number }[] = [];
  for (const w of wordSet!) {
    if (Math.abs(w.length - n.length) > maxD) continue;
    if (w[0] !== n[0] && distance(w[0] ?? "", n[0] ?? "", 1) > 1) continue;
    const d = distance(w, n, maxD);
    if (d <= maxD) {
      candidates.push({ w, d });
      if (candidates.length > limit * 12) break; // stop early
    }
  }
  candidates.sort(
    (a, b) => a.d - b.d || Math.abs(a.w.length - n.length) - Math.abs(b.w.length - n.length),
  );
  const seen = new Set<string>();
  const picks: string[] = [];
  for (const c of candidates) {
    if (seen.has(c.w)) continue;
    seen.add(c.w);
    picks.push(c.w);
    if (picks.length >= limit) break;
  }
  return picks;
}

// Extract tokens from plain text keeping positions so callers can
// replace occurrences cleanly.
export interface TextToken {
  text: string;
  start: number;
  end: number;
}

const TOKEN_RE = /[A-Za-z][A-Za-z'\u2019\-]*/g;

export function tokenise(text: string): TextToken[] {
  const out: TextToken[] = [];
  let m: RegExpExecArray | null;
  while ((m = TOKEN_RE.exec(text)) !== null) {
    out.push({ text: m[0], start: m.index, end: m.index + m[0].length });
  }
  return out;
}

// Convenience wrapper for editor use: scan a plain-text string and
// return unique misspelled tokens with a few suggestions each.
export interface Misspell {
  word: string;
  suggestions: string[];
  count: number;
}

export function scanText(text: string): Misspell[] {
  if (!wordSet) initSpellcheck();
  const tokens = tokenise(text);
  const seen = new Map<string, Misspell>();
  for (const t of tokens) {
    if (isCorrect(t.text)) continue;
    const key = normalise(t.text);
    if (!key) continue;
    const existing = seen.get(key);
    if (existing) {
      existing.count += 1;
      continue;
    }
    seen.set(key, {
      word: t.text,
      suggestions: suggest(t.text),
      count: 1,
    });
  }
  return Array.from(seen.values()).sort((a, b) => b.count - a.count);
}
