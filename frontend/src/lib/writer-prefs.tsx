// Writer preferences — the four wizard-step choices that flow between
// Documents / Environment / Fonts / Go button. Persists to AsyncStorage
// and syncs across screens via a React context.

import * as Localization from "expo-localization";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { storage } from "@/src/utils/storage";

import { type Density, DENSITIES } from "./density-scale";

const FONT_KEY = "writer.font_family";
const SIZE_KEY = "writer.font_size";
const PAGE_KEY = "writer.page_size";
const TEMPLATE_KEY = "writer.template_id";
const LINE_KEY = "writer.line_spacing";
const REPEAT_TITLE_KEY = "writer.repeat_title";
const PAGE_NUMS_KEY = "writer.page_numbers";
const PAGE_NUM_LOC_KEY = "writer.page_num_location";
const PAGE_ROTATION_KEY = "writer.page_rotation";
const COVER_OPTION_KEY = "writer.cover_option";
const COVER_CONFIG_KEY = "writer.cover_config";
const COVER_STEP_DONE_KEY = "writer.cover_step_done";
// Monogram motif chosen from the Drive-tab bottom strip. Empty
// string = no monogram. Treated as a decorative page that slots
// in between the cover and the body on Go.
const MONOGRAM_PAPER_KEY = "writer.monogram_paper_id";
const DENSITY_KEY = "writer.density";
const PAGE_WIDTH_LOCK_KEY = "writer.page_width_lock";

export const FONT_SIZES = [10, 11, 12, 13, 14, 15, 16, 18, 20, 24, 28, 32] as const;
export type FontSize = typeof FONT_SIZES[number];

export const PAGE_SIZES = ["A4", "Letter", "Legal", "A5"] as const;
export type PageSize = typeof PAGE_SIZES[number];

export const LINE_SPACINGS = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0] as const;
export type LineSpacing = typeof LINE_SPACINGS[number];

export const PAGE_NUM_LOCATIONS = [
  "topLeft",
  "topCenter",
  "topRight",
  "bottomLeft",
  "bottomCenter",
  "bottomRight",
] as const;
export type PageNumLocation = typeof PAGE_NUM_LOCATIONS[number];

export const PAGE_NUM_LOCATION_LABEL: Record<PageNumLocation, string> = {
  topLeft: "Top-left",
  topCenter: "Top-centre",
  topRight: "Top-right",
  bottomLeft: "Bottom-left",
  bottomCenter: "Bottom-centre",
  bottomRight: "Bottom-right",
};

// ---------- Cover Option customisation ----------
// Bundled in every version starting v1.00 as skippable "Cover Options".
// A CoverConfig describes how the writer has personalised one of the
// eight cover options (colours, font, orientation, per-placeholder text).
export type CoverOrientation = "portrait" | "landscape";

export interface CoverConfig {
  bg: string;
  ink: string;
  accent: string;
  muted: string;
  fontFamily: string;
  orientation: CoverOrientation;
  // Map of the raw placeholder token (e.g. "[Book Title]") to the
  // writer-supplied replacement. Missing keys keep the placeholder.
  overrides: Record<string, string>;
}

export function defaultCoverConfig(): CoverConfig {
  return {
    bg: "",
    ink: "",
    accent: "",
    muted: "",
    fontFamily: "",
    orientation: "portrait",
    overrides: {},
  };
}

// Countries where US Letter is the default paper size.
const LETTER_REGIONS = new Set([
  "US", "USA",
  "CA", "CAN",
  "MX", "MEX",
  "CL", "CHL",
  "CO", "COL",
  "CR", "CRI",
  "GT", "GTM",
  "NI", "NIC",
  "PA", "PAN",
  "PH", "PHL",
  "VE", "VEN",
  "DO", "DOM",
]);

function detectDefaultPageSize(): PageSize {
  try {
    const locales = Localization.getLocales?.();
    const region = locales?.[0]?.regionCode?.toUpperCase();
    if (region && LETTER_REGIONS.has(region)) return "Letter";
  } catch {
    // Fall through to A4 fallback.
  }
  try {
    // Web/fallback via Intl.
    const raw = typeof navigator !== "undefined" ? navigator.language : "";
    const region = raw?.split("-")[1]?.toUpperCase();
    if (region && LETTER_REGIONS.has(region)) return "Letter";
  } catch {
    // Ignore.
  }
  return "A4";
}

