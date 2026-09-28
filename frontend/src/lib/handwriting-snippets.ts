// Handwriting snippet favourites.
//
// Small library of short phrases the writer has scribbled + converted at
// least once; each entry becomes a one-tap chip in `HandwritingModal`.
//
// Persisted via AsyncStorage (`storage` util) so it survives app restarts.
// Kept intentionally small: 20-entry cap, 120-char label / 300-char body.
// If the writer needs a full-document reusable starter they should reach
// for User Templates (Author tier+) instead — different scope, different
// UX.

import { useCallback, useEffect, useSyncExternalStore } from "react";

import { storage } from "@/src/utils/storage";

const KEY = "handwriting.snippets.v1";
const MAX_SNIPPETS = 20;
const MAX_LABEL = 120;
const MAX_BODY = 300;

export type HandwritingSnippet = {
  id: string;
  label: string; // short display name — first N chars of body if empty
  text: string; // the polished text to insert
  createdAt: number;
};

// --- Tiny event bus so multiple components stay in sync -------------------
type Listener = () => void;
const listeners = new Set<Listener>();
let cache: HandwritingSnippet[] = [];
let hydrated = false;

function emit() {
  for (const l of listeners) l();
}

async function hydrate() {
  if (hydrated) return;
  hydrated = true;
  const raw = await storage.getItem<HandwritingSnippet[]>(KEY, []);
  cache = Array.isArray(raw) ? raw : [];
  emit();
}

async function persist(next: HandwritingSnippet[]) {
  cache = next;
  await storage.setItem(KEY, next);
  emit();
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  void hydrate();
  return () => listeners.delete(listener);
}

function getSnapshot(): HandwritingSnippet[] {
  return cache;
}

// --- Public API ------------------------------------------------------------

/** Reactive list of saved snippets. Automatically hydrates on first mount. */
export function useHandwritingSnippets(): {
  snippets: HandwritingSnippet[];
  add: (text: string, label?: string) => Promise<HandwritingSnippet | null>;
  remove: (id: string) => Promise<void>;
  clear: () => Promise<void>;
} {
  const snippets = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    void hydrate();
  }, []);

  const add = useCallback(
    async (text: string, label?: string): Promise<HandwritingSnippet | null> => {
      const clean = text.trim().slice(0, MAX_BODY);
      if (!clean) return null;
      const chosenLabel = (label ?? clean).trim().slice(0, MAX_LABEL);
      // De-dupe on exact text match.
      const existing = cache.find((s) => s.text === clean);
      if (existing) return existing;
      const snippet: HandwritingSnippet = {
        id: `hw_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
        label: chosenLabel,
        text: clean,
        createdAt: Date.now(),
      };
      const next = [snippet, ...cache].slice(0, MAX_SNIPPETS);
      await persist(next);
      return snippet;
    },
    [],
  );

  const remove = useCallback(async (id: string) => {
    const next = cache.filter((s) => s.id !== id);
    await persist(next);
  }, []);

  const clear = useCallback(async () => {
    await persist([]);
  }, []);

  return { snippets, add, remove, clear };
}
