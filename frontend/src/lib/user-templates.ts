// User-owned templates (Studio+ feature). Writers can save any doc
// they've written as a starter template, then reuse it via the
// Templates picker on the Home tab. Import lets them turn any local
// .txt / .md / .rtf / .html into a template without having to open
// it as a document first.
//
// Persistence is device-local (AsyncStorage). Cloud sync of user
// templates is a future feature — Plus tier already syncs regular
// documents, we'd fold this in there when we build it.

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { Platform } from "react-native";

import { htmlToText } from "@/src/lib/exporters";
import {
  looksLikeMarkdown,
  markdownToHtml,
  plainTextToHtml,
} from "@/src/lib/markdown";

const STORAGE_KEY = "mee.user_templates.v1";

export interface UserTemplate {
  id: string;
  name: string;
  description: string;
  html: string;
  text: string;
  category: string;
  createdAt: number;
  wordCount: number;
}

function genId() {
  return (
    "ut_" +
    Date.now().toString(36) +
    "_" +
    Math.random().toString(36).slice(2, 8)
  );
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

async function readAll(): Promise<UserTemplate[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

async function writeAll(list: UserTemplate[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  emit();
}

// ---------- Public API ----------

export async function listUserTemplates(): Promise<UserTemplate[]> {
  const all = await readAll();
  // Newest first.
  return [...all].sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveDocAsUserTemplate(input: {
  name: string;
  description?: string;
  html: string;
  category?: string;
}): Promise<UserTemplate> {
  const list = await readAll();
  const text = htmlToText(input.html);
  const tpl: UserTemplate = {
    id: genId(),
    name: input.name.trim().slice(0, 80) || "Untitled template",
    description:
      input.description?.trim().slice(0, 140) ||
      "Custom template saved from a document.",
    html: input.html,
    text,
    category: input.category ?? "My Templates",
    createdAt: Date.now(),
    wordCount: countWords(text),
  };
  await writeAll([tpl, ...list]);
  return tpl;
}

export async function deleteUserTemplate(id: string): Promise<void> {
  const list = await readAll();
  await writeAll(list.filter((t) => t.id !== id));
}

// Pick a text-based file and drop it into the user-templates store.
// Returns null when the writer cancels the picker — the caller
// distinguishes cancel from error via the union type.
export async function importFileAsUserTemplate(): Promise<
  { ok: true; tpl: UserTemplate } | { ok: false; reason: string }
> {
  let pick;
  try {
    pick = await DocumentPicker.getDocumentAsync({
      type: ["text/*", "application/rtf", "text/html", "application/json"],
      copyToCacheDirectory: true,
    });
  } catch (e: any) {
    return { ok: false, reason: e?.message ?? "picker-failed" };
  }
  if (pick.canceled) return { ok: false, reason: "cancelled" };
  const asset = pick.assets?.[0];
  if (!asset?.uri) return { ok: false, reason: "no-file" };

  const name = asset.name ?? "Imported template";
  let raw = "";
  try {
    if (Platform.OS === "web") {
      const res = await fetch(asset.uri);
      raw = await res.text();
    } else {
      raw = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType.UTF8,
      });
    }
  } catch (e: any) {
    return { ok: false, reason: `read-failed: ${e?.message ?? e}` };
  }
  if (!raw.trim()) {
    return { ok: false, reason: "empty-file" };
  }

  // Convert to HTML based on extension. Fall back to plain-text
  // wrapping so we never lose the writer's content — worst case they
  // get a valid template with un-styled paragraphs.
  const lower = name.toLowerCase();
  let html: string;
  if (lower.endsWith(".html") || lower.endsWith(".htm")) {
    html = raw;
  } else if (lower.endsWith(".md") || looksLikeMarkdown(raw)) {
    html = markdownToHtml(raw);
  } else if (lower.endsWith(".rtf")) {
    // Cheap RTF-to-text — strip control words and braces, then wrap.
    const stripped = raw
      .replace(/\\'[0-9a-f]{2}/gi, "")
      .replace(/\\[a-zA-Z]+-?\d*\s?/g, "")
      .replace(/[{}]/g, "")
      .replace(/\r?\n/g, "\n");
    html = plainTextToHtml(stripped);
  } else {
    html = plainTextToHtml(raw);
  }

  const cleanName = name.replace(/\.[^.]+$/, "").slice(0, 80) ||
    "Imported template";
  const tpl = await saveDocAsUserTemplate({
    name: cleanName,
    description: "Imported from " + name,
    html,
  });
  return { ok: true, tpl };
}

// ---------- pub/sub ----------
type Listener = () => void;
const listeners = new Set<Listener>();
function emit() {
  for (const l of listeners) l();
}
export function subscribeUserTemplates(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