type WriterPrefs = {
  fontFamily: string;
  fontSize: FontSize;
  pageSize: PageSize;
  templateId: string; // "" means blank/freestyle
  lineSpacing: LineSpacing;
  repeatTitle: boolean;
  pageNumbers: boolean;
  pageNumLocation: PageNumLocation;
  pageRotation: boolean;
  coverOptionId: string; // "" means "no cover option chosen" (skipped)
  coverConfig: CoverConfig;
  // True when the writer has acknowledged step 4 — either by picking
  // a cover or by tapping "No cover option" / "Skip / Clear". Used by
  // the Home step-5 pill to light up ("your template is waiting").
  coverStepDone: boolean;
  // Monogram motif chosen from the Drive-tab bottom strip. "" means
  // no monogram picked. On Go the motif is inserted as a decorative
  // page between the cover (if any) and the body.
  monogramPaperId: string;
  density: Density;
  pageWidthLock: boolean;
  setFontFamily: (v: string) => void;
  setFontSize: (v: FontSize) => void;
  setPageSize: (v: PageSize) => void;
  setTemplateId: (v: string) => void;
  setLineSpacing: (v: LineSpacing) => void;
  setRepeatTitle: (v: boolean) => void;
  setPageNumbers: (v: boolean) => void;
  setPageNumLocation: (v: PageNumLocation) => void;
  setPageRotation: (v: boolean) => void;
  setCoverOptionId: (v: string) => void;
  setCoverConfig: (v: CoverConfig) => void;
  setCoverStepDone: (v: boolean) => void;
  setMonogramPaperId: (v: string) => void;
  setDensity: (v: Density) => void;
  setPageWidthLock: (v: boolean) => void;
  ready: boolean;
};

const WriterPrefsContext = createContext<WriterPrefs | null>(null);

