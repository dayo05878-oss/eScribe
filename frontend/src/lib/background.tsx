// App-wide background color choice. Available in every tier. Persisted
// via storage and exposed through a lightweight React context so every
// screen can override its root View background without touching the
// static theme tokens (which still drive foreground colors, badges,
// dividers, etc).

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { storage } from "@/src/utils/storage";

export type BackgroundKey = "cream" | "white" | "grey" | "offwhite";

export const BACKGROUNDS: Record<
  BackgroundKey,
  { label: string; bg: string; tabBar: string; description: string }
> = {
  cream: {
    label: "Cream",
    bg: "#FBF6E9",
    tabBar: "#F5EFD8",
    description: "Warm creamy paper — the original My eScribe Engine look",
  },
  white: {
    label: "White",
    bg: "#FFFFFF",
    tabBar: "#F7F7F7",
    description: "Crisp bright white",
  },
  grey: {
    label: "Grey",
    bg: "#EDECEA",
    tabBar: "#E3E2DF",
    description: "Warm neutral grey, softest on the eyes",
  },
  offwhite: {
    label: "Off-white",
    bg: "#FAF9F6",
    tabBar: "#F1F0EB",
    description: "Cool soft off-white",
  },
};

const STORAGE_KEY = "settings.background";
const DEFAULT: BackgroundKey = "cream";

type Ctx = {
  key: BackgroundKey;
  bg: string;
  tabBar: string;
  setKey: (k: BackgroundKey) => Promise<void>;
};

const BackgroundContext = createContext<Ctx | null>(null);

export function BackgroundProvider({ children }: { children: React.ReactNode }) {
  const [key, setKeyState] = useState<BackgroundKey>(DEFAULT);

  useEffect(() => {
    (async () => {
      const saved = (await storage.getItem<string>(STORAGE_KEY, DEFAULT)) as BackgroundKey | null;
      if (saved && BACKGROUNDS[saved]) setKeyState(saved);
    })();
  }, []);

  const setKey = useCallback(async (k: BackgroundKey) => {
    if (!BACKGROUNDS[k]) return;
    setKeyState(k);
    await storage.setItem(STORAGE_KEY, k);
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      key,
      bg: BACKGROUNDS[key].bg,
      tabBar: BACKGROUNDS[key].tabBar,
      setKey,
    }),
    [key, setKey],
  );

  return <BackgroundContext.Provider value={value}>{children}</BackgroundContext.Provider>;
}

export function useBackground(): Ctx {
  const c = useContext(BackgroundContext);
  if (!c) throw new Error("useBackground must be inside BackgroundProvider");
  return c;
}
