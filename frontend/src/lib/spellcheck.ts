// Offline multilingual spellcheck.
//
// v1.00 shipped a 48k-word English wordlist. v1.x adds French,
// Spanish and Portuguese wordlists (extracted from the wooorm
// Hunspell dictionaries at build time, see
// `scripts/build-dictionaries.js`). Each language is lazily loaded
// on first use so cold boot stays instant.
//
// Public surface:
//   initSpellcheck(lang?)        — synchronous English init (v1.0 API)
//   setLanguage(lang)            — swaps to a new language, loading its
//                                  wordlist async on first call
//   getLanguage()                — currently active language code
//   supportedLanguages()         — list of language codes we can load
//   isCorrect(word, lang?)       — same as before, uses active language
//   suggest(word, limit, lang?)  — same as before
//   scanText(text, lang?)        — same as before
//
// Future-facing note: enabling multiple languages simultaneously
// (Phase 4) is a small next step — swap the single `wordSet` for a
// `Map<lang, Set<string>>` and union the check.

import type { Tier } from "./iap";

export type SpellcheckLanguage =
  | "en"
  | "fr"
  | "es"
  | "pt"
  | "de"
  | "ru"
  | "hi"
  | "zh";

interface Language {
  code: SpellcheckLanguage;
  label: string;
  // The `require`d wordlist path. Kept lazy — Metro turns each into
  // its own module chunk so we only pay for the ones the user opts in
  // to.
  load: () => string[];
  // Language-specific extra tokens (contractions, brand words, etc.)
  // Added on top of the loaded list so we never flag them.
  extras: string[];
}

// Common contractions the plain wordlists miss. Additions here are
// case-insensitive and folded into the Set at boot.
const EN_EXTRAS = [
  "i", "im", "ive", "id", "ill", "youre", "youve", "youll", "youd",
  "hes", "shes", "its", "were", "weve", "well", "wed",
  "theyre", "theyve", "theyll", "theyd",
  "dont", "cant", "wont", "isnt", "arent", "wasnt", "werent", "hasnt",
  "havent", "hadnt", "doesnt", "didnt", "wouldnt", "shouldnt", "couldnt",
  "mustnt", "mightnt",
  "lets",
  "mee", "escribe",
];

const FR_EXTRAS = ["l", "d", "j", "s", "n", "m", "c", "t", "y", "mee", "escribe"];
const ES_EXTRAS = ["mee", "escribe"];
const PT_EXTRAS = ["mee", "escribe"];
const DE_EXTRAS = ["mee", "escribe"];
const RU_EXTRAS = ["mee", "escribe"];
const HI_EXTRAS = ["mee", "escribe", "एमईई", "ईस्क्राइब"];
const ZH_EXTRAS = ["mee", "escribe", "编辑器"];

const LANGUAGES: Record<SpellcheckLanguage, Language> = {
  en: {
    code: "en",
    label: "English",
    load: () => require("@/assets/dictionaries/en-words.json"),
    extras: EN_EXTRAS,
  },
  fr: {
    code: "fr",
    label: "Français",
    load: () => require("@/assets/dictionaries/fr-words.json"),
    extras: FR_EXTRAS,
  },
  es: {
    code: "es",
    label: "Español",
    load: () => require("@/assets/dictionaries/es-words.json"),
    extras: ES_EXTRAS,
  },
  pt: {
    code: "pt",
    label: "Português",
    load: () => require("@/assets/dictionaries/pt-words.json"),
    extras: PT_EXTRAS,
  },
  de: {
    code: "de",
    label: "Deutsch",
    load: () => require("@/assets/dictionaries/de-words.json"),
    extras: DE_EXTRAS,
  },
  ru: {
    code: "ru",
    label: "Русский",
    load: () => require("@/assets/dictionaries/ru-words.json"),
    extras: RU_EXTRAS,
  },
  hi: {
    code: "hi",
    label: "हिन्दी",
    load: () => require("@/assets/dictionaries/hi-words.json"),
    extras: HI_EXTRAS,
  },
  zh: {
    code: "zh",
    label: "中文",
    load: () => require("@/assets/dictionaries/zh-words.json"),
    extras: ZH_EXTRAS,
  },
};