export function WriterPrefsProvider({ children }: { children: React.ReactNode }) {
  const [fontFamily, setFontFamilyState] = useState<string>("Fraunces");
  const [fontSize, setFontSizeState] = useState<FontSize>(16);
  const [pageSize, setPageSizeState] = useState<PageSize>("A4");
  const [templateId, setTemplateIdState] = useState<string>("freestyle");
  const [lineSpacing, setLineSpacingState] = useState<LineSpacing>(1.5);
  const [repeatTitle, setRepeatTitleState] = useState<boolean>(false);
  const [pageNumbers, setPageNumbersState] = useState<boolean>(false);
  const [pageNumLocation, setPageNumLocationState] =
    useState<PageNumLocation>("bottomCenter");
  const [pageRotation, setPageRotationState] = useState<boolean>(false);
  const [coverOptionId, setCoverOptionIdState] = useState<string>("");
  const [coverConfig, setCoverConfigState] = useState<CoverConfig>(
    defaultCoverConfig(),
  );
  const [coverStepDone, setCoverStepDoneState] = useState<boolean>(false);
  const [monogramPaperId, setMonogramPaperIdState] = useState<string>("");
  const [density, setDensityState] = useState<Density>("comfortable");
  const [pageWidthLock, setPageWidthLockState] = useState<boolean>(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      const f = await storage.getItem<string>(FONT_KEY, "Fraunces");
      const s = await storage.getItem<number>(SIZE_KEY, 16);
      const p = await storage.getItem<string>(PAGE_KEY, detectDefaultPageSize());
      const t = await storage.getItem<string>(TEMPLATE_KEY, "freestyle");
      const ls = await storage.getItem<number>(LINE_KEY, 1.5);
      const rt = await storage.getItem<boolean>(REPEAT_TITLE_KEY, false);
      const pn = await storage.getItem<boolean>(PAGE_NUMS_KEY, false);
      const pl = await storage.getItem<string>(PAGE_NUM_LOC_KEY, "bottomCenter");
      const pr = await storage.getItem<boolean>(PAGE_ROTATION_KEY, false);
      const cov = await storage.getItem<string>(COVER_OPTION_KEY, "");
      const covCfg = await storage.getItem<CoverConfig>(
        COVER_CONFIG_KEY,
        defaultCoverConfig(),
      );
      const covStep = await storage.getItem<boolean>(COVER_STEP_DONE_KEY, false);
      const mono = await storage.getItem<string>(MONOGRAM_PAPER_KEY, "");
      const dn = await storage.getItem<string>(DENSITY_KEY, "comfortable");
      const pwl = await storage.getItem<boolean>(PAGE_WIDTH_LOCK_KEY, false);
      if (f) setFontFamilyState(f);
      if (s && (FONT_SIZES as readonly number[]).includes(s)) setFontSizeState(s as FontSize);
      if (p && (PAGE_SIZES as readonly string[]).includes(p)) setPageSizeState(p as PageSize);
      if (t) setTemplateIdState(t);
      if (ls && (LINE_SPACINGS as readonly number[]).includes(ls))
        setLineSpacingState(ls as LineSpacing);
      if (typeof rt === "boolean") setRepeatTitleState(rt);
      if (typeof pn === "boolean") setPageNumbersState(pn);
      if (pl && (PAGE_NUM_LOCATIONS as readonly string[]).includes(pl))
        setPageNumLocationState(pl as PageNumLocation);
      if (typeof pr === "boolean") setPageRotationState(pr);
      if (typeof cov === "string") setCoverOptionIdState(cov);
      if (covCfg && typeof covCfg === "object")
        setCoverConfigState({ ...defaultCoverConfig(), ...covCfg });
      // Legacy writers who picked a cover before this flag existed
      // should still have the Home step 5 pill lit — any non-empty
      // cover id implies the step was traversed.
      if (typeof covStep === "boolean") {
        setCoverStepDoneState(covStep || Boolean(cov));
      } else if (cov) {
        setCoverStepDoneState(true);
      }
      if (typeof mono === "string") setMonogramPaperIdState(mono);
      if (dn && (DENSITIES as readonly string[]).includes(dn)) {
        setDensityState(dn as Density);
      }
      if (typeof pwl === "boolean") setPageWidthLockState(pwl);
      setReady(true);
    })();
  }, []);

  const setFontFamily = useCallback(async (v: string) => {
    setFontFamilyState(v);
    await storage.setItem(FONT_KEY, v);
  }, []);
  const setFontSize = useCallback(async (v: FontSize) => {
    setFontSizeState(v);
    await storage.setItem(SIZE_KEY, v);
  }, []);
  const setPageSize = useCallback(async (v: PageSize) => {
    setPageSizeState(v);
    await storage.setItem(PAGE_KEY, v);
  }, []);
  const setTemplateId = useCallback(async (v: string) => {
    setTemplateIdState(v);
    await storage.setItem(TEMPLATE_KEY, v);
  }, []);
  const setLineSpacing = useCallback(async (v: LineSpacing) => {
    setLineSpacingState(v);
    await storage.setItem(LINE_KEY, v);
  }, []);
  const setRepeatTitle = useCallback(async (v: boolean) => {
    setRepeatTitleState(v);
    await storage.setItem(REPEAT_TITLE_KEY, v);
  }, []);
  const setPageNumbers = useCallback(async (v: boolean) => {
    setPageNumbersState(v);
    await storage.setItem(PAGE_NUMS_KEY, v);
  }, []);
  const setPageNumLocation = useCallback(async (v: PageNumLocation) => {
    setPageNumLocationState(v);
    await storage.setItem(PAGE_NUM_LOC_KEY, v);
  }, []);
  const setPageRotation = useCallback(async (v: boolean) => {
    setPageRotationState(v);
    await storage.setItem(PAGE_ROTATION_KEY, v);
  }, []);
  const setCoverOptionId = useCallback(async (v: string) => {
    setCoverOptionIdState(v);
    await storage.setItem(COVER_OPTION_KEY, v);
    // Picking any non-empty cover id implicitly marks step 4 done so
    // the Home step 5 pill lights up without the writer having to
    // tap another button.
    if (v) {
      setCoverStepDoneState(true);
      await storage.setItem(COVER_STEP_DONE_KEY, true);
    }
  }, []);
  const setCoverConfig = useCallback(async (v: CoverConfig) => {
    setCoverConfigState(v);
    await storage.setItem(COVER_CONFIG_KEY, v);
  }, []);
  const setCoverStepDone = useCallback(async (v: boolean) => {
    setCoverStepDoneState(v);
    await storage.setItem(COVER_STEP_DONE_KEY, v);
  }, []);
  const setMonogramPaperId = useCallback(async (v: string) => {
    setMonogramPaperIdState(v);
    await storage.setItem(MONOGRAM_PAPER_KEY, v);
  }, []);
  const setDensity = useCallback(async (v: Density) => {
    setDensityState(v);
    await storage.setItem(DENSITY_KEY, v);
  }, []);
  const setPageWidthLock = useCallback(async (v: boolean) => {
    setPageWidthLockState(v);
    await storage.setItem(PAGE_WIDTH_LOCK_KEY, v);
  }, []);

  const value = useMemo<WriterPrefs>(
    () => ({
      fontFamily,
      fontSize,
      pageSize,
      templateId,
      lineSpacing,
      repeatTitle,
      pageNumbers,
      pageNumLocation,
      pageRotation,
      coverOptionId,
      coverConfig,
      coverStepDone,
      monogramPaperId,
      density,
      pageWidthLock,
      setFontFamily,
      setFontSize,
      setPageSize,
      setTemplateId,
      setLineSpacing,
      setRepeatTitle,
      setPageNumbers,
      setPageNumLocation,
      setPageRotation,
      setCoverOptionId,
      setCoverConfig,
      setCoverStepDone,
      setMonogramPaperId,
      setDensity,
      setPageWidthLock,
      ready,
    }),
    [
      fontFamily,
      fontSize,
      pageSize,
      templateId,
      lineSpacing,
      repeatTitle,
      pageNumbers,
      pageNumLocation,
      pageRotation,
      coverOptionId,
      coverConfig,
      coverStepDone,
      monogramPaperId,
      density,
      pageWidthLock,
      setFontFamily,
      setFontSize,
      setPageSize,
      setTemplateId,
      setLineSpacing,
      setRepeatTitle,
      setPageNumbers,
      setPageNumLocation,
      setPageRotation,
      setCoverOptionId,
      setCoverConfig,
      setCoverStepDone,
      setMonogramPaperId,
      setDensity,
      setPageWidthLock,
      ready,
    ],
  );

  return <WriterPrefsContext.Provider value={value}>{children}</WriterPrefsContext.Provider>;
}

