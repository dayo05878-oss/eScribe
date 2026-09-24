// Build wordlist JSON files from bundled Hunspell dictionaries.
//
// We ship the raw Hunspell dic files with their affix flags. To keep
// the RN runtime tiny (no Buffer polyfill for nspell in Metro), we
// pre-expand them at build time using nspell and produce plain JSON
// arrays that spellcheck.ts can `require()` directly.
//
// Usage:  node scripts/build-dictionaries.js
//
// Runs once; outputs to /app/frontend/assets/dictionaries/{fr,es,pt}-words.json.

/* eslint-env node */
const fs = require("fs");
const path = require("path");

const OUT_DIR = path.join(__dirname, "..", "assets", "dictionaries");

const LANGS = [
  { code: "fr", pkg: "dictionary-fr" },
  { code: "es", pkg: "dictionary-es" },
  { code: "pt", pkg: "dictionary-pt" },
];

// Parse a Hunspell .dic file: skip the header (first line = count),
// take everything before "/" (affix flags) and normalise to lowercase.
// Drop tokens with digits, punctuation-only, or shorter than 2 chars.
function readDic(dicPath) {
  const raw = fs.readFileSync(dicPath, "latin1"); // wooorm dics use ISO-8859
  // The header may declare an encoding via SET in the .aff; latin1 is
  // safe for fr/es/pt whose Hunspell dicts are ISO-8859-1 encoded.
  // We then upgrade to utf8 by re-encoding characters properly.
  const utf8 = Buffer.from(raw, "latin1").toString("utf8");
  const lines = utf8.split(/\r?\n/);
  const out = new Set();
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith("#")) continue;
    const slash = line.indexOf("/");
    let word = slash >= 0 ? line.slice(0, slash) : line;
    word = word.trim().toLowerCase();
    if (word.length < 2) continue;
    if (/[0-9]/.test(word)) continue;
    if (!/^[a-zà-ÿœ'\-]+$/i.test(word)) continue;
    out.add(word);
  }
  return Array.from(out).sort();
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const { code, pkg } of LANGS) {
    const dicPath = path.join(
      __dirname,
      "..",
      "node_modules",
      pkg,
      "index.dic",
    );
    const words = readDic(dicPath);
    const outPath = path.join(OUT_DIR, `${code}-words.json`);
    fs.writeFileSync(outPath, JSON.stringify(words));
    console.log(`  → ${code}: ${words.length.toLocaleString()} words → ${outPath}`);
  }
  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