// Which tier unlocks each language. Consumers pass the writer's
// effective tier and get back the set they're allowed to toggle.
export const SPELLCHECK_LANGUAGE_TIER: Record<SpellcheckLanguage, Tier> = {
  en: "blueprint",
  fr: "author",
  es: "author",
  pt: "author",
  ru: "studio",
  hi: "studio",
  de: "carpet",
  zh: "carpet",
};

// Cached loaded sets keyed by language.
const loadedSets: Partial<Record<SpellcheckLanguage, Set<string>>> = {};
let activeLang: SpellcheckLanguage = "en";
// When true, `isCorrect`/`scanText` accept a word if it exists in ANY
// of the currently *loaded* language sets (a union check). This is the
// "All-languages Mode" — surfaced in the Spellcheck modal as an "All"
// chip. Loading each language on toggle keeps cold boot fast.
let combinedMode = false;
// Optional whitelist for combined mode. When null every loaded
// language contributes; when an array, only those consult.
let combinedAllowed: SpellcheckLanguage[] | null = null;

export interface SpellcheckState {
  ready: boolean;
  size: number;
  language: SpellcheckLanguage;
  label: string;
}

function loadLang(lang: SpellcheckLanguage): Set<string> {
  const cached = loadedSets[lang];
  if (cached) return cached;
  const meta = LANGUAGES[lang];
  const set = new Set<string>();
  for (const w of meta.load()) set.add(w);
  for (const w of meta.extras) set.add(w);
  loadedSets[lang] = set;
  return set;
}

// v1.0 compat — pass the language you want to boot with. English by
// default so existing call sites keep behaving.
export function initSpellcheck(lang: SpellcheckLanguage = "en"): SpellcheckState {
  activeLang = lang;
  const set = loadLang(lang);
  const meta = LANGUAGES[lang];
  return { ready: true, size: set.size, language: lang, label: meta.label };
}

// Async switch — same as init but keeps the door open for languages
// we might download at runtime later (Phase 3+).
export async function setLanguage(
  lang: SpellcheckLanguage,
): Promise<SpellcheckState> {
  activeLang = lang;
  const set = loadLang(lang);
  const meta = LANGUAGES[lang];
  return { ready: true, size: set.size, language: lang, label: meta.label };
}

export function getLanguage(): SpellcheckLanguage {
  return activeLang;
}

export function isCombinedMode(): boolean {
  return combinedMode;
}

// Enable / disable the All-languages spellcheck union. Passing `true`
// eagerly loads every supported language wordlist so subsequent checks
// stay synchronous. When `allowed` is provided we only union the
// languages the caller passes — used by the modal to respect the
// tier gate so a Basic user's combined mode doesn't secretly consult
// Premium-only wordlists.
export async function setCombinedMode(
  on: boolean,
  allowed?: SpellcheckLanguage[],
): Promise<void> {
  combinedMode = on;
  combinedAllowed = allowed ?? null;
  if (on) {
    const codes = allowed ?? (Object.keys(LANGUAGES) as SpellcheckLanguage[]);
    for (const code of codes) {
      loadLang(code);
    }
  }
}

export function supportedLanguages(): { code: SpellcheckLanguage; label: string }[] {
  return (Object.keys(LANGUAGES) as SpellcheckLanguage[]).map((code) => ({
    code,
    label: LANGUAGES[code].label,
  }));
}