export function useWriterPrefs(): WriterPrefs {
  const ctx = useContext(WriterPrefsContext);
  if (!ctx) {
    // Provide safe defaults if the provider is missing so components
    // don't crash during tree renders (e.g. Storybook).
    return {
      fontFamily: "Fraunces",
      fontSize: 16,
      pageSize: "A4",
      templateId: "freestyle",
      lineSpacing: 1.5,
      repeatTitle: false,
      pageNumbers: false,
      pageNumLocation: "bottomCenter",
      pageRotation: false,
      coverOptionId: "",
      coverConfig: defaultCoverConfig(),
      coverStepDone: false,
      monogramPaperId: "",
      density: "comfortable",
      pageWidthLock: false,
      setFontFamily: () => {},
      setFontSize: () => {},
      setPageSize: () => {},
      setTemplateId: () => {},
      setLineSpacing: () => {},
      setRepeatTitle: () => {},
      setPageNumbers: () => {},
      setPageNumLocation: () => {},
      setPageRotation: () => {},
      setCoverOptionId: () => {},
      setCoverConfig: () => {},
      setCoverStepDone: () => {},
      setMonogramPaperId: () => {},
      setDensity: () => {},
      setPageWidthLock: () => {},
      ready: false,
    };
  }
  return ctx;
}