// A word is "correct" if the lower-cased form (with straight apostrophes
// and stripped surrounding punctuation) is in the active language's set.
// Numeric-only or very short tokens are considered correct so we don't
// flag single letters, initials, or acronyms.
function normalise(word: string): string {
  return word
    .toLowerCase()
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .replace(/^['".,;:!?()\[\]<>«»]+|['".,;:!?()\[\]<>«»]+$/g, "")
    .trim();
}

function isNumericLike(w: string): boolean {
  return /^[0-9,.:$%€£\-]+$/.test(w);
}

function getActiveSet(lang?: SpellcheckLanguage): Set<string> {
  const code = lang ?? activeLang;
  return loadedSets[code] ?? loadLang(code);
}

// Returns every set to consult when checking a word. In combined mode
// we union everything already loaded (or the caller-provided
// whitelist); otherwise the active language.
function getConsultSets(lang?: SpellcheckLanguage): Set<string>[] {
  if (combinedMode && !lang) {
    const codes = combinedAllowed ?? (Object.keys(LANGUAGES) as SpellcheckLanguage[]);
    const out: Set<string>[] = [];
    for (const code of codes) {
      out.push(loadedSets[code] ?? loadLang(code));
    }
    return out;
  }
  return [getActiveSet(lang)];
}

export function isCorrect(word: string, lang?: SpellcheckLanguage): boolean {
  const sets = getConsultSets(lang);
  const n = normalise(word);
  if (n.length < 2) return true;
  if (isNumericLike(n)) return true;
  if (/^[A-Z]{2,}$/.test(word.replace(/[^A-Za-z]/g, ""))) return true;
  const stripped = n.replace(/'/g, "");
  for (const s of sets) {
    if (s.has(n)) return true;
    if (s.has(stripped)) return true;
  }
  // CJK fallback: writing has no whitespace between "words", so the
  // tokeniser matches whole runs of Han characters as a single
  // token. If the run isn't in the set, split into individual
  // characters and accept as long as EVERY character is in the set.
  // Missing a rare compound is far less noisy than flagging every
  // paragraph a Chinese writer produces.
  if (/^[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]+$/.test(word)) {
    for (const s of sets) {
      let allKnown = true;
      for (const ch of word) {
        if (!s.has(ch)) {
          allKnown = false;
          break;
        }
      }
      if (allKnown) return true;
    }
  }
  return false;
}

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
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
      if (dp[i][j] < row) row = dp[i][j];
    }
    if (row > maxD) return maxD + 1;
  }
  return dp[la][lb];
}

export function suggest(
  word: string,
  limit = 5,
  lang?: SpellcheckLanguage,
): string[] {
  const sets = getConsultSets(lang);
  const n = normalise(word);
  if (n.length === 0) return [];
  const maxD = n.length <= 4 ? 1 : 2;
  const candidates: { w: string; d: number }[] = [];
  for (const set of sets) {
    for (const w of set) {
      if (Math.abs(w.length - n.length) > maxD) continue;
      if (w[0] !== n[0] && distance(w[0] ?? "", n[0] ?? "", 1) > 1) continue;
      const d = distance(w, n, maxD);
      if (d <= maxD) {
        candidates.push({ w, d });
        if (candidates.length > limit * 12) break;
      }
    }
    if (candidates.length > limit * 12) break;
  }
  candidates.sort(
    (a, b) =>
      a.d - b.d ||
      Math.abs(a.w.length - n.length) - Math.abs(b.w.length - n.length),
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

export interface TextToken {
  text: string;
  start: number;
  end: number;
}

// Character ranges we tokenise:
//   * Latin + extended (A-Za-z + accents)
//   * German ß, French œ/Œ
//   * Cyrillic (0400-04FF)
//   * Devanagari (0900-097F) — Hindi
//   * CJK Unified Ideographs (4E00-9FFF) — Chinese
//   * CJK compatibility (3400-4DBF, F900-FAFF) — extended CJK
const TOKEN_RE =
  /[A-Za-zÀ-ÖØ-öø-ÿŒœß\u0400-\u04FF\u0900-\u097F\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF][A-Za-zÀ-ÖØ-öø-ÿŒœß\u0400-\u04FF\u0900-\u097F\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF'\u2019\-]*/g;

export function tokenise(text: string): TextToken[] {
  const out: TextToken[] = [];
  let m: RegExpExecArray | null;
  while ((m = TOKEN_RE.exec(text)) !== null) {
    out.push({ text: m[0], start: m.index, end: m.index + m[0].length });
  }
  return out;
}

export interface Misspell {
  word: string;
  suggestions: string[];
  count: number;
}

export function scanText(text: string, lang?: SpellcheckLanguage): Misspell[] {
  const tokens = tokenise(text);
  const seen = new Map<string, Misspell>();
  for (const t of tokens) {
    if (isCorrect(t.text, lang)) continue;
    const key = normalise(t.text);
    if (!key) continue;
    const existing = seen.get(key);
    if (existing) {
      existing.count += 1;
      continue;
    }
    seen.set(key, {
      word: t.text,
      suggestions: suggest(t.text, 5, lang),
      count: 1,
    });
  }
  return Array.from(seen.values()).sort((a, b) => b.count - a.count);
}
